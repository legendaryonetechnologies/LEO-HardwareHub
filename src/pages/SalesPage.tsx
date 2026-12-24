import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  Printer,
  Eye,
  Trash2,
  CheckCircle2,
  Lock,
  Unlock,
  FileCheck2,
  IndianRupee,
  XCircle,
  ReceiptText,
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
  Drawer,
  StatusBadge,
  PageHeader,
  EmptyState,
  Badge,
  ConfirmDialog,
} from '@/components/ui/primitives';
import { computeLineItem, computeOrderTotals, getUnitOptions, getProductBranchAvailability } from '@/lib/calculations';
import { can } from '@/lib/permissions';
import { exportToCSV, exportToExcel, printQuoteOrInvoice } from '@/lib/exports';
import { formatDate, formatINR, generateId, roundCurrency } from '@/lib/utils';
import type { LineItemSnapshot, PaymentEntry, QuoteOrder } from '@/types/models';

export function SalesPage() {
  const data = useHardwareStore((s) => s.data);
  const saveQuoteOrOrder = useHardwareStore((s) => s.saveQuoteOrOrder);
  const approveQuote = useHardwareStore((s) => s.approveQuote);
  const reserveStockForOrder = useHardwareStore((s) => s.reserveStockForOrder);
  const releaseStockForOrder = useHardwareStore((s) => s.releaseStockForOrder);
  const convertQuoteToInvoice = useHardwareStore((s) => s.convertQuoteToInvoice);
  const recordOrderPayment = useHardwareStore((s) => s.recordOrderPayment);
  const cancelOrReverseOrder = useHardwareStore((s) => s.cancelOrReverseOrder);
  const pushToast = useHardwareStore((s) => s.pushToast);

  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  const [search, setSearch] = useState(params.get('q') ?? '');
  const [kindFilter, setKindFilter] = useState<'all' | 'quote' | 'invoice'>(
    (params.get('kind') as 'quote' | 'invoice') || 'all'
  );
  const [statusFilter, setStatusFilter] = useState('all');

  const [builderOpen, setBuilderOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [payModal, setPayModal] = useState<QuoteOrder | null>(null);
  const [cancelTarget, setCancelTarget] = useState<QuoteOrder | null>(null);

  // Builder state
  const [docKind, setDocKind] = useState<'quote' | 'invoice'>('quote');
  const [branchId, setBranchId] = useState(data.branches[0]?.id ?? '');
  const [contractorId, setContractorId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [projectSite, setProjectSite] = useState('');
  const [discount, setDiscount] = useState('0');
  const [deliveryFee, setDeliveryFee] = useState('0');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<LineItemSnapshot[]>([]);
  const [pickProductId, setPickProductId] = useState(data.products[0]?.id ?? '');
  const [pickUnit, setPickUnit] = useState('');
  const [pickQty, setPickQty] = useState('1');

  // Payment modal state
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentEntry['method']>('bank_transfer');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  const role = data.settings.activeRole;
  const activeBranch = data.settings.activeBranchId;
  const detailOrder = useMemo(
    () => data.quotesOrders.find((q) => q.id === detailId) ?? null,
    [data.quotesOrders, detailId]
  );

  // Open builder automatically if navigated with ?new=quote
  useEffect(() => {
    if (params.get('new') === 'quote') {
      const cId = params.get('contractor') ?? '';
      openNewBuilder('quote', cId);
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedProduct = useMemo(
    () => data.products.find((p) => p.id === pickProductId) ?? data.products[0],
    [data.products, pickProductId]
  );

  useEffect(() => {
    if (selectedProduct) {
      setPickUnit(selectedProduct.baseUnit);
    }
  }, [selectedProduct]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.quotesOrders.filter((o) => {
      if (o.archived) return false;
      if (activeBranch !== 'all' && o.branchId !== activeBranch) return false;
      if (kindFilter !== 'all' && o.kind !== kindFilter) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (q && !(
        o.refId.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.projectSite?.toLowerCase().includes(q) ||
        o.quoteRefId?.toLowerCase().includes(q)
      )) return false;
      return true;
    });
  }, [data.quotesOrders, activeBranch, kindFilter, statusFilter, search]);

  const openNewBuilder = (kind: 'quote' | 'invoice', presetContractorId = '') => {
    setDocKind(kind);
    setBranchId(activeBranch !== 'all' ? activeBranch : data.branches[0]?.id ?? '');
    const ctr = data.contractors.find((c) => c.id === presetContractorId);
    setContractorId(ctr?.id ?? '');
    setCustomerName(ctr?.firm ?? '');
    setCustomerPhone(ctr?.phone ?? '');
    setProjectSite(ctr?.projectReference ?? '');
    setDiscount('0');
    setDeliveryFee('500');
    setNotes('');
    setLines([]);
    setBuilderOpen(true);
  };

  const handleContractorSelect = (id: string) => {
    setContractorId(id);
    const ctr = data.contractors.find((c) => c.id === id);
    if (ctr) {
      setCustomerName(ctr.firm);
      setCustomerPhone(ctr.phone);
      setProjectSite(ctr.projectReference);
      setBranchId(ctr.branchId);
    }
  };

  const addLineItem = () => {
    if (!selectedProduct) return;
    const qty = Number(pickQty);
    if (!Number.isFinite(qty) || qty <= 0) return;
    const li = computeLineItem({
      id: generateId('li'),
      product: selectedProduct,
      unit: pickUnit || selectedProduct.baseUnit,
      qty,
    });
    setLines((prev) => [...prev, li]);
    setPickQty('1');
  };

  const totals = useMemo(
    () =>
      computeOrderTotals({
        lineItems: lines,
        discount: Number(discount) || 0,
        deliveryFee: Number(deliveryFee) || 0,
      }),
    [lines, discount, deliveryFee]
  );

  const handleSaveDoc = () => {
    if (!customerName.trim()) {
      pushToast({ title: 'Customer name required', variant: 'danger' });
      return;
    }
    const res = saveQuoteOrOrder({
      kind: docKind,
      branchId,
      contractorId: contractorId || undefined,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim() || undefined,
      projectSite: projectSite.trim() || undefined,
      lineItems: lines,
      discount: Number(discount) || 0,
      deliveryFee: Number(deliveryFee) || 0,
      notes: notes.trim() || undefined,
    });
    if (!res.ok) {
      pushToast({ title: 'Could not save', description: res.error, variant: 'danger' });
      return;
    }
    pushToast({ title: `${docKind === 'quote' ? 'Quote' : 'Invoice draft'} created`, description: res.refId, variant: 'success' });
    setBuilderOpen(false);
    if (res.id) setDetailId(res.id);
  };

  const handleRecordPayment = () => {
    if (!payModal) return;
    const amt = Number(payAmount);
    const res = recordOrderPayment({
      orderId: payModal.id,
      amount: amt,
      method: payMethod,
      reference: payRef,
      note: payNote,
    });
    if (!res.ok) {
      pushToast({ title: 'Payment error', description: res.error, variant: 'danger' });
      return;
    }
    pushToast({ title: 'Demo payment recorded', description: `${res.refId} — ${formatINR(amt)}`, variant: 'success' });
    setPayModal(null);
  };

  const handleExport = (kind: 'csv' | 'xlsx') => {
    const headers = ['Ref ID', 'Type', 'Customer', 'Items', 'Subtotal', 'Discount', 'Delivery', 'Tax', 'Grand Total', 'Paid', 'Due', 'Status', 'Date'];
    const rows = filtered.map((o) => [
      o.refId, o.kind, o.customerName, o.lineItems.length, o.subtotal, o.discount, o.deliveryFee, o.taxTotal,
      o.grandTotal, o.paidAmount, Math.max(0, o.grandTotal - o.paidAmount), o.status, formatDate(o.issueDate),
    ]);
    if (kind === 'csv') exportToCSV('leo-quotes-sales.csv', headers, rows);
    else exportToExcel('leo-quotes-sales.xlsx', [{ name: 'QuotesAndSales', headers, rows }]);
    pushToast({ title: `Exported ${filtered.length} sales records`, variant: 'success' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Quotes & Sales"
        subtitle="End-to-end commercial workflow: Build Quote → Approve → Reserve Stock → Issue Invoice → Record Payment."
        actions={
          <>
            {can(role, 'sales', 'export') && (
              <>
                <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}><Download className="w-3.5 h-3.5" /> CSV</Button>
                <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}><Download className="w-3.5 h-3.5" /> Excel</Button>
              </>
            )}
            {can(role, 'sales', 'create') && (
              <Button variant="primary" size="sm" onClick={() => openNewBuilder('quote')}>
                <Plus className="w-3.5 h-3.5" /> New Quote
              </Button>
            )}
          </>
        }
      />

      <Card className="p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-ink-muted absolute left-2.5 top-2.5" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search QTE/INV ref, contractor, site..." className="pl-8" />
        </div>
        <Select value={kindFilter} onChange={(e) => setKindFilter(e.target.value as 'all' | 'quote' | 'invoice')} className="w-36">
          <option value="all">All Docs</option>
          <option value="quote">Quotes</option>
          <option value="invoice">Invoices</option>
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="approved">Approved</option>
          <option value="reserved">Reserved</option>
          <option value="invoiced">Invoiced</option>
          <option value="partially_paid">Partially Paid</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled / Reversed</option>
        </Select>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState icon={<ReceiptText className="w-5 h-5" />} title="No quotes or invoices match" description="Create a bulk quote or adjust filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted/70 border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 px-3 font-semibold">Ref / Type</th>
                  <th className="py-2.5 px-3 font-semibold">Customer & Site</th>
                  <th className="py-2.5 px-3 font-semibold">Items</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Total (INR)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Paid</th>
                  <th className="py-2.5 px-3 font-semibold">Stock Flag</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-surface-muted/40">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <button onClick={() => setDetailId(o.id)} className="font-mono font-semibold text-ink hover:text-accent cursor-pointer">
                        {o.refId}
                      </button>
                      <div className="text-[10px] text-ink-muted uppercase">{o.kind} · {formatDate(o.issueDate)}</div>
                    </td>
                    <td className="py-2.5 px-3 min-w-[180px]">
                      <div className="font-medium text-ink">{o.customerName}</div>
                      <div className="text-[10px] text-ink-muted truncate max-w-[200px]">{o.projectSite || o.customerPhone || 'Counter sale'}</div>
                    </td>
                    <td className="py-2.5 px-3 text-ink-secondary whitespace-nowrap">
                      {o.lineItems.length} line{o.lineItems.length === 1 ? '' : 's'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-ink whitespace-nowrap">
                      {formatINR(o.grandTotal)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {o.kind === 'invoice' ? formatINR(o.paidAmount) : '—'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {o.stockIssued ? (
                        <Badge tone="info">Deducted</Badge>
                      ) : o.stockReserved ? (
                        <Badge tone="accent">Reserved</Badge>
                      ) : (
                        <Badge tone="neutral">Open</Badge>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap"><StatusBadge status={o.status} /></td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <Button variant="ghost" size="icon" onClick={() => setDetailId(o.id)} aria-label="View order workflow"><Eye className="w-3.5 h-3.5" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => printQuoteOrInvoice(o, data.settings.business)} aria-label="Print document"><Printer className="w-3.5 h-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Builder Modal */}
      <Modal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        title={`Create ${docKind === 'quote' ? 'Bulk Quotation' : 'Counter Invoice Draft'}`}
        description="Unit conversions and GST totals compute automatically from catalogue rates."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBuilderOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveDoc} disabled={lines.length === 0}>
              Save {docKind === 'quote' ? 'Quotation' : 'Draft Invoice'} ({formatINR(totals.grandTotal)})
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Contractor Account (optional)">
              <Select value={contractorId} onChange={(e) => handleContractorSelect(e.target.value)}>
                <option value="">— Walk-in Customer —</option>
                {data.contractors.filter((c) => c.status !== 'archived').map((c) => (
                  <option key={c.id} value={c.id}>{c.firm}</option>
                ))}
              </Select>
            </Field>
            <Field label="Customer Name" required>
              <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Firm or walk-in name" />
            </Field>
            <Field label="Fulfillment Branch" required>
              <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {data.branches.map((b) => <option key={b.id} value={b.id}>{b.city} — {b.name}</option>)}
              </Select>
            </Field>
            <Field label="Project Site / Delivery Note" className="sm:col-span-2">
              <Input value={projectSite} onChange={(e) => setProjectSite(e.target.value)} placeholder="Site location or PO ref" />
            </Field>
            <Field label="Phone">
              <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
            </Field>
          </div>

          {/* Line Item Picker */}
          <div className="p-3 rounded-lg border border-border bg-surface-muted/40 space-y-2.5">
            <div className="text-xs font-semibold text-ink">Add Line Item</div>
            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-12 sm:col-span-5">
                <label className="text-[11px] text-ink-muted block mb-1">Product / SKU</label>
                <Select value={pickProductId} onChange={(e) => setPickProductId(e.target.value)}>
                  {data.products.filter((p) => p.status !== 'archived').map((p) => {
                    const av = getProductBranchAvailability(data.stocks, p.id, branchId).available;
                    return (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name} (Avail: {av} {p.baseUnit})
                      </option>
                    );
                  })}
                </Select>
              </div>
              <div className="col-span-5 sm:col-span-3">
                <label className="text-[11px] text-ink-muted block mb-1">Unit</label>
                <Select value={pickUnit} onChange={(e) => setPickUnit(e.target.value)}>
                  {selectedProduct && getUnitOptions(selectedProduct).map((u) => (
                    <option key={u.unit} value={u.unit}>{u.label}</option>
                  ))}
                </Select>
              </div>
              <div className="col-span-4 sm:col-span-2">
                <label className="text-[11px] text-ink-muted block mb-1">Qty</label>
                <Input type="number" min="0.01" step="any" value={pickQty} onChange={(e) => setPickQty(e.target.value)} />
              </div>
              <div className="col-span-3 sm:col-span-2">
                <Button variant="primary" className="w-full" onClick={addLineItem}><Plus className="w-3.5 h-3.5" /> Add</Button>
              </div>
            </div>
          </div>

          {/* Lines Table */}
          {lines.length > 0 && (
            <div className="border border-border rounded-lg overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-surface-muted/70 border-b border-border text-[10px] uppercase">
                  <tr>
                    <th className="p-2">Item</th><th className="p-2">Unit</th><th className="p-2 text-right">Qty (Base)</th>
                    <th className="p-2 text-right">Rate</th><th className="p-2 text-right">GST</th><th className="p-2 text-right">Total</th><th className="p-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lines.map((li) => (
                    <tr key={li.id}>
                      <td className="p-2"><span className="font-medium text-ink">{li.productName}</span> <span className="text-[10px] font-mono text-ink-muted">{li.sku}</span></td>
                      <td className="p-2">{li.unit}</td>
                      <td className="p-2 text-right tabular-nums">{li.qty} <span className="text-ink-muted">({li.baseQty})</span></td>
                      <td className="p-2 text-right tabular-nums">{formatINR(li.rate)}</td>
                      <td className="p-2 text-right">{li.taxPercent}%</td>
                      <td className="p-2 text-right tabular-nums font-semibold">{formatINR(li.lineTotal)}</td>
                      <td className="p-2 text-right">
                        <button onClick={() => setLines((prev) => prev.filter((x) => x.id !== li.id))} className="text-red-500 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Order Discount (₹)">
                <Input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
              </Field>
              <Field label="Delivery Fee (₹)">
                <Input type="number" min="0" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} />
              </Field>
              <Field label="Notes" className="col-span-2">
                <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Validity, unloading terms..." />
              </Field>
            </div>
            <div className="p-3.5 rounded-lg bg-surface-muted/60 space-y-1.5 text-xs">
              <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatINR(totals.subtotal, { decimals: 2 })}</span></div>
              <div className="flex justify-between"><span>Discount</span><span className="tabular-nums text-emerald-700">-{formatINR(totals.discount, { decimals: 2 })}</span></div>
              <div className="flex justify-between"><span>Delivery Fee</span><span className="tabular-nums">{formatINR(totals.deliveryFee, { decimals: 2 })}</span></div>
              <div className="flex justify-between"><span>Tax (GST)</span><span className="tabular-nums">{formatINR(totals.taxTotal, { decimals: 2 })}</span></div>
              <div className="flex justify-between pt-2 border-t border-border font-bold text-sm">
                <span>Grand Total</span><span className="tabular-nums">{formatINR(totals.grandTotal, { decimals: 2 })}</span>
              </div>
            </div>
          </div>
        </div>
      </Modal>

      {/* Detail & Workflow Drawer */}
      <Drawer
        open={Boolean(detailOrder)}
        onClose={() => setDetailId(null)}
        title={detailOrder ? `${detailOrder.refId} — ${detailOrder.customerName}` : ''}
        subtitle={detailOrder ? `${detailOrder.kind.toUpperCase()} · ${formatDate(detailOrder.issueDate)}${detailOrder.quoteRefId ? ` · From ${detailOrder.quoteRefId}` : ''}` : ''}
        footer={
          detailOrder ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => printQuoteOrInvoice(detailOrder, data.settings.business)}>
                <Printer className="w-3.5 h-3.5" /> Print / PDF
              </Button>
              {detailOrder.kind === 'invoice' && !['cancelled', 'reversed'].includes(detailOrder.status) && (
                <Button variant="secondary" size="sm" onClick={() => navigate(`/dispatch?invoice=${detailOrder.id}`)}>
                  Schedule Dispatch
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {detailOrder && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-surface-muted/60">
              <div className="flex items-center gap-2">
                <StatusBadge status={detailOrder.status} />
                {detailOrder.stockReserved && <Badge tone="accent">Stock Reserved</Badge>}
                {detailOrder.stockIssued && <Badge tone="info">Stock Issued</Badge>}
              </div>
              <div className="text-right tabular-nums">
                <div className="text-base font-bold text-ink">{formatINR(detailOrder.grandTotal)}</div>
                {detailOrder.kind === 'invoice' && (
                  <div className="text-[11px] text-ink-muted">Due: {formatINR(Math.max(0, detailOrder.grandTotal - detailOrder.paidAmount))}</div>
                )}
              </div>
            </div>

            {/* Workflow Action Buttons */}
            <div className="flex flex-wrap gap-2">
              {detailOrder.kind === 'quote' && ['draft', 'pending_approval'].includes(detailOrder.status) && can(role, 'sales', 'approve') && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const r = approveQuote(detailOrder.id);
                    pushToast({ title: r.ok ? 'Quote approved' : 'Blocked', description: r.error ?? r.refId, variant: r.ok ? 'success' : 'danger' });
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve Quote
                </Button>
              )}
              {!detailOrder.stockIssued && !detailOrder.stockReserved && !['cancelled', 'reversed'].includes(detailOrder.status) && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const r = reserveStockForOrder(detailOrder.id);
                    pushToast({ title: r.ok ? 'Stock reserved' : 'Reservation blocked', description: r.error ?? `Allocated for ${r.refId}`, variant: r.ok ? 'success' : 'danger' });
                  }}
                >
                  <Lock className="w-3.5 h-3.5" /> Reserve Stock
                </Button>
              )}
              {detailOrder.stockReserved && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const r = releaseStockForOrder(detailOrder.id);
                    pushToast({ title: r.ok ? 'Reservation released' : 'Error', description: r.error, variant: r.ok ? 'default' : 'danger' });
                  }}
                >
                  <Unlock className="w-3.5 h-3.5" /> Release Hold
                </Button>
              )}
              {!detailOrder.stockIssued && !['cancelled', 'reversed'].includes(detailOrder.status) && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const r = convertQuoteToInvoice(detailOrder.id);
                    pushToast({ title: r.ok ? 'Invoice issued & stock deducted' : 'Blocked', description: r.error ?? `Created ${r.refId}`, variant: r.ok ? 'success' : 'danger' });
                  }}
                >
                  <FileCheck2 className="w-3.5 h-3.5" /> Issue Invoice
                </Button>
              )}
              {detailOrder.kind === 'invoice' && detailOrder.paidAmount < detailOrder.grandTotal - 0.01 && !['cancelled', 'reversed'].includes(detailOrder.status) && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setPayModal(detailOrder);
                    setPayAmount(String(roundCurrency(detailOrder.grandTotal - detailOrder.paidAmount)));
                    setPayRef('');
                    setPayNote('');
                  }}
                >
                  <IndianRupee className="w-3.5 h-3.5" /> Record Payment
                </Button>
              )}
              {!['cancelled', 'reversed'].includes(detailOrder.status) && can(role, 'sales', 'approve') && (
                <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setCancelTarget(detailOrder)}>
                  <XCircle className="w-3.5 h-3.5" /> {detailOrder.stockIssued ? 'Reverse' : 'Cancel'}
                </Button>
              )}
            </div>

            {/* Line Items Snapshot */}
            <div>
              <h3 className="text-xs font-semibold text-ink mb-2">Line Items (Price Snapshot)</h3>
              <div className="divide-y divide-border border border-border rounded-lg text-xs">
                {detailOrder.lineItems.map((li) => (
                  <div key={li.id} className="p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-ink">{li.productName}</div>
                      <div className="text-[10px] text-ink-muted font-mono">{li.sku} · {li.qty} {li.unit} × {formatINR(li.rate)} (+{li.taxPercent}% GST)</div>
                    </div>
                    <div className="font-semibold tabular-nums text-ink">{formatINR(li.lineTotal)}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Payment Ledger */}
            {detailOrder.kind === 'invoice' && (
              <div>
                <h3 className="text-xs font-semibold text-ink mb-2">Payments Recorded (Demo Local)</h3>
                {detailOrder.payments.length === 0 ? (
                  <p className="text-xs text-ink-muted">No payments recorded yet.</p>
                ) : (
                  <div className="divide-y divide-border border border-border rounded-lg text-xs">
                    {detailOrder.payments.map((p) => (
                      <div key={p.id} className="p-2.5 flex items-center justify-between">
                        <div>
                          <div className="font-mono font-medium text-ink">{p.refId} · {p.method.replace('_', ' ')}</div>
                          <div className="text-[10px] text-ink-muted">{formatDate(p.date)} · {p.reference}</div>
                        </div>
                        <div className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{formatINR(p.amount)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </Drawer>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title={`Record Demo Payment — ${payModal?.refId ?? ''}`}
        description="Local simulation only. No external payment gateway is called."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayModal(null)}>Cancel</Button>
            <Button variant="primary" onClick={handleRecordPayment}>Record Payment</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Amount (₹)" required>
            <Input type="number" min="1" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
          </Field>
          <Field label="Payment Method">
            <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentEntry['method'])}>
              <option value="bank_transfer">Bank Transfer (NEFT/RTGS)</option>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="cheque">Cheque</option>
              <option value="card">Card</option>
            </Select>
          </Field>
          <Field label="Reference / UTR">
            <Input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="Optional demo reference" />
          </Field>
          <Field label="Note">
            <Input value={payNote} onChange={(e) => setPayNote(e.target.value)} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={cancelTarget?.stockIssued ? `Reverse ${cancelTarget.refId}?` : `Cancel ${cancelTarget?.refId ?? ''}?`}
        message={
          cancelTarget?.stockIssued
            ? 'Reversing this posted invoice will restore deducted quantities back into the stock ledger and recompute contractor outstanding balances.'
            : 'Cancelling this quote will release any active stock reservation.'
        }
        confirmLabel={cancelTarget?.stockIssued ? 'Reverse Invoice' : 'Cancel Quote'}
        danger
        onConfirm={() => {
          if (!cancelTarget) return;
          const r = cancelOrReverseOrder(cancelTarget.id, 'User requested cancellation/reversal');
          pushToast({ title: r.ok ? 'Document updated' : 'Error', description: r.error ?? r.refId, variant: r.ok ? 'warning' : 'danger' });
        }}
      />
    </div>
  );
}
