import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { useHardwareStore } from '@/store/useHardwareStore';
import { computeDashboardMetrics, getAvailableQty, getCreditUtilization } from '@/lib/calculations';
import { Card, Button, PageHeader, StatusBadge } from '@/components/ui/primitives';
import { exportToCSV, exportToExcel, printDocumentHTML } from '@/lib/exports';
import { formatINR, formatNumber } from '@/lib/utils';

type ReportTab = 'stock_risk' | 'contractor_credit' | 'sales_unit' | 'quotes' | 'deliveries';

export function ReportsPage() {
  const data = useHardwareStore((s) => s.data);
  const [tab, setTab] = useState<ReportTab>('stock_risk');
  const [daysFilter, setDaysFilter] = useState<number | 'all'>(90);

  const branchId = data.settings.activeBranchId;
  const metrics = useMemo(() => computeDashboardMetrics(data, branchId, daysFilter), [data, branchId, daysFilter]);
  const productMap = useMemo(() => new Map(data.products.map((p) => [p.id, p])), [data.products]);
  const branchMap = useMemo(() => new Map(data.branches.map((b) => [b.id, b])), [data.branches]);

  const stockRiskRows = useMemo(
    () =>
      data.stocks
        .filter((s) => s.status !== 'archived' && (branchId === 'all' || s.branchId === branchId) && ['low', 'out_of_stock'].includes(s.status))
        .map((s) => {
          const p = productMap.get(s.productId);
          return {
            ref: s.refId, sku: p?.sku ?? '', name: p?.name ?? '', branch: branchMap.get(s.branchId)?.city ?? '',
            avail: getAvailableQty(s), reorder: p?.reorderPoint ?? 0, damaged: s.damaged, status: s.status,
          };
        }),
    [data.stocks, branchId, productMap, branchMap]
  );

  const contractorRows = useMemo(
    () =>
      data.contractors
        .filter((c) => c.status !== 'archived' && (branchId === 'all' || c.branchId === branchId))
        .map((c) => ({ ...c, util: getCreditUtilization(c) })),
    [data.contractors, branchId]
  );

  const handleExport = (kind: 'csv' | 'xlsx') => {
    if (tab === 'stock_risk') {
      const headers = ['Ref', 'SKU', 'Item', 'Branch', 'Available', 'Reorder Pt', 'Damaged', 'Status'];
      const rows = stockRiskRows.map((r) => [r.ref, r.sku, r.name, r.branch, r.avail, r.reorder, r.damaged, r.status]);
      kind === 'csv' ? exportToCSV('report-stock-risk.csv', headers, rows) : exportToExcel('report-stock-risk.xlsx', [{ name: 'StockRisk', headers, rows }]);
    } else if (tab === 'contractor_credit') {
      const headers = ['Ref', 'Firm', 'Credit Limit', 'Outstanding', 'Utilization %', 'Headroom', 'Status'];
      const rows = contractorRows.map((c) => [c.refId, c.firm, c.creditLimit, c.outstanding, `${c.util.percent}%`, c.util.headroom, c.status]);
      kind === 'csv' ? exportToCSV('report-contractor-credit.csv', headers, rows) : exportToExcel('report-contractor-credit.xlsx', [{ name: 'Credit', headers, rows }]);
    } else if (tab === 'sales_unit') {
      const headers = ['Unit', 'Qty Sold', 'Revenue (INR)'];
      const rows = metrics.salesByUnit.map((u) => [u.unit, u.qty, u.revenue]);
      kind === 'csv' ? exportToCSV('report-sales-by-unit.csv', headers, rows) : exportToExcel('report-sales-by-unit.xlsx', [{ name: 'SalesByUnit', headers, rows }]);
    } else {
      const headers = ['Metric', 'Value'];
      const rows = [
        ['Stock Risk Count', metrics.stockRiskCount],
        ['Contractor Exposure', metrics.contractorExposure],
        ['Open Quotes Count', metrics.openQuotesCount],
        ['Open Quotes Value', metrics.openQuotesValue],
        ['Invoiced Revenue', metrics.invoicedRevenue],
        ['Pending Deliveries', metrics.pendingDeliveriesCount],
      ];
      kind === 'csv' ? exportToCSV('report-summary.csv', headers, rows) : exportToExcel('report-summary.xlsx', [{ name: 'Summary', headers, rows }]);
    }
  };

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'stock_risk', label: `Stock Risk (${stockRiskRows.length})` },
    { id: 'contractor_credit', label: `Contractor Credit (${contractorRows.length})` },
    { id: 'sales_unit', label: 'Sales by Unit' },
    { id: 'quotes', label: 'Quotes & Conversion' },
    { id: 'deliveries', label: 'Pending Deliveries' },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reports Center"
        subtitle="Filtered analytics computed directly from live browser storage. Exports use the exact active scope."
        actions={
          <>
            <select
              value={String(daysFilter)}
              onChange={(e) => setDaysFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-ink"
            >
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="all">All time</option>
            </select>
            <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}><Download className="w-3.5 h-3.5" /> CSV</Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}><Download className="w-3.5 h-3.5" /> Excel</Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                printDocumentHTML(
                  `Report — ${tabs.find((t) => t.id === tab)?.label}`,
                  `<p><strong>Stock Risk Items:</strong> ${metrics.stockRiskCount} | <strong>Contractor Exposure:</strong> ${formatINR(metrics.contractorExposure)} | <strong>Invoiced Revenue:</strong> ${formatINR(metrics.invoicedRevenue)} | <strong>Pending Deliveries:</strong> ${metrics.pendingDeliveriesCount}</p>`,
                  data.settings.business
                )
              }
            >
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              tab === t.id ? 'bg-accent text-white border-accent' : 'bg-surface border-border text-ink-secondary hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'stock_risk' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4">
            <h2 className="text-sm font-semibold text-ink mb-3">Stock Health by Category</h2>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.stockRiskByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={55} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="healthy" name="Healthy" stackId="a" fill="#10b981" />
                  <Bar dataKey="low" name="Low" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="out" name="Out" stackId="a" fill="#ef4444" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="overflow-hidden">
            <div className="p-3.5 border-b border-border text-sm font-semibold text-ink">SKUs Requiring Replenishment</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-surface-muted/70 text-[10px] uppercase text-ink-muted">
                <tr><th className="p-2.5">SKU</th><th className="p-2.5">Branch</th><th className="p-2.5 text-right">Avail / Reorder</th><th className="p-2.5">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {stockRiskRows.map((r) => (
                  <tr key={r.ref}>
                    <td className="p-2.5 font-medium text-ink">{r.sku} — {r.name}</td>
                    <td className="p-2.5">{r.branch}</td>
                    <td className="p-2.5 text-right tabular-nums">{r.avail} / {r.reorder}</td>
                    <td className="p-2.5"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'contractor_credit' && (
        <Card className="overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-surface-muted/70 text-[11px] uppercase text-ink-muted border-b border-border">
              <tr><th className="p-3">Firm</th><th className="p-3 text-right">Credit Limit</th><th className="p-3 text-right">Outstanding</th><th className="p-3 text-right">Headroom</th><th className="p-3 text-right">Util %</th><th className="p-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {contractorRows.map((c) => (
                <tr key={c.id}>
                  <td className="p-3 font-medium text-ink">{c.firm}</td>
                  <td className="p-3 text-right tabular-nums">{formatINR(c.creditLimit)}</td>
                  <td className="p-3 text-right tabular-nums font-bold">{formatINR(c.outstanding)}</td>
                  <td className="p-3 text-right tabular-nums">{formatINR(c.util.headroom)}</td>
                  <td className="p-3 text-right font-mono">{c.util.percent}%</td>
                  <td className="p-3"><StatusBadge status={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'sales_unit' && (
        <Card className="p-4 space-y-4">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.salesByUnit}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                <XAxis dataKey="unit" />
                <YAxis tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(val: number) => formatINR(val)} />
                <Bar dataKey="revenue" name="Revenue (INR)" fill="#d9581a" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="w-full text-xs text-left border-t border-border">
            <thead className="bg-surface-muted/70 text-[11px] uppercase text-ink-muted">
              <tr><th className="p-2.5">Selling Unit</th><th className="p-2.5 text-right">Qty Sold</th><th className="p-2.5 text-right">Revenue</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {metrics.salesByUnit.map((u) => (
                <tr key={u.unit}><td className="p-2.5 font-medium">{u.unit}</td><td className="p-2.5 text-right tabular-nums">{formatNumber(u.qty)}</td><td className="p-2.5 text-right tabular-nums font-bold">{formatINR(u.revenue)}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {(tab === 'quotes' || tab === 'deliveries') && (
        <Card className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-surface-muted/60">
            <div className="text-ink-muted">Open Quotes</div>
            <div className="font-display text-2xl font-bold text-ink mt-1">{metrics.openQuotesCount}</div>
            <div className="text-ink-secondary mt-1">Pipeline: {formatINR(metrics.openQuotesValue)}</div>
          </div>
          <div className="p-4 rounded-lg bg-surface-muted/60">
            <div className="text-ink-muted">Invoiced Revenue</div>
            <div className="font-display text-2xl font-bold text-ink mt-1">{formatINR(metrics.invoicedRevenue)}</div>
            <div className="text-ink-secondary mt-1">Collected: {formatINR(metrics.collectedAmount)}</div>
          </div>
          <div className="p-4 rounded-lg bg-surface-muted/60">
            <div className="text-ink-muted">Pending Deliveries</div>
            <div className="font-display text-2xl font-bold text-ink mt-1">{metrics.pendingDeliveriesCount}</div>
            <div className="text-ink-secondary mt-1">Pending Returns: {metrics.pendingReturnsCount}</div>
          </div>
        </Card>
      )}
    </div>
  );
}
