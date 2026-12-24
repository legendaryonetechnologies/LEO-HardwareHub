import React, { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Warehouse,
  Building2,
  ReceiptText,
  ShoppingCart,
  Truck,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ShieldCheck,
  MapPin,
  ChevronRight as CrumbSep,
} from 'lucide-react';
import { useHardwareStore } from '@/store/useHardwareStore';
import { BrandLogo } from '@/components/BrandLogo';
import { Button, Badge, Modal, ToastContainer } from '@/components/ui/primitives';
import { ROLE_LABELS, can } from '@/lib/permissions';
import { cn, formatINR } from '@/lib/utils';
import type { ModuleKey, UserRole } from '@/types/models';

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ key: ModuleKey; label: string; path: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    label: 'Overview',
    items: [
      { key: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Catalogue & Inventory',
    items: [
      { key: 'products', label: 'Product & Units', path: '/products', icon: Package },
      { key: 'stock', label: 'Stock & Warehouses', path: '/stock', icon: Warehouse },
    ],
  },
  {
    label: 'Commercial',
    items: [
      { key: 'contractors', label: 'Contractor Accounts', path: '/contractors', icon: Building2 },
      { key: 'sales', label: 'Quotes & Sales', path: '/sales', icon: ReceiptText },
      { key: 'purchasing', label: 'Purchasing', path: '/purchasing', icon: ShoppingCart },
      { key: 'dispatch', label: 'Dispatch & Returns', path: '/dispatch', icon: Truck },
    ],
  },
  {
    label: 'Intelligence & Admin',
    items: [
      { key: 'reports', label: 'Reports Center', path: '/reports', icon: BarChart3 },
      { key: 'settings', label: 'Settings', path: '/settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/products': 'Product & Units',
  '/stock': 'Stock & Warehouses',
  '/contractors': 'Contractor Accounts',
  '/sales': 'Quotes & Sales',
  '/purchasing': 'Purchasing',
  '/dispatch': 'Dispatch & Returns',
  '/reports': 'Reports Center',
  '/settings': 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const data = useHardwareStore((s) => s.data);
  const toggleTheme = useHardwareStore((s) => s.toggleTheme);
  const toggleSidebar = useHardwareStore((s) => s.toggleSidebar);
  const setRole = useHardwareStore((s) => s.setRole);
  const setActiveBranch = useHardwareStore((s) => s.setActiveBranch);
  const markAllNotificationsRead = useHardwareStore((s) => s.markAllNotificationsRead);
  const markNotificationRead = useHardwareStore((s) => s.markNotificationRead);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const collapsed = data.settings.sidebarCollapsed;
  const activeRole = data.settings.activeRole;
  const activeBranchId = data.settings.activeBranchId;

  const unreadCount = data.notifications.filter((n) => !n.read).length;
  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'LEO HardwareHub';

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const prods = data.products
      .filter((p) => p.status !== 'archived' && (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q)))
      .slice(0, 6);
    const ctrs = data.contractors
      .filter((c) => c.status !== 'archived' && (!q || c.firm.toLowerCase().includes(q) || c.refId.toLowerCase().includes(q) || c.projectReference.toLowerCase().includes(q)))
      .slice(0, 4);
    const orders = data.quotesOrders
      .filter((o) => !o.archived && (!q || o.refId.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q)))
      .slice(0, 4);
    const pos = data.purchaseOrders
      .filter((p) => !q || p.refId.toLowerCase().includes(q) || p.supplierName.toLowerCase().includes(q))
      .slice(0, 3);
    return { prods, ctrs, orders, pos };
  }, [searchQuery, data]);

  const SidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-sidebar text-slate-200 select-none">
      {/* Brand header */}
      <div className={cn('flex items-center gap-2.5 px-4 h-16 border-b border-white/10 shrink-0', collapsed && !isMobile && 'justify-center px-2')}>
        <BrandLogo compact={collapsed && !isMobile} inverted />
        {(!collapsed || isMobile) && (
          <div className="min-w-0 leading-tight">
            <div className="font-display font-bold text-sm text-white truncate">
              {data.settings.business.productName}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {data.settings.business.tagline}
            </div>
          </div>
        )}
        {isMobile && (
          <button
            onClick={() => setMobileOpen(false)}
            className="ml-auto text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Nav Groups */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => can(activeRole, item.key, 'view'));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              {(!collapsed || isMobile) && (
                <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === '/'}
                      onClick={() => isMobile && setMobileOpen(false)}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors',
                          collapsed && !isMobile && 'justify-center px-2',
                          isActive
                            ? 'bg-sidebar-active text-white shadow-sm'
                            : 'text-slate-300 hover:bg-sidebar-hover hover:text-white'
                        )
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-white/10 p-3 shrink-0 space-y-2">
        {(!collapsed || isMobile) && (
          <div className="px-1.5 flex items-center justify-between text-[10px] text-slate-400">
            <span>Powered by Legendary One</span>
            <span className="font-mono text-slate-500">DEMO</span>
          </div>
        )}
        {!isMobile && (
          <button
            onClick={toggleSidebar}
            className="w-full flex items-center justify-center gap-2 h-8 rounded-md bg-white/5 hover:bg-white/10 text-slate-300 text-xs transition-colors cursor-pointer"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <><ChevronLeft className="w-4 h-4" /><span>Collapse</span></>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block sticky top-0 h-screen shrink-0 transition-[width] duration-200 border-r border-border/50 no-print',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        {SidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <div className="relative z-10 w-64 max-w-[80vw] h-full shadow-2xl">
            {SidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top App Header */}
        <header className="sticky top-0 z-30 h-16 bg-surface/95 backdrop-blur border-b border-border flex items-center gap-3 px-4 sm:px-6 no-print">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-1.5 rounded-md hover:bg-surface-muted text-ink cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="hidden sm:inline text-xs font-medium text-ink-muted">LEO HardwareHub</span>
            <CrumbSep className="hidden sm:inline w-3.5 h-3.5 text-ink-muted" />
            <span className="text-sm font-semibold text-ink truncate">{pageTitle}</span>
          </div>

          {/* Search trigger */}
          <button
            onClick={() => setSearchOpen(true)}
            className="ml-auto sm:ml-4 flex items-center gap-2 h-9 px-3 rounded-lg border border-border bg-surface-muted/60 hover:bg-surface-muted text-ink-muted text-xs w-auto sm:w-64 md:w-72 transition-colors cursor-pointer"
            aria-label="Global counter lookup and search"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline truncate">Lookup SKU, item, contractor, INV...</span>
          </button>

          <div className="flex items-center gap-2 sm:ml-auto">
            {/* Branch Switcher */}
            <div className="hidden md:flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-ink-muted" />
              <select
                value={activeBranchId}
                onChange={(e) => setActiveBranch(e.target.value)}
                aria-label="Active branch filter"
                className="h-8 rounded-md border border-border bg-surface px-2 text-xs text-ink font-medium cursor-pointer focus:border-accent focus:outline-none"
              >
                <option value="all">All Branches (3)</option>
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.city} — {b.name}</option>
                ))}
              </select>
            </div>

            {/* Theme Toggle */}
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle light or dark theme"
              title="Toggle theme"
            >
              {data.settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>

            {/* Notifications */}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-accent text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </Button>
              {notifOpen && (
                <div className="fixed sm:absolute right-4 sm:right-0 top-14 sm:top-10 w-80 max-w-[calc(100vw-2rem)] bg-surface border border-border rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-border bg-surface-muted/40">
                    <span className="text-xs font-semibold text-ink">Notifications ({unreadCount})</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-medium text-accent hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-border">
                    {data.notifications.length === 0 ? (
                      <div className="p-4 text-xs text-ink-muted text-center">No notifications.</div>
                    ) : (
                      data.notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            navigate(n.targetPath);
                          }}
                          className={cn(
                            'w-full text-left px-3.5 py-2.5 hover:bg-surface-muted/60 transition-colors cursor-pointer',
                            !n.read && 'bg-accent-soft/40'
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <span className={cn('w-2 h-2 rounded-full shrink-0', n.severity === 'danger' ? 'bg-red-500' : n.severity === 'warning' ? 'bg-amber-500' : 'bg-sky-500')} />
                            <span className="text-xs font-semibold text-ink truncate">{n.title}</span>
                          </div>
                          <p className="text-[11px] text-ink-secondary mt-1 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile & Role Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-lg border border-border hover:bg-surface-muted transition-colors cursor-pointer"
                aria-label="User profile and demo role switcher"
              >
                <div className="w-6 h-6 rounded-full bg-graphite text-white flex items-center justify-center text-[11px] font-bold">
                  {ROLE_LABELS[activeRole].slice(0, 1)}
                </div>
                <span className="hidden sm:inline text-xs font-medium text-ink max-w-[120px] truncate">
                  {ROLE_LABELS[activeRole]}
                </span>
              </button>
              {profileOpen && (
                <div className="fixed sm:absolute right-4 sm:right-0 top-14 sm:top-10 w-64 bg-surface border border-border rounded-xl shadow-xl z-40 p-2 space-y-1">
                  <div className="px-2.5 py-2 border-b border-border">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <ShieldCheck className="w-3.5 h-3.5 text-accent" />
                      <span>Demo Role Switcher</span>
                    </div>
                    <p className="text-[10px] text-ink-muted mt-0.5">
                      Simulated frontend permissions only — not production security.
                    </p>
                  </div>
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                    <button
                      key={r}
                      onClick={() => {
                        setRole(r);
                        setProfileOpen(false);
                      }}
                      className={cn(
                        'w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer',
                        activeRole === r ? 'bg-accent-soft text-accent font-semibold' : 'text-ink-secondary hover:bg-surface-muted'
                      )}
                    >
                      <span>{ROLE_LABELS[r]}</span>
                      {activeRole === r && <Badge tone="accent">Active</Badge>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Search / Fast Counter Lookup Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Fast Counter Lookup & Search"
        description="Quickly jump to SKUs, products, contractors, quotes, invoices, or purchase orders."
        size="lg"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type SKU, cement, TMT, Kaveri, INV-4001, PO-6002..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-border-strong bg-surface text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div className="space-y-3 max-h-[55vh] overflow-y-auto">
            {searchResults.prods.length > 0 && (
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5">Products & Units</div>
                <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
                  {searchResults.prods.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(`/products?q=${encodeURIComponent(p.sku)}`);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 bg-surface hover:bg-surface-muted text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-ink truncate">{p.name}</div>
                        <div className="text-[11px] text-ink-muted font-mono">{p.sku} · {p.sizeSpec} · {p.brand}</div>
                      </div>
                      <div className="text-right shrink-0 ml-3">
                        <div className="text-xs font-semibold text-ink tabular-nums">{formatINR(p.rate)}/{p.baseUnit}</div>
                        <div className="text-[10px] text-ink-muted">GST {p.taxPercent}%</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {searchResults.ctrs.length > 0 && (
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5">Contractor Accounts</div>
                <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
                  {searchResults.ctrs.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(`/contractors?q=${encodeURIComponent(c.refId)}`);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 bg-surface hover:bg-surface-muted text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-ink truncate">{c.firm}</div>
                        <div className="text-[11px] text-ink-muted">{c.refId} · {c.projectReference}</div>
                      </div>
                      <div className="text-xs font-semibold tabular-nums text-ink">{formatINR(c.outstanding)}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {searchResults.orders.length > 0 && (
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5">Quotes & Invoices</div>
                <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
                  {searchResults.orders.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(`/sales?q=${encodeURIComponent(o.refId)}`);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 bg-surface hover:bg-surface-muted text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-ink font-mono">{o.refId} — {o.customerName}</div>
                        <div className="text-[11px] text-ink-muted uppercase">{o.kind} · {o.status.replace(/_/g, ' ')}</div>
                      </div>
                      <div className="text-xs font-semibold tabular-nums text-ink">{formatINR(o.grandTotal)}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </Modal>

      <ToastContainer />
    </div>
  );
}
