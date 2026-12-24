import { useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  Eye,
  Edit2,
  Archive,
  RotateCcw,
  Building2,
  AlertTriangle,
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
} from '@/components/ui/primitives';
import { getCreditUtilization } from '@/lib/calculations';
import { contractorSchema } from '@/lib/validation';
import { can } from '@/lib/permissions';
import { exportToCSV, exportToExcel } from '@/lib/exports';
import { formatDate, formatINR, cn } from '@/lib/utils';
import type { ContractorAccount } from '@/types/models';

export function ContractorsPage() {
  const data = useHardwareStore((s) => s.data);
  const saveContractor = useHardwareStore((s) => s.saveContractor);
  const archiveContractor = useHardwareStore((s) => s.archiveContractor);
  const pushToast = useHardwareStore((s) => s.pushToast);

  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ContractorAccount | null>(null);
  const [detail, setDetail] = useState<ContractorAccount | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Form fields
  const [firm, setFirm] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [projectReference, setProjectReference] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [branchId, setBranchId] = useState(data.branches[0]?.id ?? '');
  const [creditLimit, setCreditLimit] = useState('250000');
  const [paymentTerms, setPaymentTerms] = useState('Net 30 days from invoice date');
  const [notes, setNotes] = useState('');

  const role = data.settings.activeRole;
  const activeBranch = data.settings.activeBranchId;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.contractors.filter((c) => {
      if (statusFilter === 'all' && c.status === 'archived') return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (activeBranch !== 'all' && c.branchId !== activeBranch) return false;
      if (q && !(
        c.firm.toLowerCase().includes(q) ||
        c.refId.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.projectReference.toLowerCase().includes(q)
      )) return false;
      return true;
    });
  }, [data.contractors, statusFilter, activeBranch, search]);

  const openCreate = () => {
    setEditing(null);
    setFirm('');
    setContactPerson('');
    setPhone('+91 ');
    setEmail('');
    setGstin('');
    setProjectReference('');
    setSiteAddress('');
    setBranchId(activeBranch !== 'all' ? activeBranch : data.branches[0]?.id ?? '');
    setCreditLimit('250000');
    setPaymentTerms('Net 30 days from invoice date');
    setNotes('');
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (c: ContractorAccount) => {
    setEditing(c);
    setFirm(c.firm);
    setContactPerson(c.contactPerson);
    setPhone(c.phone);
    setEmail(c.email);
    setGstin(c.gstin ?? '');
    setProjectReference(c.projectReference);
    setSiteAddress(c.siteAddress);
    setBranchId(c.branchId);
    setCreditLimit(String(c.creditLimit));
    setPaymentTerms(c.paymentTerms);
    setNotes(c.notes ?? '');
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = () => {
    const parsed = contractorSchema.safeParse({
      firm, contactPerson, phone, email, gstin: gstin || undefined,
      projectReference, siteAddress, branchId, creditLimit, paymentTerms, notes,
    });
    if (!parsed.success) {
      const m: Record<string, string> = {};
      parsed.error.issues.forEach((i) => { m[String(i.path[0])] = i.message; });
      setErrors(m);
      return;
    }
    const res = saveContractor({ id: editing?.id, ...parsed.data });
    if (!res.ok) {
      pushToast({ title: 'Could not save', description: res.error, variant: 'danger' });
      return;
    }
    pushToast({ title: editing ? 'Contractor updated' : 'Contractor created', description: res.refId, variant: 'success' });
    setFormOpen(false);
  };

  const handleExport = (kind: 'csv' | 'xlsx') => {
    const headers = ['Ref ID', 'Firm', 'Contact', 'Phone', 'Email', 'Project Ref', 'Credit Limit', 'Outstanding', 'Utilization %', 'Payment Terms', 'Status'];
    const rows = filtered.map((c) => {
      const u = getCreditUtilization(c);
      return [c.refId, c.firm, c.contactPerson, c.phone, c.email, c.projectReference, c.creditLimit, c.outstanding, `${u.percent}%`, c.paymentTerms, c.status];
    });
    if (kind === 'csv') exportToCSV('leo-contractors.csv', headers, rows);
    else exportToExcel('leo-contractors.xlsx', [{ name: 'Contractors', headers, rows }]);
    pushToast({ title: `Exported ${filtered.length} contractors`, variant: 'success' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Contractor Accounts"
        subtitle="Customer ledger, site-specific orders, payment terms, and automated credit-limit warnings."
        actions={
          <>
            {can(role, 'contractors', 'export') && (
              <>
                <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}><Download className="w-3.5 h-3.5" /> CSV</Button>
                <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}><Download className="w-3.5 h-3.5" /> Excel</Button>
              </>
            )}
            {can(role, 'contractors', 'create') && (
              <Button variant="primary" size="sm" onClick={openCreate}><Plus className="w-3.5 h-3.5" /> New Contractor</Button>
            )}
          </>
        }
      />

      <Card className="p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-ink-muted absolute left-2.5 top-2.5" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search firm, contact, project site, CTR..." className="pl-8" />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
          <option value="all">All Active</option>
          <option value="active">Healthy Credit</option>
          <option value="warning">Credit Warning (≥80%)</option>
          <option value="credit_hold">Credit Hold (≥100%)</option>
          <option value="archived">Archived</option>
        </Select>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState icon={<Building2 className="w-5 h-5" />} title="No contractors found" description="Try adjusting filters or add a new contractor account." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted/70 border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 px-3 font-semibold">Ref / Firm</th>
                  <th className="py-2.5 px-3 font-semibold">Contact</th>
                  <th className="py-2.5 px-3 font-semibold">Project Reference</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Credit Limit</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Outstanding</th>
                  <th className="py-2.5 px-3 font-semibold">Utilization</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filtered.map((c) => {
                  const u = getCreditUtilization(c);
                  return (
                    <tr key={c.id} className="hover:bg-surface-muted/40">
                      <td className="py-2.5 px-3 min-w-[200px]">
                        <button onClick={() => setDetail(c)} className="font-semibold text-ink hover:text-accent text-left cursor-pointer">
                          {c.firm}
                        </button>
                        <div className="text-[10px] text-ink-muted font-mono">{c.refId} · {data.branches.find((b) => b.id === c.branchId)?.city}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="text-ink font-medium">{c.contactPerson}</div>
                        <div className="text-[10px] text-ink-muted">{c.phone}</div>
                      </td>
                      <td className="py-2.5 px-3 min-w-[160px]">
                        <div className="text-ink-secondary">{c.projectReference}</div>
                        <div className="text-[10px] text-ink-muted truncate max-w-[180px]">{c.paymentTerms}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-ink-secondary whitespace-nowrap">{formatINR(c.creditLimit)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-bold text-ink whitespace-nowrap">{formatINR(c.outstanding)}</td>
                      <td className="py-2.5 px-3 min-w-[120px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
                            <div
                              className={cn('h-full rounded-full', u.level === 'exceeded' ? 'bg-red-500' : u.level === 'warning' ? 'bg-amber-500' : 'bg-emerald-500')}
                              style={{ width: `${Math.min(100, u.percent)}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-ink-secondary w-9 text-right">{u.percent}%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap"><StatusBadge status={c.status} /></td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <Button variant="ghost" size="icon" onClick={() => setDetail(c)} aria-label="View contractor"><Eye className="w-3.5 h-3.5" /></Button>
                          {can(role, 'contractors', 'edit') && (
                            <Button variant="ghost" size="icon" onClick={() => openEdit(c)} aria-label="Edit contractor"><Edit2 className="w-3.5 h-3.5" /></Button>
                          )}
                          {can(role, 'contractors', 'archive') && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                const restore = c.status === 'archived';
                                const r = archiveContractor(c.id, restore);
                                if (!r.ok) pushToast({ title: 'Archive blocked', description: r.error, variant: 'danger' });
                                else pushToast({ title: restore ? 'Restored' : 'Archived', description: c.firm, variant: 'default' });
                              }}
                              aria-label="Archive or restore contractor"
                            >
                              {c.status === 'archived' ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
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

      {/* Form Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Contractor — ${editing.refId}` : 'New Contractor Account'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>{editing ? 'Save Changes' : 'Create Account'}</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Firm Name" required error={errors.firm} className="sm:col-span-2">
            <Input value={firm} onChange={(e) => setFirm(e.target.value)} />
          </Field>
          <Field label="Contact Person" required error={errors.contactPerson}><Input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} /></Field>
          <Field label="Phone" required error={errors.phone}><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Field label="Email" required error={errors.email}><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="GSTIN (15 chars, optional)" error={errors.gstin}><Input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} /></Field>
          <Field label="Project Reference" required error={errors.projectReference}><Input value={projectReference} onChange={(e) => setProjectReference(e.target.value)} placeholder="e.g., PRJ-OMR-Tower B" /></Field>
          <Field label="Primary Branch" required>
            <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              {data.branches.map((b) => <option key={b.id} value={b.id}>{b.city} — {b.name}</option>)}
            </Select>
          </Field>
          <Field label="Site Address" required error={errors.siteAddress} className="sm:col-span-2">
            <Input value={siteAddress} onChange={(e) => setSiteAddress(e.target.value)} />
          </Field>
          <Field label="Credit Limit (₹)" required error={errors.creditLimit}><Input type="number" min="0" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} /></Field>
          <Field label="Payment Terms" required error={errors.paymentTerms}><Input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} /></Field>
          <Field label="Notes" className="sm:col-span-2"><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        </div>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.firm ?? ''}
        subtitle={detail ? `${detail.refId} · ${detail.projectReference}` : ''}
        footer={
          detail && can(role, 'sales', 'create') ? (
            <Button variant="primary" size="sm" onClick={() => navigate(`/sales?new=quote&contractor=${detail.id}`)}>
              Create Bulk Quote
            </Button>
          ) : undefined
        }
      >
        {detail && (() => {
          const u = getCreditUtilization(detail);
          const orders = data.quotesOrders.filter((q) => q.contractorId === detail.id && !q.archived);
          return (
            <>
              {u.level !== 'safe' && (
                <div className={cn('p-3 rounded-lg border flex items-start gap-2.5 text-xs', u.level === 'exceeded' ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800/60 dark:text-red-300' : 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800/60 dark:text-amber-300')}>
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">{u.level === 'exceeded' ? 'Credit Limit Exceeded — Hold Active' : 'Approaching Credit Limit'}</div>
                    <p className="mt-0.5">Utilization is {u.percent}% of {formatINR(detail.creditLimit)}. Headroom: {formatINR(u.headroom)}.</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-surface-muted/60">
                  <div className="text-ink-muted">Outstanding Ledger</div>
                  <div className="text-lg font-bold text-ink tabular-nums">{formatINR(detail.outstanding)}</div>
                </div>
                <div className="p-3 rounded-lg bg-surface-muted/60">
                  <div className="text-ink-muted">Credit Limit</div>
                  <div className="text-lg font-bold text-ink tabular-nums">{formatINR(detail.creditLimit)}</div>
                </div>
              </div>

              <div className="text-xs grid grid-cols-2 gap-y-1.5 border border-border rounded-lg p-3">
                <span className="text-ink-muted">Contact</span><span className="font-medium text-ink">{detail.contactPerson}</span>
                <span className="text-ink-muted">Phone</span><span className="text-ink">{detail.phone}</span>
                <span className="text-ink-muted">Email</span><span className="text-ink truncate">{detail.email}</span>
                <span className="text-ink-muted">GSTIN</span><span className="font-mono text-ink">{detail.gstin || '—'}</span>
                <span className="text-ink-muted">Site</span><span className="text-ink">{detail.siteAddress}</span>
                <span className="text-ink-muted">Terms</span><span className="text-ink">{detail.paymentTerms}</span>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-ink">Quotes & Invoice History ({orders.length})</h3>
                {orders.length === 0 ? (
                  <p className="text-xs text-ink-muted">No quotes or invoices linked yet.</p>
                ) : (
                  <div className="divide-y divide-border border border-border rounded-lg overflow-hidden text-xs">
                    {orders.map((o) => (
                      <button
                        key={o.id}
                        onClick={() => navigate(`/sales?q=${encodeURIComponent(o.refId)}`)}
                        className="w-full p-2.5 flex items-center justify-between hover:bg-surface-muted/50 text-left cursor-pointer"
                      >
                        <div>
                          <div className="font-mono font-semibold text-ink flex items-center gap-1.5">
                            {o.refId} <Badge tone="neutral">{o.kind}</Badge>
                          </div>
                          <div className="text-[10px] text-ink-muted">{formatDate(o.issueDate)} · {o.lineItems.length} items</div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-semibold text-ink">{formatINR(o.grandTotal)}</div>
                          <StatusBadge status={o.status} />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </Drawer>
    </div>
  );
}
