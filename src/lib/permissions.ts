import type { ModuleKey, PermissionAction, UserRole } from '@/types/models';

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner / Admin',
  counter_sales: 'Counter Salesperson',
  account_manager: 'Contractor Account Mgr',
  storekeeper: 'Storekeeper',
  purchaser: 'Purchaser',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  owner: 'Full demo access across all modules, approvals, settings and data reset.',
  counter_sales: 'Fast counter lookup, walk-in quotes, invoices and dispatch viewing.',
  account_manager: 'Manages contractor accounts, bulk quotes, credit limits and receivables.',
  storekeeper: 'Handles stock counts, transfers, reservations, goods receipt and dispatch.',
  purchaser: 'Creates and receives purchase orders, manages supplier records.',
};

type Matrix = Record<UserRole, Record<ModuleKey, PermissionAction[]>>;

const ALL: PermissionAction[] = ['view', 'create', 'edit', 'approve', 'archive', 'export'];

export const PERMISSIONS_MATRIX: Matrix = {
  owner: {
    dashboard: ALL,
    products: ALL,
    stock: ALL,
    contractors: ALL,
    sales: ALL,
    purchasing: ALL,
    dispatch: ALL,
    reports: ALL,
    settings: ALL,
  },
  counter_sales: {
    dashboard: ['view'],
    products: ['view', 'export'],
    stock: ['view'],
    contractors: ['view'],
    sales: ['view', 'create', 'edit', 'export'],
    purchasing: ['view'],
    dispatch: ['view', 'create'],
    reports: ['view'],
    settings: ['view'],
  },
  account_manager: {
    dashboard: ['view', 'export'],
    products: ['view'],
    stock: ['view'],
    contractors: ['view', 'create', 'edit', 'approve', 'export'],
    sales: ['view', 'create', 'edit', 'approve', 'export'],
    purchasing: ['view'],
    dispatch: ['view'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
  storekeeper: {
    dashboard: ['view'],
    products: ['view', 'edit'],
    stock: ['view', 'create', 'edit', 'approve', 'export'],
    contractors: ['view'],
    sales: ['view'],
    purchasing: ['view', 'edit', 'approve'],
    dispatch: ['view', 'create', 'edit', 'approve', 'export'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
  purchaser: {
    dashboard: ['view'],
    products: ['view', 'create', 'edit', 'export'],
    stock: ['view', 'export'],
    contractors: ['view'],
    sales: ['view'],
    purchasing: ['view', 'create', 'edit', 'approve', 'export'],
    dispatch: ['view'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
};

export function can(role: UserRole, module: ModuleKey, action: PermissionAction): boolean {
  return PERMISSIONS_MATRIX[role]?.[module]?.includes(action) ?? false;
}
