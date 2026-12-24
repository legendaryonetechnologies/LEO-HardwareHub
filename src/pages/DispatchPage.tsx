import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Truck,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Download,
} from 'lucide-react';
import { useHardwareStore } from '@/store/useHardwareStore';
import {
  Card,
  Button,
  Input,
  Select,
  Textarea,
  Field,
  Modal,
  StatusBadge,
  PageHeader,
  EmptyState,
  Badge,
} from '@/components/ui/primitives';
import { can } from '@/lib/permissions';
import { dispatchFormSchema } from '@/lib/validation';
import { exportToCSV } from '@/lib/exports';
import { formatDate } from '@/lib/utils';

export function DispatchPage() {
  const data = useHardwareStore((s) => s.data);
  const createDispatch = useHardwareStore((s) => s.createDispatch);
  const updateDispatchStatus = useHardwareStore((s) => s.updateDispatchStatus);
  const reconcileReturn = useHardwareStore((s) => s.reconcileReturn);
  const createReturnRecord = useHardwareStore((s) => s.createReturnRecord);
  const pushToast = useHardwareStore((s) => s.pushToast);

  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [kindFilter, setKindFilter] = useState<'all' | 'dispatch' | 'return'>('all');
  const [dspOpen, setDspOpen] = useState(Boolean(params.get('invoice')));
  const [retOpen, setRetOpen] = useState(false);

  const postedInvoices = data.quotesOrders.filter((q) => q.kind === 'invoice' && !['cancelled', 'reversed', 'draft'].includes(q.status));

  const [invoiceId, setInvoiceId] = useState(params.get('invoice') ?? postedInvoices[0]?.id ?? '');
  const [vehicle, setVehicle] = useState('TN-09-CL-4821 (Lorry)');
  const [driver, setDriver] = useState('Velu S.');
  const [site, setSite] = useState('');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [proofNote, setProofNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Return state
  const [retInvoiceId, setRetInvoiceId] = useState(postedInvoices[0]?.id ?? '');
  const [retCondition, setRetCondition] = useState<'good' | 'damaged'>('good');
  const [retNote, setRetNote] = useState('');
  const [retQtyMap, setRetQtyMap] = useState<Record<string, string>>({});

  const role = data.settings.activeRole;
  const activeBranch = data.settings.activeBranchId;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.dispatchReturns.filter((d) => {
      if (d.status === 'archived') return false;
      if (activeBranch !== 'all' && d.branchId !== activeBranch) return false;
      if (kindFilter !== 'all' && d.kind !== kindFilter) return false;
      if (q && !(
        d.refId.toLowerCase().includes(q) ||
        d.invoiceRefId.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.driver.toLowerCase().includes(q) ||
        d.vehicle.toLowerCase().includes(q) ||
        d.site.toLowerCase().includes(q)
      )) return false;
      return true;
    });
  }, [data.dispatchReturns, activeBranch, kindFilter, search]);

  const handleCreateDispatch = () => {
    const parsed = dispatchFormSchema.safeParse({ invoiceId, vehicle, driver, site, scheduledDate, proofNote });
    if (!parsed.success) {
      const m: Record<string, string> = {};
      parsed.error.issues.forEach((i) => { m[String(i.path[0])] = i.message; });
      setErrors(m);
      return;
    }
    const res = createDispatch({ ...parsed.data, scheduledDate: new Date(scheduledDate).toISOString() });
    if (!res.ok) {
      pushToast({ title: 'Error', description: res.error, variant: 'danger' });
      return;
    }
    pushToast({ title: 'Dispatch scheduled', description: res.refId, variant: 'success' });
    setDspOpen(false);
    setErrors({});
  };

  const handleCreateReturn = () => {
    const inv = postedInvoices.find((i) => i.id === retInvoiceId);
    if (!inv) return;
    const items = inv.lineItems
      .map((li) => ({ productId: li.productId, returnedQty: Number(retQtyMap[li.productId] || 0), condition: retCondition }))
      .filter((i) => i.returnedQty > 0);
    const res = createReturnRecord({
      invoiceId: inv.id,
      vehicle: 'Return Pickup',
      driver: 'Counter / Yard',
      site: inv.projectSite || inv.customerName,
      scheduledDate: new Date().toISOString(),
      proofNote: retNote || 'Customer return logged for inspection',
      condition: retCondition,
      items,
    });
    if (!res.ok) {
      pushToast({ title: 'Cannot log return', description: res.error, variant: 'danger' });
      return;
    }
    pushToast({ title: 'Return logged', description: `${res.refId} awaiting inspection`, variant: 'warning' });
    setRetOpen(false);
    setRetQtyMap({});
    setRetNote('');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Dispatch & Returns"
        subtitle="Delivery board, proof notes, accepted/damaged return inspection, and stock reconciliation."
        actions={
          <>
            {can(role, 'dispatch', 'export') && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  exportToCSV(
                    'leo-dispatch-returns.csv',
                    ['Ref', 'Type', 'Invoice', 'Customer', 'Vehicle', 'Driver', 'Site', 'Date', 'Status', 'Reconciled'],
                    filtered.map((d) => [d.refId, d.kind, d.invoiceRefId, d.customerName, d.vehicle, d.driver, d.site, formatDate(d.scheduledDate), d.status, d.reconciledToStock ? 'Yes' : 'No'])
                  );
                }}
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
            )}
            {can(role, 'dispatch', 'create') && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setRetOpen(true)}>
                  <RotateCcw className="w-3.5 h-3.5" /> Log Return
                </Button>
                <Button variant="primary" size="sm" onClick={() => {
                  const inv = postedInvoices.find((i) => i.id === invoiceId);
                  if (inv && !site) setSite(inv.projectSite || inv.customerName);
                  setDspOpen(true);
                }}>
                  <Plus className="w-3.5 h-3.5" /> Schedule Dispatch
                </Button>
              </>
            )}
          </>
        }
      />

      <Card className="p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-ink-muted absolute left-2.5 top-2.5" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search DSP/RET ref, INV, vehicle, driver, site..." className="pl-8" />
        </div>
        <Select value={kindFilter} onChange={(e) => setKindFilter(e.target.value as 'all' | 'dispatch' | 'return')} className="w-40">
          <option value="all">All Records</option>
          <option value="dispatch">Dispatches</option>
          <option value="return">Returns</option>
        </Select>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState icon={<Truck className="w-5 h-5" />} title="No dispatch or return records" description="Schedule a delivery from a posted invoice." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted/70 border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 px-3 font-semibold">Ref / Invoice</th>
                  <th className="py-2.5 px-3 font-semibold">Vehicle & Driver</th>
                  <th className="py-2.5 px-3 font-semibold">Site / Proof Note</th>
                  <th className="py-2.5 px-3 font-semibold">Scheduled</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-surface-muted/40">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-mono font-semibold text-ink flex items-center gap-1.5">
                        {d.kind === 'return' ? <RotateCcw className="w-3 h-3 text-amber-500" /> : <Truck className="w-3 h-3 text-accent" />}
                        {d.refId}
                      </div>
                      <div className="text-[10px] font-mono text-ink-muted">{d.invoiceRefId} · {d.customerName}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-medium text-ink">{d.vehicle}</div>
                      <div className="text-[10px] text-ink-muted">Driver: {d.driver}</div>
                    </td>
                    <td className="py-2.5 px-3 min-w-[200px]">
                      <div className="font-medium text-ink">{d.site}</div>
                      <div className="text-[10px] text-ink-muted line-clamp-1">{d.proofNote || '—'}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-ink-secondary">{formatDate(d.scheduledDate)}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusBadge status={d.status} />
                      {d.reconciledToStock && <div className="mt-0.5"><Badge tone="neutral">Reconciled</Badge></div>}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex gap-1">
                        {d.kind === 'dispatch' && d.status === 'scheduled' && (
                          <Button variant="outline" size="xs" onClick={() => updateDispatchStatus(d.id, 'in_transit')}>Start Transit</Button>
                        )}
                        {d.kind === 'dispatch' && ['loaded', 'in_transit', 'scheduled'].includes(d.status) && (
                          <Button
                            variant="primary"
                            size="xs"
                            onClick={() => {
                              updateDispatchStatus(d.id, 'delivered', 'Delivered & signed (demo confirmation)');
                              pushToast({ title: 'Marked delivered', description: d.refId, variant: 'success' });
                            }}
                          >
                            <CheckCircle2 className="w-3 h-3" /> Delivered
                          </Button>
                        )}
                        {d.kind === 'return' && d.status === 'return_pending' && can(role, 'dispatch', 'approve') && (
                          <>
                            <Button
                              variant="subtle"
                              size="xs"
                              onClick={() => {
                                const r = reconcileReturn(d.id, 'return_accepted', 'Accepted back into sellable stock');
                                pushToast({ title: r.ok ? 'Accepted & restocked' : 'Error', description: r.error ?? d.refId, variant: r.ok ? 'success' : 'danger' });
                              }}
                            >
                              <CheckCircle2 className="w-3 h-3" /> Accept
                            </Button>
                            <Button
                              variant="outline"
                              size="xs"
                              className="text-red-600"
                              onClick={() => {
                                const r = reconcileReturn(d.id, 'return_damaged', 'Quarantined as damaged stock');
                                pushToast({ title: r.ok ? 'Quarantined damaged' : 'Error', description: r.error ?? d.refId, variant: r.ok ? 'warning' : 'danger' });
                              }}
                            >
                              <AlertTriangle className="w-3 h-3" /> Damaged
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Schedule Dispatch Modal */}
      <Modal
        open={dspOpen}
        onClose={() => setDspOpen(false)}
        title="Schedule Site Dispatch"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDspOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreateDispatch}>Schedule Dispatch</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Posted Invoice" required error={errors.invoiceId} className="sm:col-span-2">
            <Select
              value={invoiceId}
              onChange={(e) => {
                setInvoiceId(e.target.value);
                const inv = postedInvoices.find((i) => i.id === e.target.value);
                if (inv) setSite(inv.projectSite || inv.customerName);
              }}
            >
              {postedInvoices.map((inv) => <option key={inv.id} value={inv.id}>{inv.refId} — {inv.customerName}</option>)}
            </Select>
          </Field>
          <Field label="Vehicle" required error={errors.vehicle}><Input value={vehicle} onChange={(e) => setVehicle(e.target.value)} /></Field>
          <Field label="Driver" required error={errors.driver}><Input value={driver} onChange={(e) => setDriver(e.target.value)} /></Field>
          <Field label="Delivery Site" required error={errors.site} className="sm:col-span-2"><Input value={site} onChange={(e) => setSite(e.target.value)} /></Field>
          <Field label="Scheduled Date" required><Input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} /></Field>
          <Field label="Gate / Proof Note"><Input value={proofNote} onChange={(e) => setProofNote(e.target.value)} placeholder="Optional delivery note" /></Field>
        </div>
      </Modal>

      {/* Log Return Modal */}
      <Modal
        open={retOpen}
        onClose={() => setRetOpen(false)}
        title="Log Customer Return"
        description="Creates a pending return inspection record. Stock is only adjusted once accepted or quarantined."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRetOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreateReturn}>Log Return</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Source Invoice" required>
            <Select value={retInvoiceId} onChange={(e) => { setRetInvoiceId(e.target.value); setRetQtyMap({}); }}>
              {postedInvoices.map((inv) => <option key={inv.id} value={inv.id}>{inv.refId} — {inv.customerName}</option>)}
            </Select>
          </Field>
          <Field label="Reported Condition">
            <Select value={retCondition} onChange={(e) => setRetCondition(e.target.value as 'good' | 'damaged')}>
              <option value="good">Good / Sealed (Inspect for restock)</option>
              <option value="damaged">Damaged (Inspect for quarantine)</option>
            </Select>
          </Field>
          <div className="space-y-2 border border-border rounded-lg p-2.5">
            <div className="text-[11px] font-semibold text-ink-muted">Returned Quantities</div>
            {postedInvoices.find((i) => i.id === retInvoiceId)?.lineItems.map((li) => (
              <div key={li.id} className="flex items-center justify-between gap-2 text-xs">
                <span>{li.productName} (Sold: {li.qty} {li.unit})</span>
                <Input
                  type="number" min="0" max={li.qty} className="w-20 text-right"
                  value={retQtyMap[li.productId] ?? '0'}
                  onChange={(e) => setRetQtyMap((prev) => ({ ...prev, [li.productId]: e.target.value }))}
                />
              </div>
            ))}
          </div>
          <Field label="Inspection / Proof Note">
            <Textarea rows={2} value={retNote} onChange={(e) => setRetNote(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
