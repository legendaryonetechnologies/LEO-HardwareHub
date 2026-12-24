import { useState } from 'react';
import { Download, Upload, RotateCcw, ShieldCheck, Save } from 'lucide-react';
import { useHardwareStore } from '@/store/useHardwareStore';
import {
  Card,
  Button,
  Input,
  Select,
  Field,
  PageHeader,
  ConfirmDialog,
  Badge,
} from '@/components/ui/primitives';
import { exportBackupJSON } from '@/lib/exports';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/lib/permissions';
import type { UserRole } from '@/types/models';

export function SettingsPage() {
  const data = useHardwareStore((s) => s.data);
  const updateSettings = useHardwareStore((s) => s.updateSettings);
  const setRole = useHardwareStore((s) => s.setRole);
  const restoreBackupJSON = useHardwareStore((s) => s.restoreBackupJSON);
  const resetDemoData = useHardwareStore((s) => s.resetDemoData);
  const pushToast = useHardwareStore((s) => s.pushToast);

  const [biz, setBiz] = useState(data.settings.business);
  const [policies, setPolicies] = useState(data.settings.policies);
  const [resetConfirm, setResetConfirm] = useState(false);

  const handleSave = () => {
    updateSettings({ business: biz, policies });
    pushToast({ title: 'Settings saved', description: 'Business profile & policies updated for printouts and workflows.', variant: 'success' });
  };

  const handleRestoreFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = restoreBackupJSON(String(reader.result ?? ''));
      pushToast({
        title: res.ok ? 'Backup restored' : 'Restore failed',
        description: res.error ?? 'Demo data reloaded from JSON backup.',
        variant: res.ok ? 'success' : 'danger',
      });
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Demo Controls"
        subtitle="Business profile (updates printable invoices/quotes), stock policies, role simulation, backup/restore and demo reset."
        actions={
          <Button variant="primary" size="sm" onClick={handleSave}>
            <Save className="w-3.5 h-3.5" /> Save Settings
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Business Profile */}
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-ink">Business Profile & Print Header</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Company Name"><Input value={biz.companyName} onChange={(e) => setBiz({ ...biz, companyName: e.target.value })} /></Field>
            <Field label="Product Name"><Input value={biz.productName} onChange={(e) => setBiz({ ...biz, productName: e.target.value })} /></Field>
            <Field label="GSTIN (Demo)"><Input value={biz.gstin} onChange={(e) => setBiz({ ...biz, gstin: e.target.value })} /></Field>
            <Field label="Phone"><Input value={biz.phone} onChange={(e) => setBiz({ ...biz, phone: e.target.value })} /></Field>
            <Field label="Address" className="sm:col-span-2"><Input value={biz.address} onChange={(e) => setBiz({ ...biz, address: e.target.value })} /></Field>
            <Field label="Invoice Footer" className="sm:col-span-2"><Input value={biz.invoiceFooter} onChange={(e) => setBiz({ ...biz, invoiceFooter: e.target.value })} /></Field>
          </div>
        </Card>

        {/* Stock & Credit Policies */}
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-ink">Stock, Tax & Format Policies</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Default GST (%)"><Input type="number" min="0" max="50" value={policies.defaultTaxPercent} onChange={(e) => setPolicies({ ...policies, defaultTaxPercent: Number(e.target.value) })} /></Field>
            <Field label="Credit Warning Threshold (%)"><Input type="number" min="10" max="100" value={policies.autoWarnCreditPercent} onChange={(e) => setPolicies({ ...policies, autoWarnCreditPercent: Number(e.target.value) })} /></Field>
            <Field label="Quote Validity (Days)"><Input type="number" min="1" value={policies.quoteValidityDays} onChange={(e) => setPolicies({ ...policies, quoteValidityDays: Number(e.target.value) })} /></Field>
            <Field label="Date Display Format">
              <Select value={policies.dateFormat} onChange={(e) => setPolicies({ ...policies, dateFormat: e.target.value as typeof policies.dateFormat })}>
                <option value="dd MMM yyyy">24 Dec 2026</option>
                <option value="dd/MM/yyyy">24/12/2026</option>
                <option value="yyyy-MM-dd">2026-12-24</option>
              </Select>
            </Field>
            <label className="sm:col-span-2 flex items-center gap-2 text-xs text-ink-secondary cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={policies.allowNegativeStock}
                onChange={(e) => setPolicies({ ...policies, allowNegativeStock: e.target.checked })}
              />
              Allow negative stock deductions (not recommended — off by default)
            </label>
          </div>
        </Card>

        {/* Roles Simulation */}
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-accent" /> Demo Role Permissions</h2>
            <Badge tone="warning">Frontend Only</Badge>
          </div>
          <p className="text-[11px] text-ink-muted">
            Simulated role-based visibility and action controls for demonstration only. Not production-grade security.
          </p>
          <div className="space-y-2">
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                  data.settings.activeRole === r ? 'border-accent bg-accent-soft/50' : 'border-border hover:bg-surface-muted/40'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold text-ink">
                  <span>{ROLE_LABELS[r]}</span>
                  {data.settings.activeRole === r && <Badge tone="accent">Active</Badge>}
                </div>
                <p className="text-[11px] text-ink-muted mt-0.5">{ROLE_DESCRIPTIONS[r]}</p>
              </button>
            ))}
          </div>
        </Card>

        {/* Backup / Restore / Reset */}
        <Card className="p-4 space-y-4">
          <h2 className="text-sm font-semibold text-ink">Local Data Backup, Restore & Reset</h2>
          <p className="text-xs text-ink-secondary">
            All records live locally in your browser via LocalStorage (`schemaVersion {data.schemaVersion}`). No backend or external database is used.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => exportBackupJSON(data)}>
              <Download className="w-3.5 h-3.5" /> Download JSON Backup
            </Button>
            <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border-strong bg-surface hover:bg-surface-muted text-xs font-medium cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Restore JSON
              <input type="file" accept="application/json" className="hidden" onChange={(e) => handleRestoreFile(e.target.files?.[0])} />
            </label>
            <Button variant="danger" size="sm" onClick={() => setResetConfirm(true)}>
              <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
            </Button>
          </div>
          <div className="pt-2 border-t border-border text-[11px] text-ink-muted space-y-1">
            <div><strong>Branches:</strong> {data.branches.map((b) => b.city).join(', ')}</div>
            <div><strong>Operating Hours:</strong> Mon–Fri {data.settings.hours.weekdays} · Sat {data.settings.hours.saturday}</div>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={resetConfirm}
        onClose={() => setResetConfirm(false)}
        title="Reset all demo data?"
        message="This replaces your current browser changes with the original realistic LEO HardwareHub seed dataset."
        confirmLabel="Reset Demo Data"
        danger
        onConfirm={() => {
          resetDemoData();
          pushToast({ title: 'Demo data restored', description: 'Fresh seed dataset loaded.', variant: 'success' });
        }}
      />
    </div>
  );
}
