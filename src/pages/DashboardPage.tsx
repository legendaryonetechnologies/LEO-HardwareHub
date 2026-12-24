import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  FileText,
  Truck,
  Package,
  ArrowUpRight,
  Plus,
  ShoppingCart,
  RotateCcw,
  Clock,
  IndianRupee,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import { useHardwareStore } from '@/store/useHardwareStore';
import { computeDashboardMetrics } from '@/lib/calculations';
import { Card, Button, Badge, StatusBadge, PageHeader, EmptyState } from '@/components/ui/primitives';
import { formatDate, formatDateTime, formatINR, cn } from '@/lib/utils';
import { ROLE_LABELS, can } from '@/lib/permissions';

export function DashboardPage() {
  const data = useHardwareStore((s) => s.data);
  const navigate = useNavigate();
  const [daysFilter, setDaysFilter] = useState<number | 'all'>(90);

  const branchId = data.settings.activeBranchId;
  const role = data.settings.activeRole;

  const metrics = useMemo(
    () => computeDashboardMetrics(data, branchId, daysFilter),
    [data, branchId, daysFilter]
  );

  const branchName =
    branchId === 'all'
      ? 'All Branches (Chennai, Coimbatore, Madurai)'
      : data.branches.find((b) => b.id === branchId)?.name ?? 'Selected Branch';

  const kpis = [
    {
      title: 'Stock Risk',
      value: `${metrics.stockRiskCount}`,
      sub: `${metrics.outOfStockCount} out · ${metrics.lowStockCount} low · ${metrics.damagedUnits} damaged`,
      icon: AlertTriangle,
      tone: metrics.outOfStockCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400',
      bg: metrics.outOfStockCount > 0 ? 'bg-red-50 dark:bg-red-950/40' : 'bg-amber-50 dark:bg-amber-950/40',
      to: '/stock?status=risk',
    },
    {
      title: 'Contractor Credit',
      value: formatINR(metrics.contractorExposure, { compact: true }),
      sub: `${metrics.creditWarningCount} near/at limit · Limit ${formatINR(metrics.contractorCreditLimitTotal, { compact: true })}`,
      icon: Building2,
      tone: metrics.creditWarningCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-sky-600 dark:text-sky-400',
      bg: 'bg-amber-50/70 dark:bg-amber-950/30',
      to: '/contractors',
    },
    {
      title: 'Open Quotes',
      value: `${metrics.openQuotesCount}`,
      sub: `Pipeline ${formatINR(metrics.openQuotesValue, { compact: true })}`,
      icon: FileText,
      tone: 'text-accent',
      bg: 'bg-accent-soft',
      to: '/sales?kind=quote',
    },
    {
      title: 'Invoiced Revenue',
      value: formatINR(metrics.invoicedRevenue, { compact: true }),
      sub: `Collected ${formatINR(metrics.collectedAmount, { compact: true })} · Due ${formatINR(metrics.outstandingReceivables, { compact: true })}`,
      icon: IndianRupee,
      tone: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-50 dark:bg-emerald-950/40',
      to: '/sales?kind=invoice',
    },
    {
      title: 'Pending Deliveries',
      value: `${metrics.pendingDeliveriesCount}`,
      sub: `${metrics.pendingReturnsCount} returns pending · ${metrics.pendingPOsCount} open POs`,
      icon: Truck,
      tone: 'text-indigo-600 dark:text-indigo-400',
      bg: 'bg-indigo-50 dark:bg-indigo-950/40',
      to: '/dispatch',
    },
  ];

  const upcomingDispatches = data.dispatchReturns
    .filter(
      (d) =>
        (branchId === 'all' || d.branchId === branchId) &&
        d.status !== 'archived' &&
        ['scheduled', 'loaded', 'in_transit', 'return_pending'].includes(d.status)
    )
    .slice(0, 5);

  const pendingQuotes = data.quotesOrders
    .filter(
      (q) =>
        !q.archived &&
        (branchId === 'all' || q.branchId === branchId) &&
        q.kind === 'quote' &&
        ['draft', 'pending_approval', 'approved', 'reserved'].includes(q.status)
    )
    .slice(0, 5);

  const recentActivities = data.activities.slice(0, 7);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operations Command Center"
        subtitle={`${branchName} · Active Demo Role: ${ROLE_LABELS[role]}`}
        actions={
          <>
            <select
              value={String(daysFilter)}
              onChange={(e) => setDaysFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              aria-label="Dashboard date range"
              className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-ink cursor-pointer"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="all">All time</option>
            </select>
            {can(role, 'sales', 'create') && (
              <Button variant="primary" size="sm" onClick={() => navigate('/sales?new=quote')}>
                <Plus className="w-3.5 h-3.5" /> New Quote
              </Button>
            )}
            {can(role, 'purchasing', 'create') && (
              <Button variant="secondary" size="sm" onClick={() => navigate('/purchasing?new=po')}>
                <ShoppingCart className="w-3.5 h-3.5" /> New PO
              </Button>
            )}
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.title}
              onClick={() => navigate(kpi.to)}
              className="group text-left bg-surface border border-border rounded-xl p-4 hover:border-accent/60 hover:shadow-sm transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className={cn('p-2 rounded-lg', kpi.bg)}>
                  <Icon className={cn('w-4 h-4', kpi.tone)} />
                </div>
                <ArrowUpRight className="w-4 h-4 text-ink-muted group-hover:text-accent transition-colors" />
              </div>
              <div className="mt-3">
                <div className="text-[11px] font-medium text-ink-muted">{kpi.title}</div>
                <div className="font-display text-2xl font-bold text-ink tracking-tight tabular-nums mt-0.5">
                  {kpi.value}
                </div>
                <div className="text-[11px] text-ink-secondary mt-1 line-clamp-1">{kpi.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Quotes vs Invoiced Revenue</h2>
              <p className="text-[11px] text-ink-muted">Computed from dated store transactions (INR)</p>
            </div>
            <Badge tone="neutral">Inventory Cost: {formatINR(metrics.totalInventoryValue, { compact: true })}</Badge>
          </div>
          {metrics.salesTrend.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-5 h-5" />}
              title="No transactions in selected period"
              description="Adjust the date range or branch filter, or create a quote/invoice."
            />
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.salesTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="invGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#d9581a" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#d9581a" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="qteGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#475569" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#475569" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                    width={56}
                  />
                  <Tooltip
                    formatter={(val: number) => formatINR(val)}
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Area type="monotone" dataKey="invoices" name="Invoiced" stroke="#d9581a" fill="url(#invGrad)" strokeWidth={2} />
                  <Area type="monotone" dataKey="quotes" name="Quotes" stroke="#475569" fill="url(#qteGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-4">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-ink">Sales by Unit</h2>
            <p className="text-[11px] text-ink-muted">Revenue grouped by sold unit (pcs, bag, bundle, box...)</p>
          </div>
          {metrics.salesByUnit.length === 0 ? (
            <EmptyState
              icon={<Package className="w-5 h-5" />}
              title="No unit sales data"
              description="Posted invoices will appear broken down by selling unit."
            />
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.salesByUnit} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                  <YAxis type="category" dataKey="unit" width={54} tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                  <Tooltip
                    formatter={(val: number) => formatINR(val)}
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="revenue" name="Revenue" fill="#d9581a" radius={[0, 5, 5, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Bottom Operational Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pending Quotes Workflow */}
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink">Active Quotes Pipeline</h2>
            <button onClick={() => navigate('/sales?kind=quote')} className="text-xs font-medium text-accent hover:underline cursor-pointer">
              View all
            </button>
          </div>
          {pendingQuotes.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">No open quotes right now.</p>
          ) : (
            <div className="divide-y divide-border">
              {pendingQuotes.map((q) => (
                <button
                  key={q.id}
                  onClick={() => navigate(`/sales?q=${encodeURIComponent(q.refId)}`)}
                  className="w-full py-2.5 text-left hover:bg-surface-muted/40 rounded px-1 -mx-1 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-ink">{q.refId}</span>
                    <StatusBadge status={q.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <span className="text-xs text-ink-secondary truncate">{q.customerName}</span>
                    <span className="text-xs font-semibold tabular-nums text-ink shrink-0">{formatINR(q.grandTotal)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Upcoming Deliveries & Returns */}
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink">Upcoming Dispatches & Returns</h2>
            <button onClick={() => navigate('/dispatch')} className="text-xs font-medium text-accent hover:underline cursor-pointer">
              Board
            </button>
          </div>
          {upcomingDispatches.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">All scheduled deliveries are completed.</p>
          ) : (
            <div className="divide-y divide-border">
              {upcomingDispatches.map((d) => (
                <button
                  key={d.id}
                  onClick={() => navigate(`/dispatch?q=${encodeURIComponent(d.refId)}`)}
                  className="w-full py-2.5 text-left hover:bg-surface-muted/40 rounded px-1 -mx-1 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-mono font-semibold text-ink">
                      {d.kind === 'return' ? <RotateCcw className="w-3 h-3 text-amber-500" /> : <Truck className="w-3 h-3 text-accent" />}
                      {d.refId}
                    </span>
                    <StatusBadge status={d.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <span className="text-xs text-ink-secondary truncate">{d.site}</span>
                    <span className="text-[11px] text-ink-muted shrink-0">{formatDate(d.scheduledDate, data.settings.policies.dateFormat)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Ledger Activity */}
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink">Recent Activity</h2>
            <Clock className="w-3.5 h-3.5 text-ink-muted" />
          </div>
          <div className="space-y-3">
            {recentActivities.map((act) => (
              <div key={act.id} className="flex items-start gap-2.5">
                <span
                  className={cn(
                    'w-2 h-2 rounded-full mt-1.5 shrink-0',
                    act.tone === 'success'
                      ? 'bg-emerald-500'
                      : act.tone === 'warning'
                      ? 'bg-amber-500'
                      : act.tone === 'danger'
                      ? 'bg-red-500'
                      : 'bg-slate-400'
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-ink leading-snug">{act.summary}</p>
                  <p className="text-[10px] text-ink-muted mt-0.5">
                    {act.actor} · {formatDateTime(act.timestamp)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
