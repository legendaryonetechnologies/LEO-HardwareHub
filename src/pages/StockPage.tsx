import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  ArrowLeftRight,
  SlidersHorizontal,
  Download,
  History,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import { useHardwareStore } from '@/store/useHardwareStore';
import {
  Card,
  Button,
  Input,
  Select,
  Field,
  Modal,
  StatusBadge,
  PageHeader,
  EmptyState,
  Badge,
} from '@/components/ui/primitives';
import { getAvailableQty } from '@/lib/calculations';
import { stockAdjustmentSchema, stockTransferSchema } from '@/lib/validation';
import { can } from '@/lib/permissions';
import { exportToCSV, exportToExcel } from '@/lib/exports';
import { formatDateTime, formatNumber } from '@/lib/utils';
import type { MovementType } from '@/types/models';

export function StockPage() {
  const data = useHardwareStore((s) => s.data);
  const adjustStock = useHardwareStore((s) => s.adjustStock);
  const transferStock = useHardwareStore((s) => s.transferStock);
  const pushToast = useHardwareStore((s) => s.pushToast);

  const [params] = useSearchParams();
  const [tab, setTab] = useState<'balances' | 'ledger'>('balances');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(params.get('status') ?? 'all');

  const [adjOpen, setAdjOpen] = useState(false);
  const [trfOpen, setTrfOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Adjustment state
  const [adjProductId, setAdjProductId] = useState(data.products[0]?.id ?? '');
  const [adjBranchId, setAdjBranchId] = useState(data.branches[0]?.id ?? '');
  const [adjBin, setAdjBin] = useState('BAY-A1');
  const [adjLot, setAdjLot] = useState('LOT-2612');
  const [adjType, setAdjType] = useState<'adjustment_in' | 'adjustment_out' | 'damage_writeoff' | 'opening'>('adjustment_in');
  const [adjQty, setAdjQty] = useState('10');
  const [adjReason, setAdjReason] = useState(data.settings.adjustmentReasons[0]);

  // Transfer state
  const [trfProductId, setTrfProductId] = useState(data.products[0]?.id ?? '');
  const [trfFrom, setTrfFrom] = useState(data.branches[0]?.id ?? '');
  const [trfTo, setTrfTo] = useState(data.branches[1]?.id ?? '');
  const [trfBin, setTrfBin] = useState('YARD-RCV');
  const [trfQty, setTrfQty] = useState('10');
  const [trfReason, setTrfReason] = useState('Branch rebalance transfer');

  const role = data.settings.activeRole;
  const activeBranch = data.settings.activeBranchId;
  const productMap = useMemo(() => new Map(data.products.map((p) => [p.id, p])), [data.products]);
  const branchMap = useMemo(() => new Map(data.branches.map((b) => [b.id, b])), [data.branches]);

  const filteredStocks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.stocks.filter((s) => {
      if (s.status === 'archived') return false;
      if (activeBranch !== 'all' && s.branchId !== activeBranch) return false;
      if (statusFilter === 'risk' && !['low', 'out_of_stock'].includes(s.status)) return false;
      else if (statusFilter !== 'all' && statusFilter !== 'risk' && s.status !== statusFilter) return false;
      const p = productMap.get(s.productId);
      if (q && !(
        s.refId.toLowerCase().includes(q) ||
        s.bin.toLowerCase().includes(q) ||
        s.lot.toLowerCase().includes(q) ||
        p?.name.toLowerCase().includes(q) ||
        p?.sku.toLowerCase().includes(q)
      )) return false;
      return true;
    });
  }, [data.stocks, activeBranch, statusFilter, search, productMap]);

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.movements.filter((m) => {
      if (activeBranch !== 'all' && m.branchId !== activeBranch) return false;
      const p = productMap.get(m.productId);
      if (q && !(
        m.refId.toLowerCase().includes(q) ||
        m.type.toLowerCase().includes(q) ||
        m.reason.toLowerCase().includes(q) ||
        m.referenceDocRef?.toLowerCase().includes(q) ||
        p?.sku.toLowerCase().includes(q) ||
        p?.name.toLowerCase().includes(q)
      )) return false;
      return true;
    });
  }, [data.movements, activeBranch, search, productMap]);

  const handleAdjust = () => {
    const parsed = stockAdjustmentSchema.safeParse({
      productId: adjProductId, branchId: adjBranchId, bin: adjBin, lot: adjLot,
      movementType: adjType, quantity: adjQty, reason: adjReason,
    });
    if (!parsed.success) {
      const m: Record<string, string> = {};
      parsed.error.issues.forEach((i) => { m[String(i.path[0])] = i.message; });
      setErrors(m);
      return;
    }
    const res = adjustStock(parsed.data);
    if (!res.ok) {
      setErrors({ quantity: res.error ?? 'Adjustment failed' });
      return;
    }
    pushToast({ title: 'Stock ledger updated', description: `Recorded ${res.refId}`, variant: 'success' });
    setAdjOpen(false);
    setErrors({});
  };

  const handleTransfer = () => {
    const parsed = stockTransferSchema.safeParse({
      productId: trfProductId, fromBranchId: trfFrom, toBranchId: trfTo,
      toBin: trfBin, quantity: trfQty, reason: trfReason,
    });
    if (!parsed.success) {
      const m: Record<string, string> = {};
      parsed.error.issues.forEach((i) => { m[String(i.path[0])] = i.message; });
      setErrors(m);
      return;
    }
    const res = transferStock(parsed.data);
    if (!res.ok) {
      setErrors({ quantity: res.error ?? 'Transfer failed' });
      return;
    }
    pushToast({ title: 'Branch transfer posted', description: `Ledger ref ${res.refId}`, variant: 'success' });
    setTrfOpen(false);
    setErrors({});
  };

  const handleExport = (kind: 'csv' | 'xlsx') => {
    if (tab === 'balances') {
      const headers = ['Ref ID', 'SKU', 'Item', 'Branch', 'Bin', 'Lot', 'On Hand', 'Reserved', 'Damaged', 'Available', 'Sold Total', 'Status'];
      const rows = filteredStocks.map((s) => {
        const p = productMap.get(s.productId);
        const b = branchMap.get(s.branchId);
        return [s.refId, p?.sku ?? '', p?.name ?? '', b?.name ?? '', s.bin, s.lot, s.onHand, s.reserved, s.damaged, getAvailableQty(s), s.soldTotal, s.status];
      });
      if (kind === 'csv') exportToCSV('leo-stock-balances.csv', headers, rows);
      else exportToExcel('leo-stock-balances.xlsx', [{ name: 'Balances', headers, rows }]);
    } else {
      const headers = ['Movement Ref', 'Timestamp', 'SKU', 'Branch', 'Type', 'OnHand Δ', 'Reserved Δ', 'Damaged Δ', 'Sold Δ', 'Reason', 'Doc Ref', 'By'];
      const rows = filteredMovements.map((m) => [
        m.refId, formatDateTime(m.createdAt), productMap.get(m.productId)?.sku ?? '', branchMap.get(m.branchId)?.city ?? '',
        m.type, m.quantity, m.reservedDelta, m.damagedDelta, m.soldDelta, m.reason, m.referenceDocRef ?? '', m.performedBy,
      ]);
      if (kind === 'csv') exportToCSV('leo-stock-ledger.csv', headers, rows);
      else exportToExcel('leo-stock-ledger.xlsx', [{ name: 'Ledger', headers, rows }]);
    }
    pushToast({ title: `Exported ${tab} (${kind.toUpperCase()})`, variant: 'success' });
  };

  const movTone = (t: MovementType) => {
    if (t === 'purchase_receive' || t === 'transfer_in' || t === 'adjustment_in' || t === 'return_accepted') return 'success';
    if (t === 'damage_writeoff' || t === 'return_damaged') return 'danger';
    if (t === 'sale_reserve' || t === 'sale_release') return 'accent';
    return 'neutral';
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Stock & Warehouses"
        subtitle="Branch-aware inventory separating On Hand, Reserved, Damaged, Available, and Sold via an append-only ledger."
        actions={
          <>
            {can(role, 'stock', 'export') && (
              <>
                <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}><Download className="w-3.5 h-3.5" /> CSV</Button>
                <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}><Download className="w-3.5 h-3.5" /> Excel</Button>
              </>
            )}
            {can(role, 'stock', 'create') && (
              <>
                <Button variant="secondary" size="sm" onClick={() => { setErrors({}); setTrfOpen(true); }}>
                  <ArrowLeftRight className="w-3.5 h-3.5" /> Transfer
                </Button>
                <Button variant="primary" size="sm" onClick={() => { setErrors({}); setAdjOpen(true); }}>
                  <SlidersHorizontal className="w-3.5 h-3.5" /> Adjust / Quarantine
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Tabs + Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="inline-flex rounded-lg border border-border bg-surface p-0.5 self-start">
          <button
            onClick={() => setTab('balances')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer flex items-center gap-1.5 ${tab === 'balances' ? 'bg-accent text-white' : 'text-ink-secondary hover:text-ink'}`}
          >
            <WarehouseIcon className="w-3.5 h-3.5" /> Branch Stock ({filteredStocks.length})
          </button>
          <button
            onClick={() => setTab('ledger')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer flex items-center gap-1.5 ${tab === 'ledger' ? 'bg-accent text-white' : 'text-ink-secondary hover:text-ink'}`}
          >
            <History className="w-3.5 h-3.5" /> Movement Ledger ({filteredMovements.length})
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative w-64">
            <Search className="w-4 h-4 text-ink-muted absolute left-2.5 top-2.5" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search SKU, bin, lot, MOV..." className="pl-8" />
          </div>
          {tab === 'balances' && (
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40">
              <option value="all">All Stock Status</option>
              <option value="risk">At Risk (Low + Out)</option>
              <option value="out_of_stock">Out of Stock</option>
              <option value="low">Low Stock</option>
              <option value="healthy">Healthy</option>
              <option value="overstock">Overstock</option>
            </Select>
          )}
        </div>
      </div>

      {tab === 'balances' ? (
        <Card className="overflow-hidden">
          {filteredStocks.length === 0 ? (
            <EmptyState icon={<WarehouseIcon className="w-5 h-5" />} title="No stock records found" description="Adjust filters or record opening stock." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-muted/70 border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                    <th className="py-2.5 px-3 font-semibold">Ref</th>
                    <th className="py-2.5 px-3 font-semibold">Item</th>
                    <th className="py-2.5 px-3 font-semibold">Branch / Bin / Lot</th>
                    <th className="py-2.5 px-3 font-semibold text-right">On Hand</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Reserved</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Damaged</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Available</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Sold</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs">
                  {filteredStocks.map((s) => {
                    const p = productMap.get(s.productId);
                    const b = branchMap.get(s.branchId);
                    const avail = getAvailableQty(s);
                    return (
                      <tr key={s.id} className="hover:bg-surface-muted/40">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-ink-muted">{s.refId}</td>
                        <td className="py-2.5 px-3 min-w-[180px]">
                          <div className="font-semibold text-ink">{p?.name ?? s.productId}</div>
                          <div className="text-[10px] text-ink-muted font-mono">{p?.sku} · {p?.baseUnit}</div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-medium text-ink">{b?.city} — <span className="font-mono">{s.bin}</span></div>
                          <div className="text-[10px] text-ink-muted font-mono">{s.lot}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-medium">{formatNumber(s.onHand)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-accent font-medium">{formatNumber(s.reserved)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-red-600">{formatNumber(s.damaged)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-bold text-ink">{formatNumber(avail)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-ink-muted">{formatNumber(s.soldTotal)}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap"><StatusBadge status={s.status} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted/70 border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 px-3 font-semibold">Ref / Date</th>
                  <th className="py-2.5 px-3 font-semibold">Item / Branch</th>
                  <th className="py-2.5 px-3 font-semibold">Movement</th>
                  <th className="py-2.5 px-3 font-semibold text-right">OnHand Δ</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Rsv Δ</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Dmg Δ</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Sold Δ</th>
                  <th className="py-2.5 px-3 font-semibold">Reason & Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filteredMovements.map((m) => {
                  const p = productMap.get(m.productId);
                  const b = branchMap.get(m.branchId);
                  return (
                    <tr key={m.id} className="hover:bg-surface-muted/40">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-ink">{m.refId}</div>
                        <div className="text-[10px] text-ink-muted">{formatDateTime(m.createdAt)}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-ink">{p?.sku} · {m.bin}</div>
                        <div className="text-[10px] text-ink-muted">{b?.city} · {m.lot}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <Badge tone={movTone(m.type)}>{m.type.replace(/_/g, ' ')}</Badge>
                        {m.referenceDocRef && <div className="text-[10px] font-mono text-ink-muted mt-0.5">{m.referenceDocRef}</div>}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono font-semibold ${m.quantity > 0 ? 'text-emerald-600' : m.quantity < 0 ? 'text-red-600' : 'text-ink-muted'}`}>
                        {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-accent">{m.reservedDelta > 0 ? `+${m.reservedDelta}` : m.reservedDelta}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-red-600">{m.damagedDelta > 0 ? `+${m.damagedDelta}` : m.damagedDelta}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-ink-secondary">{m.soldDelta > 0 ? `+${m.soldDelta}` : m.soldDelta}</td>
                      <td className="py-2.5 px-3 min-w-[200px]">
                        <div className="text-ink">{m.reason}</div>
                        <div className="text-[10px] text-ink-muted">By {m.performedBy}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Adjust Stock Modal */}
      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Record Stock Adjustment / Quarantine"
        description="Creates an immutable ledger movement entry rather than overwriting history."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleAdjust}>Post Adjustment</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Product" required error={errors.productId} className="sm:col-span-2">
            <Select value={adjProductId} onChange={(e) => setAdjProductId(e.target.value)}>
              {data.products.filter((p) => p.status !== 'archived').map((p) => (
                <option key={p.id} value={p.id}>{p.sku} — {p.name} ({p.baseUnit})</option>
              ))}
            </Select>
          </Field>
          <Field label="Branch" required>
            <Select value={adjBranchId} onChange={(e) => setAdjBranchId(e.target.value)}>
              {data.branches.map((b) => <option key={b.id} value={b.id}>{b.city} — {b.name}</option>)}
            </Select>
          </Field>
          <Field label="Movement Type" required>
            <Select value={adjType} onChange={(e) => setAdjType(e.target.value as typeof adjType)}>
              <option value="adjustment_in">Adjustment In (+)</option>
              <option value="adjustment_out">Adjustment Out (-)</option>
              <option value="damage_writeoff">Damage Quarantine</option>
              <option value="opening">Opening Stock</option>
            </Select>
          </Field>
          <Field label="Bin / Rack" required error={errors.bin}><Input value={adjBin} onChange={(e) => setAdjBin(e.target.value)} /></Field>
          <Field label="Lot" required error={errors.lot}><Input value={adjLot} onChange={(e) => setAdjLot(e.target.value)} /></Field>
          <Field label="Quantity (base unit)" required error={errors.quantity}>
            <Input type="number" min="0.01" step="any" value={adjQty} onChange={(e) => setAdjQty(e.target.value)} />
          </Field>
          <Field label="Reason" required error={errors.reason}>
            <Select value={adjReason} onChange={(e) => setAdjReason(e.target.value)}>
              {data.settings.adjustmentReasons.map((r) => <option key={r} value={r}>{r}</option>)}
            </Select>
          </Field>
        </div>
      </Modal>

      {/* Transfer Stock Modal */}
      <Modal
        open={trfOpen}
        onClose={() => setTrfOpen(false)}
        title="Branch-to-Branch Stock Transfer"
        description="Atomically records transfer_out and transfer_in entries in the inventory ledger."
        footer={
          <>
            <Button variant="secondary" onClick={() => setTrfOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleTransfer}>Post Transfer</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Product" required className="sm:col-span-2">
            <Select value={trfProductId} onChange={(e) => setTrfProductId(e.target.value)}>
              {data.products.filter((p) => p.status !== 'archived').map((p) => (
                <option key={p.id} value={p.id}>{p.sku} — {p.name} ({p.baseUnit})</option>
              ))}
            </Select>
          </Field>
          <Field label="From Branch" required>
            <Select value={trfFrom} onChange={(e) => setTrfFrom(e.target.value)}>
              {data.branches.map((b) => <option key={b.id} value={b.id}>{b.city} — {b.name}</option>)}
            </Select>
          </Field>
          <Field label="To Branch" required error={errors.toBranchId}>
            <Select value={trfTo} onChange={(e) => setTrfTo(e.target.value)}>
              {data.branches.map((b) => <option key={b.id} value={b.id}>{b.city} — {b.name}</option>)}
            </Select>
          </Field>
          <Field label="Quantity (base unit)" required error={errors.quantity}>
            <Input type="number" min="0.01" step="any" value={trfQty} onChange={(e) => setTrfQty(e.target.value)} />
          </Field>
          <Field label="Destination Bin" required error={errors.toBin}>
            <Input value={trfBin} onChange={(e) => setTrfBin(e.target.value)} />
          </Field>
          <Field label="Transfer Reason" required className="sm:col-span-2">
            <Input value={trfReason} onChange={(e) => setTrfReason(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
