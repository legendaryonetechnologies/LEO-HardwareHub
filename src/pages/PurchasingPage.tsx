import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  PackageCheck,
  IndianRupee,
  Download,
  ShoppingCart,
  Trash2,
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
} from '@/components/ui/primitives';
import { getUnitOptions } from '@/lib/calculations';
import { can } from '@/lib/permissions';
import { exportToCSV } from '@/lib/exports';
import { formatDate, formatINR, generateId, roundCurrency } from '@/lib/utils';
import type { POLineItem, PurchaseOrder } from '@/types/models';

export function PurchasingPage() {
  const data = useHardwareStore((s) => s.data);
  const savePurchaseOrder = useHardwareStore((s) => s.savePurchaseOrder);
  const receivePOItems = useHardwareStore((s) => s.receivePOItems);
  const recordPOPayment = useHardwareStore((s) => s.recordPOPayment);
  const pushToast = useHardwareStore((s) => s.pushToast);

  const [tab, setTab] = useState<'pos' | 'suppliers'>('pos');
  const [search, setSearch] = useState('');
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [receivePO, setReceivePO] = useState<PurchaseOrder | null>(null);
  const [receiveQtys, setReceiveQtys] = useState<Record<string, string>>({});

  // New PO state
  const [supplierId, setSupplierId] = useState(data.suppliers[0]?.id ?? '');
  const [branchId, setBranchId] = useState(data.branches[0]?.id ?? '');
  const [expectedDate, setExpectedDate] = useState(new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10));
  const [poLines, setPoLines] = useState<POLineItem[]>([]);
  const [pickProductId, setPickProductId] = useState(data.products[0]?.id ?? '');
  const [pickQty, setPickQty] = useState('10');
  const [pickUnit, setPickUnit] = useState<string>(data.products[0]?.baseUnit ?? 'pcs');

  const role = data.settings.activeRole;
  const activeBranch = data.settings.activeBranchId;

  const filteredPOs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.purchaseOrders.filter((po) => {
      if (activeBranch !== 'all' && po.branchId !== activeBranch) return false;
      if (q && !(po.refId.toLowerCase().includes(q) || po.supplierName.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [data.purchaseOrders, activeBranch, search]);

  const addPOLine = () => {
    const p = data.products.find((pr) => pr.id === pickProductId);
    const qty = Number(pickQty);
    if (!p || !Number.isFinite(qty) || qty <= 0) return;
    const conv = p.packConversions.find((c) => c.unit === pickUnit)?.toBaseFactor ?? 1;
    const unitCost = roundCurrency(p.costRate * conv);
    const lineTotal = roundCurrency(qty * unitCost * (1 + p.taxPercent / 100));
    setPoLines((prev) => [
      ...prev,
      {
        id: generateId('poli'),
        productId: p.id, sku: p.sku, productName: p.name, unit: pickUnit, conversionFactor: conv,
        orderedQty: qty, receivedQty: 0, unitCost, taxPercent: p.taxPercent, lineTotal,
      },
    ]);
  };

  const handleSavePO = () => {
    const res = savePurchaseOrder({
      branchId, supplierId, expectedDate: new Date(expectedDate).toISOString(),
      paymentDueDate: new Date(dueDate).toISOString(), lineItems: poLines, status: 'ordered',
    });
    if (!res.ok) {
      pushToast({ title: 'Error', description: res.error, variant: 'danger' });
      return;
    }
    pushToast({ title: 'Purchase Order created', description: res.refId, variant: 'success' });
    setPoModalOpen(false);
    setPoLines([]);
  };

  const openReceive = (po: PurchaseOrder) => {
    setReceivePO(po);
    const map: Record<string, string> = {};
    po.lineItems.forEach((li) => {
      map[li.id] = String(Math.max(0, roundCurrency(li.orderedQty - li.receivedQty)));
    });
    setReceiveQtys(map);
  };

  const commitReceive = () => {
    if (!receivePO) return;
    const receipts = receivePO.lineItems.map((li) => ({
      lineId: li.id,
      receiveQty: Number(receiveQtys[li.id] || 0),
    }));
    const res = receivePOItems({ poId: receivePO.id, receipts });
    if (!res.ok) {
      pushToast({ title: 'Receipt blocked', description: res.error, variant: 'danger' });
      return;
    }
    pushToast({ title: 'Goods received into stock ledger', description: res.refId, variant: 'success' });
    setReceivePO(null);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Purchasing"
        subtitle="Manage supplier purchase orders, receive partial quantities directly into the stock ledger, and track payables."
        actions={
          <>
            {can(role, 'purchasing', 'export') && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  exportToCSV(
                    'leo-purchase-orders.csv',
                    ['PO Ref', 'Supplier', 'Expected', 'Total Cost', 'Paid', 'Due', 'Status'],
                    filteredPOs.map((p) => [p.refId, p.supplierName, formatDate(p.expectedDate), p.totalCost, p.paidAmount, p.totalCost - p.paidAmount, p.status])
                  );
                }}
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
            )}
            {can(role, 'purchasing', 'create') && (
              <Button variant="primary" size="sm" onClick={() => setPoModalOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> New PO
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
          <button
            onClick={() => setTab('pos')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${tab === 'pos' ? 'bg-accent text-white' : 'text-ink-secondary'}`}
          >
            Purchase Orders ({filteredPOs.length})
          </button>
          <button
            onClick={() => setTab('suppliers')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${tab === 'suppliers' ? 'bg-accent text-white' : 'text-ink-secondary'}`}
          >
            Suppliers ({data.suppliers.length})
          </button>
        </div>
        <div className="relative w-64">
          <Search className="w-4 h-4 text-ink-muted absolute left-2.5 top-2.5" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search PO ref or supplier..." className="pl-8" />
        </div>
      </div>

      {tab === 'pos' ? (
        <Card className="overflow-hidden">
          {filteredPOs.length === 0 ? (
            <EmptyState icon={<ShoppingCart className="w-5 h-5" />} title="No purchase orders" description="Create a PO to replenish low stock." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-muted/70 border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                    <th className="py-2.5 px-3 font-semibold">PO / Branch</th>
                    <th className="py-2.5 px-3 font-semibold">Supplier</th>
                    <th className="py-2.5 px-3 font-semibold">Expected</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Received / Ordered</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Total Cost</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Payable Due</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs">
                  {filteredPOs.map((po) => {
                    const ordered = po.lineItems.reduce((s, l) => s + l.orderedQty, 0);
                    const received = po.lineItems.reduce((s, l) => s + l.receivedQty, 0);
                    const due = roundCurrency(Math.max(0, po.totalCost - po.paidAmount));
                    return (
                      <tr key={po.id} className="hover:bg-surface-muted/40">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-mono font-semibold text-ink">{po.refId}</div>
                          <div className="text-[10px] text-ink-muted">{data.branches.find((b) => b.id === po.branchId)?.city}</div>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-ink">{po.supplierName}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-ink-secondary">{formatDate(po.expectedDate)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          <span className="font-semibold text-ink">{received}</span> / {ordered}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-ink">{formatINR(po.totalCost)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-amber-700 dark:text-amber-400">{formatINR(due)}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap"><StatusBadge status={po.status} /></td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1">
                            {['ordered', 'partially_received', 'draft'].includes(po.status) && can(role, 'purchasing', 'approve') && (
                              <Button variant="subtle" size="xs" onClick={() => openReceive(po)}>
                                <PackageCheck className="w-3 h-3" /> Receive
                              </Button>
                            )}
                            {due > 0.01 && po.status !== 'cancelled' && can(role, 'purchasing', 'approve') && (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => {
                                  const r = recordPOPayment(po.id, due);
                                  pushToast({ title: r.ok ? 'Demo supplier payment logged' : 'Error', description: r.error ?? formatINR(due), variant: r.ok ? 'success' : 'danger' });
                                }}
                              >
                                <IndianRupee className="w-3 h-3" /> Pay
                              </Button>
                            )}
                          </div>
                        </td>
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
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface-muted/70 border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 px-3">Ref</th><th className="py-2.5 px-3">Supplier</th><th className="py-2.5 px-3">Contact</th><th className="py-2.5 px-3">City</th><th className="py-2.5 px-3">Terms</th><th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-muted/40">
                    <td className="py-2.5 px-3 font-mono text-ink-muted">{s.refId}</td>
                    <td className="py-2.5 px-3 font-semibold text-ink">{s.name}</td>
                    <td className="py-2.5 px-3">{s.contactPerson} · <span className="text-ink-muted">{s.phone}</span></td>
                    <td className="py-2.5 px-3">{s.city}</td>
                    <td className="py-2.5 px-3">{s.paymentTerms}</td>
                    <td className="py-2.5 px-3"><StatusBadge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create PO Modal */}
      <Modal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Create Purchase Order"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPoModalOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={poLines.length === 0} onClick={handleSavePO}>Issue PO</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Supplier" required>
              <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                {data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.city})</option>)}
              </Select>
            </Field>
            <Field label="Receiving Branch" required>
              <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {data.branches.map((b) => <option key={b.id} value={b.id}>{b.city} — {b.name}</option>)}
              </Select>
            </Field>
            <Field label="Expected Delivery"><Input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} /></Field>
            <Field label="Payment Due Date"><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
          </div>

          <div className="p-3 rounded-lg border border-border bg-surface-muted/40 grid grid-cols-12 gap-2 items-end">
            <div className="col-span-6">
              <label className="text-[11px] text-ink-muted block mb-1">Item</label>
              <Select
                value={pickProductId}
                onChange={(e) => {
                  setPickProductId(e.target.value);
                  const prod = data.products.find((p) => p.id === e.target.value);
                  if (prod) setPickUnit(prod.baseUnit);
                }}
              >
                {data.products.filter((p) => p.status !== 'archived').map((p) => (
                  <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>
                ))}
              </Select>
            </div>
            <div className="col-span-2">
              <label className="text-[11px] text-ink-muted block mb-1">Unit</label>
              <Select value={pickUnit} onChange={(e) => setPickUnit(e.target.value)}>
                {(data.products.find((p) => p.id === pickProductId) ? getUnitOptions(data.products.find((p) => p.id === pickProductId)!) : []).map((u) => (
                  <option key={u.unit} value={u.unit}>{u.unit}</option>
                ))}
              </Select>
            </div>
            <div className="col-span-2">
              <label className="text-[11px] text-ink-muted block mb-1">Qty</label>
              <Input type="number" min="1" value={pickQty} onChange={(e) => setPickQty(e.target.value)} />
            </div>
            <div className="col-span-2">
              <Button variant="primary" className="w-full" onClick={addPOLine}>Add</Button>
            </div>
          </div>

          {poLines.length > 0 && (
            <div className="border border-border rounded-lg divide-y divide-border text-xs">
              {poLines.map((li) => (
                <div key={li.id} className="p-2.5 flex items-center justify-between">
                  <div><span className="font-medium text-ink">{li.productName}</span> · {li.orderedQty} {li.unit} × {formatINR(li.unitCost)}</div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold tabular-nums">{formatINR(li.lineTotal)}</span>
                    <button onClick={() => setPoLines((prev) => prev.filter((x) => x.id !== li.id))} className="text-red-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Receive Partial Qty Modal */}
      <Modal
        open={Boolean(receivePO)}
        onClose={() => setReceivePO(null)}
        title={`Receive Stock — ${receivePO?.refId ?? ''}`}
        description="Enter quantities arriving now. Remaining quantities stay open on the PO for future delivery."
        footer={
          <>
            <Button variant="secondary" onClick={() => setReceivePO(null)}>Cancel</Button>
            <Button variant="primary" onClick={commitReceive}>Post Goods Receipt</Button>
          </>
        }
      >
        {receivePO && (
          <div className="space-y-2.5">
            {receivePO.lineItems.map((li) => {
              const rem = Math.max(0, roundCurrency(li.orderedQty - li.receivedQty));
              return (
                <div key={li.id} className="p-3 rounded-lg border border-border flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-ink">{li.productName}</div>
                    <div className="text-[10px] text-ink-muted font-mono">
                      Ordered: {li.orderedQty} {li.unit} · Already received: {li.receivedQty} · Remaining: {rem}
                    </div>
                  </div>
                  <Input
                    type="number"
                    min="0"
                    max={rem}
                    className="w-24 text-right"
                    value={receiveQtys[li.id] ?? '0'}
                    onChange={(e) => setReceiveQtys((prev) => ({ ...prev, [li.id]: e.target.value }))}
                  />
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
}
