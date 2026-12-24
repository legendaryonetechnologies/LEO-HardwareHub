import { create } from 'zustand';
import { createSeedData, SCHEMA_VERSION } from '@/data/seed';
import type {
  ActivityLog,
  AppSettings,
  ContractorAccount,
  DispatchReturn,
  HardwareHubData,
  LineItemSnapshot,
  ModuleKey,
  MovementType,
  PaymentEntry,
  POLineItem,
  Product,
  PurchaseOrder,
  QuoteOrder,
  StockMovement,
  Supplier,
  ToastMessage,
  UserRole,
  WarehouseStock,
} from '@/types/models';
import {
  computeContractorOutstanding,
  computeOrderTotals,
  computeStockStatus,
  getAvailableQty,
} from '@/lib/calculations';
import { generateId, nextRefId, roundCurrency } from '@/lib/utils';

const STORAGE_KEY = 'leo_hardwarehub_state_v1';

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
  refId?: string;
}

function loadInitialData(): HardwareHubData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedData();
    const parsed = JSON.parse(raw) as HardwareHubData;
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !Array.isArray(parsed.products)) {
      return createSeedData();
    }
    return parsed;
  } catch {
    return createSeedData();
  }
}

function persistData(data: HardwareHubData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage full or unavailable
  }
}

function getActorName(data: HardwareHubData): string {
  const user = data.users.find((u) => u.role === data.settings.activeRole && u.active);
  return user?.name ?? 'Demo Admin';
}

function appendActivity(
  data: HardwareHubData,
  module: ModuleKey,
  action: string,
  summary: string,
  entityRef?: string,
  tone: ActivityLog['tone'] = 'neutral'
): ActivityLog[] {
  const entry: ActivityLog = {
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    actor: getActorName(data),
    role: data.settings.activeRole,
    module,
    action,
    entityRef,
    summary,
    tone,
  };
  return [entry, ...data.activities].slice(0, 150);
}

function syncContractorBalances(
  contractors: ContractorAccount[],
  quotesOrders: QuoteOrder[],
  warnPct: number
): ContractorAccount[] {
  return contractors.map((c) => {
    if (c.status === 'archived') return c;
    const outstanding = computeContractorOutstanding(c.id, quotesOrders);
    const pct = c.creditLimit > 0 ? (outstanding / c.creditLimit) * 100 : outstanding > 0 ? 100 : 0;
    const status: ContractorAccount['status'] =
      pct >= 100 ? 'credit_hold' : pct >= warnPct ? 'warning' : 'active';
    return { ...c, outstanding, status };
  });
}

function refreshStockStatus(
  stock: WarehouseStock,
  product: Product | undefined,
  overstockMultiplier: number
): WarehouseStock {
  if (stock.status === 'archived' || !product) return stock;
  const avail = getAvailableQty(stock);
  return {
    ...stock,
    status: computeStockStatus(avail, product.reorderPoint, overstockMultiplier),
  };
}

interface StoreState {
  data: HardwareHubData;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Settings & Navigation Context
  setRole: (role: UserRole) => void;
  setActiveBranch: (branchId: string) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;

  // Products
  saveProduct: (input: Omit<Product, 'id' | 'refId' | 'createdAt' | 'updatedAt'> & { id?: string }) => ActionResult;
  archiveProduct: (id: string, restore?: boolean) => ActionResult;
  duplicateProduct: (id: string) => ActionResult;
  importProductsCSV: (items: Array<Omit<Product, 'id' | 'refId' | 'createdAt' | 'updatedAt'>>) => { imported: number; skipped: number };

  // Stock & Ledger
  adjustStock: (params: {
    productId: string;
    branchId: string;
    bin: string;
    lot: string;
    movementType: Extract<MovementType, 'adjustment_in' | 'adjustment_out' | 'damage_writeoff' | 'opening'>;
    quantity: number;
    reason: string;
  }) => ActionResult;
  transferStock: (params: {
    productId: string;
    fromBranchId: string;
    toBranchId: string;
    toBin: string;
    quantity: number;
    reason: string;
  }) => ActionResult;
  archiveStockRecord: (id: string, restore?: boolean) => ActionResult;

  // Contractors
  saveContractor: (
    input: Omit<ContractorAccount, 'id' | 'refId' | 'outstanding' | 'createdAt' | 'updatedAt' | 'status'> & { id?: string }
  ) => ActionResult;
  archiveContractor: (id: string, restore?: boolean) => ActionResult;

  // Quotes & Sales Workflow
  saveQuoteOrOrder: (params: {
    id?: string;
    kind: 'quote' | 'invoice';
    branchId: string;
    contractorId?: string;
    customerName: string;
    customerPhone?: string;
    projectSite?: string;
    lineItems: LineItemSnapshot[];
    discount: number;
    deliveryFee: number;
    notes?: string;
  }) => ActionResult;
  approveQuote: (id: string) => ActionResult;
  submitQuoteForApproval: (id: string) => ActionResult;
  reserveStockForOrder: (id: string) => ActionResult;
  releaseStockForOrder: (id: string) => ActionResult;
  convertQuoteToInvoice: (id: string) => ActionResult;
  recordOrderPayment: (params: {
    orderId: string;
    amount: number;
    method: PaymentEntry['method'];
    reference?: string;
    note?: string;
    isRefund?: boolean;
  }) => ActionResult;
  cancelOrReverseOrder: (id: string, reason: string) => ActionResult;
  archiveOrder: (id: string, restore?: boolean) => ActionResult;

  // Purchasing
  saveSupplier: (input: Omit<Supplier, 'id' | 'refId'> & { id?: string }) => ActionResult;
  savePurchaseOrder: (params: {
    id?: string;
    branchId: string;
    supplierId: string;
    expectedDate: string;
    paymentDueDate: string;
    lineItems: POLineItem[];
    notes?: string;
    status?: PurchaseOrder['status'];
  }) => ActionResult;
  receivePOItems: (params: {
    poId: string;
    receipts: Array<{ lineId: string; receiveQty: number; bin?: string; lot?: string }>;
  }) => ActionResult;
  recordPOPayment: (poId: string, amount: number) => ActionResult;
  cancelPO: (poId: string) => ActionResult;

  // Dispatch & Returns
  createDispatch: (params: {
    invoiceId: string;
    vehicle: string;
    driver: string;
    site: string;
    scheduledDate: string;
    proofNote?: string;
  }) => ActionResult;
  updateDispatchStatus: (id: string, status: DispatchReturn['status'], proofNote?: string) => ActionResult;
  createReturnRecord: (params: {
    invoiceId: string;
    vehicle: string;
    driver: string;
    site: string;
    scheduledDate: string;
    proofNote: string;
    condition: 'good' | 'damaged' | 'partial';
    items: Array<{ productId: string; returnedQty: number; condition: 'good' | 'damaged' | 'partial' }>;
  }) => ActionResult;
  reconcileReturn: (id: string, outcome: 'return_accepted' | 'return_damaged', proofNote?: string) => ActionResult;

  // Data Management
  restoreBackupJSON: (raw: string) => ActionResult;
  resetDemoData: () => void;
}

const initialData = loadInitialData();
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('dark', initialData.settings.theme === 'dark');
}

export const useHardwareStore = create<StoreState>((set, get) => {
  const commit = (updater: (data: HardwareHubData) => HardwareHubData) => {
    set((state) => {
      const next = updater(state.data);
      persistData(next);
      return { data: next };
    });
  };

  return {
    data: initialData,
    toasts: [],

    pushToast: (toast) => {
      const id = generateId('toast');
      set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
      setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 4200);
    },

    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    setRole: (role) => {
      commit((d) => ({
        ...d,
        settings: { ...d.settings, activeRole: role },
        activities: appendActivity(d, 'settings', 'role_switched', `Switched demo role to ${role.replace('_', ' ')}.`),
      }));
    },

    setActiveBranch: (branchId) => {
      commit((d) => ({
        ...d,
        settings: { ...d.settings, activeBranchId: branchId },
      }));
    },

    toggleTheme: () => {
      const nextTheme = get().data.settings.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', nextTheme === 'dark');
      commit((d) => ({
        ...d,
        settings: { ...d.settings, theme: nextTheme },
      }));
    },

    toggleSidebar: () => {
      commit((d) => ({
        ...d,
        settings: { ...d.settings, sidebarCollapsed: !d.settings.sidebarCollapsed },
      }));
    },

    updateSettings: (patch) => {
      commit((d) => {
        const nextSettings: AppSettings = { ...d.settings, ...patch };
        if (patch.theme) {
          document.documentElement.classList.toggle('dark', patch.theme === 'dark');
        }
        return {
          ...d,
          settings: nextSettings,
          activities: appendActivity(d, 'settings', 'settings_updated', 'Updated workspace configuration settings.'),
        };
      });
    },

    markAllNotificationsRead: () => {
      commit((d) => ({
        ...d,
        notifications: d.notifications.map((n) => ({ ...n, read: true })),
      }));
    },

    markNotificationRead: (id) => {
      commit((d) => ({
        ...d,
        notifications: d.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },

    // ============ PRODUCTS ============
    saveProduct: (input) => {
      const { data } = get();
      const duplicateSku = data.products.find(
        (p) => p.sku.toLowerCase() === input.sku.trim().toLowerCase() && p.id !== input.id
      );
      if (duplicateSku) {
        return { ok: false, error: `SKU "${input.sku}" already exists on ${duplicateSku.refId}.` };
      }

      const now = new Date().toISOString();
      if (input.id) {
        const existing = data.products.find((p) => p.id === input.id);
        if (!existing) return { ok: false, error: 'Product not found.' };
        commit((d) => {
          const products = d.products.map((p) =>
            p.id === input.id ? { ...p, ...input, sku: input.sku.trim().toUpperCase(), updatedAt: now } : p
          );
          const updatedProd = products.find((p) => p.id === input.id)!;
          const stocks = d.stocks.map((s) =>
            s.productId === input.id
              ? refreshStockStatus(s, updatedProd, d.settings.policies.overstockMultiplier)
              : s
          );
          return {
            ...d,
            products,
            stocks,
            activities: appendActivity(d, 'products', 'product_updated', `Updated product ${existing.refId} (${input.name}).`, existing.refId),
          };
        });
        return { ok: true, id: input.id, refId: existing.refId };
      }

      const id = generateId('prd');
      const refId = nextRefId(data.settings.refFormats.product, data.products.map((p) => p.refId), 1001);
      const newProduct: Product = {
        ...input,
        id,
        refId,
        sku: input.sku.trim().toUpperCase(),
        createdAt: now,
        updatedAt: now,
      };
      commit((d) => ({
        ...d,
        products: [newProduct, ...d.products],
        activities: appendActivity(d, 'products', 'product_created', `Created product ${refId} (${newProduct.name}).`, refId, 'success'),
      }));
      return { ok: true, id, refId };
    },

    archiveProduct: (id, restore = false) => {
      const target = get().data.products.find((p) => p.id === id);
      if (!target) return { ok: false, error: 'Product not found.' };
      commit((d) => ({
        ...d,
        products: d.products.map((p) =>
          p.id === id ? { ...p, status: restore ? 'active' : 'archived', updatedAt: new Date().toISOString() } : p
        ),
        activities: appendActivity(
          d,
          'products',
          restore ? 'product_restored' : 'product_archived',
          `${restore ? 'Restored' : 'Archived'} product ${target.refId} (${target.name}).`,
          target.refId
        ),
      }));
      return { ok: true, id, refId: target.refId };
    },

    duplicateProduct: (id) => {
      const target = get().data.products.find((p) => p.id === id);
      if (!target) return { ok: false, error: 'Product not found.' };
      const now = new Date().toISOString();
      const newId = generateId('prd');
      const refId = nextRefId(get().data.settings.refFormats.product, get().data.products.map((p) => p.refId), 1001);
      const copy: Product = {
        ...target,
        id: newId,
        refId,
        sku: `${target.sku}-COPY`,
        name: `${target.name} (Copy)`,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };
      commit((d) => ({
        ...d,
        products: [copy, ...d.products],
        activities: appendActivity(d, 'products', 'product_duplicated', `Duplicated ${target.refId} as ${refId}.`, refId),
      }));
      return { ok: true, id: newId, refId };
    },

    importProductsCSV: (items) => {
      const existingSkus = new Set(get().data.products.map((p) => p.sku.toLowerCase()));
      const existingRefs = get().data.products.map((p) => p.refId);
      const toAdd: Product[] = [];
      let skipped = 0;
      const now = new Date().toISOString();

      for (const item of items) {
        const sku = item.sku.trim().toUpperCase();
        if (!sku || existingSkus.has(sku)) {
          skipped++;
          continue;
        }
        const refId = nextRefId(get().data.settings.refFormats.product, existingRefs, 1001);
        existingRefs.push(refId);
        existingSkus.add(sku.toLowerCase());
        toAdd.push({
          ...item,
          id: generateId('prd'),
          refId,
          sku,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (toAdd.length > 0) {
        commit((d) => ({
          ...d,
          products: [...toAdd, ...d.products],
          activities: appendActivity(d, 'products', 'csv_import', `Imported ${toAdd.length} products via CSV (${skipped} duplicates skipped).`, undefined, 'success'),
        }));
      }
      return { imported: toAdd.length, skipped };
    },

    // ============ STOCK & LEDGER ============
    adjustStock: ({ productId, branchId, bin, lot, movementType, quantity, reason }) => {
      const { data } = get();
      const product = data.products.find((p) => p.id === productId);
      if (!product) return { ok: false, error: 'Product not found.' };
      if (quantity <= 0) return { ok: false, error: 'Quantity must be greater than zero.' };

      const now = new Date().toISOString();
      const existingStock = data.stocks.find(
        (s) => s.productId === productId && s.branchId === branchId && s.bin.toLowerCase() === bin.trim().toLowerCase() && s.status !== 'archived'
      );

      let onHandDelta = 0;
      let damagedDelta = 0;
      if (movementType === 'adjustment_in' || movementType === 'opening') {
        onHandDelta = quantity;
      } else if (movementType === 'adjustment_out') {
        onHandDelta = -quantity;
        const currentAvail = existingStock ? getAvailableQty(existingStock) : 0;
        if (!data.settings.policies.allowNegativeStock && quantity > currentAvail) {
          return {
            ok: false,
            error: `Cannot reduce by ${quantity} ${product.baseUnit}. Available stock is ${currentAvail} ${product.baseUnit}.`,
          };
        }
      } else if (movementType === 'damage_writeoff') {
        const currentAvail = existingStock ? getAvailableQty(existingStock) : 0;
        if (quantity > currentAvail) {
          return {
            ok: false,
            error: `Cannot quarantine ${quantity} ${product.baseUnit}. Available stock is ${currentAvail} ${product.baseUnit}.`,
          };
        }
        damagedDelta = quantity;
      }

      const movRef = nextRefId('MOV', data.movements.map((m) => m.refId), 9001);
      const stockRef = existingStock?.refId ?? nextRefId(data.settings.refFormats.stock, data.stocks.map((s) => s.refId), 2001);
      const stockId = existingStock?.id ?? generateId('stk');

      commit((d) => {
        const updatedStock: WarehouseStock = existingStock
          ? refreshStockStatus(
              {
                ...existingStock,
                onHand: roundCurrency(existingStock.onHand + onHandDelta),
                damaged: roundCurrency(existingStock.damaged + damagedDelta),
                lot: lot.trim() || existingStock.lot,
                lastMovementType: movementType,
                lastMovementReason: reason,
                updatedAt: now,
              },
              product,
              d.settings.policies.overstockMultiplier
            )
          : refreshStockStatus(
              {
                id: stockId,
                refId: stockRef,
                productId,
                branchId,
                bin: bin.trim(),
                lot: lot.trim(),
                onHand: Math.max(0, roundCurrency(onHandDelta)),
                reserved: 0,
                damaged: Math.max(0, roundCurrency(damagedDelta)),
                soldTotal: 0,
                status: 'healthy',
                lastMovementType: movementType,
                lastMovementReason: reason,
                updatedAt: now,
              },
              product,
              d.settings.policies.overstockMultiplier
            );

        const stocks = existingStock
          ? d.stocks.map((s) => (s.id === existingStock.id ? updatedStock : s))
          : [updatedStock, ...d.stocks];

        const mov: StockMovement = {
          id: generateId('mov'),
          refId: movRef,
          productId,
          branchId,
          stockId,
          bin: bin.trim(),
          lot: lot.trim(),
          type: movementType,
          quantity: onHandDelta,
          reservedDelta: 0,
          damagedDelta,
          soldDelta: 0,
          unit: product.baseUnit,
          reason,
          performedBy: getActorName(d),
          createdAt: now,
        };

        return {
          ...d,
          stocks,
          movements: [mov, ...d.movements],
          activities: appendActivity(
            d,
            'stock',
            movementType,
            `${movementType.replace('_', ' ')}: ${quantity} ${product.baseUnit} of ${product.sku} at ${bin}.`,
            movRef,
            movementType === 'damage_writeoff' ? 'warning' : 'success'
          ),
        };
      });

      return { ok: true, id: stockId, refId: movRef };
    },

    transferStock: ({ productId, fromBranchId, toBranchId, toBin, quantity, reason }) => {
      const { data } = get();
      if (fromBranchId === toBranchId) return { ok: false, error: 'Source and destination branches must differ.' };
      const product = data.products.find((p) => p.id === productId);
      if (!product) return { ok: false, error: 'Product not found.' };

      const source = data.stocks.find(
        (s) => s.productId === productId && s.branchId === fromBranchId && s.status !== 'archived'
      );
      if (!source) return { ok: false, error: 'No stock record found in source branch.' };
      const avail = getAvailableQty(source);
      if (quantity > avail) {
        return {
          ok: false,
          error: `Insufficient available stock (${avail} ${product.baseUnit}) to transfer ${quantity} ${product.baseUnit}.`,
        };
      }

      const now = new Date().toISOString();
      const dest = data.stocks.find(
        (s) => s.productId === productId && s.branchId === toBranchId && s.status !== 'archived'
      );
      const destId = dest?.id ?? generateId('stk');
      const destRef = dest?.refId ?? nextRefId(data.settings.refFormats.stock, data.stocks.map((s) => s.refId), 2001);
      const movOutRef = nextRefId('MOV', data.movements.map((m) => m.refId), 9001);
      const movInRef = nextRefId('MOV', [...data.movements.map((m) => m.refId), movOutRef], 9001);

      commit((d) => {
        const updatedSource = refreshStockStatus(
          {
            ...source,
            onHand: roundCurrency(source.onHand - quantity),
            lastMovementType: 'transfer_out',
            lastMovementReason: reason,
            updatedAt: now,
          },
          product,
          d.settings.policies.overstockMultiplier
        );

        const updatedDest: WarehouseStock = dest
          ? refreshStockStatus(
              {
                ...dest,
                onHand: roundCurrency(dest.onHand + quantity),
                lastMovementType: 'transfer_in',
                lastMovementReason: reason,
                updatedAt: now,
              },
              product,
              d.settings.policies.overstockMultiplier
            )
          : refreshStockStatus(
              {
                id: destId,
                refId: destRef,
                productId,
                branchId: toBranchId,
                bin: toBin.trim(),
                lot: source.lot,
                onHand: quantity,
                reserved: 0,
                damaged: 0,
                soldTotal: 0,
                status: 'healthy',
                lastMovementType: 'transfer_in',
                lastMovementReason: reason,
                updatedAt: now,
              },
              product,
              d.settings.policies.overstockMultiplier
            );

        const stocks = dest
          ? d.stocks.map((s) => (s.id === source.id ? updatedSource : s.id === dest.id ? updatedDest : s))
          : [updatedDest, ...d.stocks.map((s) => (s.id === source.id ? updatedSource : s))];

        const actor = getActorName(d);
        const movOut: StockMovement = {
          id: generateId('mov'), refId: movOutRef, productId, branchId: fromBranchId, stockId: source.id,
          bin: source.bin, lot: source.lot, type: 'transfer_out', quantity: -quantity, reservedDelta: 0, damagedDelta: 0, soldDelta: 0,
          unit: product.baseUnit, reason, performedBy: actor, createdAt: now,
        };
        const movIn: StockMovement = {
          id: generateId('mov'), refId: movInRef, productId, branchId: toBranchId, stockId: destId,
          bin: updatedDest.bin, lot: updatedDest.lot, type: 'transfer_in', quantity, reservedDelta: 0, damagedDelta: 0, soldDelta: 0,
          unit: product.baseUnit, reason, performedBy: actor, createdAt: now,
        };

        return {
          ...d,
          stocks,
          movements: [movIn, movOut, ...d.movements],
          activities: appendActivity(d, 'stock', 'transfer', `Transferred ${quantity} ${product.baseUnit} of ${product.sku} between branches.`, movOutRef, 'success'),
        };
      });

      return { ok: true, id: destId, refId: movOutRef };
    },

    archiveStockRecord: (id, restore = false) => {
      const target = get().data.stocks.find((s) => s.id === id);
      if (!target) return { ok: false, error: 'Stock record not found.' };
      if (!restore && target.reserved > 0) {
        return { ok: false, error: `Cannot archive ${target.refId} while ${target.reserved} units are reserved.` };
      }
      commit((d) => {
        const product = d.products.find((p) => p.id === target.productId);
        return {
          ...d,
          stocks: d.stocks.map((s) =>
            s.id === id
              ? restore
                ? refreshStockStatus({ ...s, status: 'healthy', updatedAt: new Date().toISOString() }, product, d.settings.policies.overstockMultiplier)
                : { ...s, status: 'archived', updatedAt: new Date().toISOString() }
              : s
          ),
        };
      });
      return { ok: true, id };
    },

    // ============ CONTRACTORS ============
    saveContractor: (input) => {
      const { data } = get();
      const now = new Date().toISOString();
      if (input.id) {
        const existing = data.contractors.find((c) => c.id === input.id);
        if (!existing) return { ok: false, error: 'Contractor not found.' };
        commit((d) => {
          const updated = d.contractors.map((c) =>
            c.id === input.id ? { ...c, ...input, updatedAt: now } : c
          );
          return {
            ...d,
            contractors: syncContractorBalances(updated, d.quotesOrders, d.settings.policies.autoWarnCreditPercent),
            activities: appendActivity(d, 'contractors', 'contractor_updated', `Updated contractor ${existing.refId} (${input.firm}).`, existing.refId),
          };
        });
        return { ok: true, id: input.id, refId: existing.refId };
      }

      const id = generateId('ctr');
      const refId = nextRefId(data.settings.refFormats.contractor, data.contractors.map((c) => c.refId), 3001);
      const newCtr: ContractorAccount = {
        ...input,
        id,
        refId,
        outstanding: 0,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };
      commit((d) => ({
        ...d,
        contractors: [newCtr, ...d.contractors],
        activities: appendActivity(d, 'contractors', 'contractor_created', `Created contractor account ${refId} (${newCtr.firm}).`, refId, 'success'),
      }));
      return { ok: true, id, refId };
    },

    archiveContractor: (id, restore = false) => {
      const target = get().data.contractors.find((c) => c.id === id);
      if (!target) return { ok: false, error: 'Contractor not found.' };
      if (!restore && target.outstanding > 0) {
        return { ok: false, error: `Cannot archive ${target.firm} while ₹${target.outstanding} is outstanding.` };
      }
      commit((d) => ({
        ...d,
        contractors: d.contractors.map((c) =>
          c.id === id ? { ...c, status: restore ? 'active' : 'archived', updatedAt: new Date().toISOString() } : c
        ),
        activities: appendActivity(d, 'contractors', restore ? 'restored' : 'archived', `${restore ? 'Restored' : 'Archived'} ${target.refId}.`, target.refId),
      }));
      return { ok: true, id };
    },

    // ============ QUOTES & SALES WORKFLOW ============
    saveQuoteOrOrder: (params) => {
      const { data } = get();
      if (params.lineItems.length === 0) {
        return { ok: false, error: 'Add at least one line item.' };
      }
      const totals = computeOrderTotals({
        lineItems: params.lineItems,
        discount: params.discount,
        deliveryFee: params.deliveryFee,
      });
      const now = new Date().toISOString();

      if (params.id) {
        const existing = data.quotesOrders.find((q) => q.id === params.id);
        if (!existing) return { ok: false, error: 'Document not found.' };
        if (existing.stockIssued) {
          return { ok: false, error: 'Cannot edit a posted invoice after stock has been issued.' };
        }
        commit((d) => ({
          ...d,
          quotesOrders: d.quotesOrders.map((q) =>
            q.id === params.id
              ? {
                  ...q,
                  branchId: params.branchId,
                  contractorId: params.contractorId,
                  customerName: params.customerName,
                  customerPhone: params.customerPhone,
                  projectSite: params.projectSite,
                  lineItems: params.lineItems,
                  ...totals,
                  notes: params.notes,
                  updatedAt: now,
                }
              : q
          ),
          activities: appendActivity(d, 'sales', 'updated', `Updated ${existing.refId}.`, existing.refId),
        }));
        return { ok: true, id: existing.id, refId: existing.refId };
      }

      const prefix = params.kind === 'quote' ? data.settings.refFormats.quote : data.settings.refFormats.invoice;
      const refId = nextRefId(prefix, data.quotesOrders.map((q) => q.refId), 4001);
      const id = generateId('qo');
      const newOrder: QuoteOrder = {
        id,
        refId,
        kind: params.kind,
        branchId: params.branchId,
        contractorId: params.contractorId,
        customerName: params.customerName,
        customerPhone: params.customerPhone,
        projectSite: params.projectSite,
        status: 'draft',
        lineItems: params.lineItems,
        ...totals,
        paidAmount: 0,
        payments: [],
        stockReserved: false,
        stockIssued: false,
        issueDate: now,
        validUntil:
          params.kind === 'quote'
            ? new Date(Date.now() + data.settings.policies.quoteValidityDays * 86400000).toISOString()
            : undefined,
        dueDate: params.kind === 'invoice' ? new Date(Date.now() + 21 * 86400000).toISOString() : undefined,
        notes: params.notes,
        assignedTo: getActorName(data),
        createdAt: now,
        updatedAt: now,
      };
      commit((d) => ({
        ...d,
        quotesOrders: [newOrder, ...d.quotesOrders],
        activities: appendActivity(d, 'sales', `${params.kind}_created`, `Created ${params.kind} ${refId} for ${params.customerName}.`, refId, 'success'),
      }));
      return { ok: true, id, refId };
    },

    submitQuoteForApproval: (id) => {
      const order = get().data.quotesOrders.find((q) => q.id === id);
      if (!order || order.status !== 'draft') return { ok: false, error: 'Only draft quotes can be submitted.' };
      commit((d) => ({
        ...d,
        quotesOrders: d.quotesOrders.map((q) => (q.id === id ? { ...q, status: 'pending_approval', updatedAt: new Date().toISOString() } : q)),
        activities: appendActivity(d, 'sales', 'submitted', `Submitted ${order.refId} for approval.`, order.refId),
      }));
      return { ok: true, id, refId: order.refId };
    },

    approveQuote: (id) => {
      const order = get().data.quotesOrders.find((q) => q.id === id);
      if (!order) return { ok: false, error: 'Quote not found.' };
      if (!['draft', 'pending_approval'].includes(order.status)) {
        return { ok: false, error: `Cannot approve quote in status "${order.status}".` };
      }
      commit((d) => ({
        ...d,
        quotesOrders: d.quotesOrders.map((q) => (q.id === id ? { ...q, status: 'approved', updatedAt: new Date().toISOString() } : q)),
        activities: appendActivity(d, 'sales', 'approved', `Approved quote ${order.refId}.`, order.refId, 'success'),
      }));
      return { ok: true, id, refId: order.refId };
    },

    reserveStockForOrder: (id) => {
      const { data } = get();
      const order = data.quotesOrders.find((q) => q.id === id);
      if (!order) return { ok: false, error: 'Order not found.' };
      if (order.stockReserved) return { ok: false, error: 'Stock is already reserved for this order (double reservation blocked).' };
      if (order.stockIssued) return { ok: false, error: 'Stock has already been issued for this invoice.' };
      if (['cancelled', 'reversed'].includes(order.status)) {
        return { ok: false, error: 'Cannot reserve stock for a cancelled/reversed order.' };
      }

      // Check availability atomically across all line items
      for (const li of order.lineItems) {
        const stock = data.stocks.find(
          (s) => s.productId === li.productId && s.branchId === order.branchId && s.status !== 'archived'
        );
        const avail = stock ? getAvailableQty(stock) : 0;
        if (!data.settings.policies.allowNegativeStock && avail < li.baseQty) {
          return {
            ok: false,
            error: `Insufficient available stock for ${li.sku}: need ${li.baseQty}, available ${avail} in selected branch.`,
          };
        }
      }

      const now = new Date().toISOString();
      commit((d) => {
        const stocks = [...d.stocks];
        const newMovs: StockMovement[] = [];
        const existingRefs = d.movements.map((m) => m.refId);
        const actor = getActorName(d);

        for (const li of order.lineItems) {
          const idx = stocks.findIndex(
            (s) => s.productId === li.productId && s.branchId === order.branchId && s.status !== 'archived'
          );
          if (idx === -1) continue;
          const s = stocks[idx];
          const prod = d.products.find((p) => p.id === li.productId);
          stocks[idx] = refreshStockStatus(
            {
              ...s,
              reserved: roundCurrency(s.reserved + li.baseQty),
              lastMovementType: 'sale_reserve',
              lastMovementReason: `Reserved for ${order.refId}`,
              updatedAt: now,
            },
            prod,
            d.settings.policies.overstockMultiplier
          );
          const movRef = nextRefId('MOV', existingRefs, 9001);
          existingRefs.push(movRef);
          newMovs.push({
            id: generateId('mov'), refId: movRef, productId: li.productId, branchId: order.branchId,
            stockId: s.id, bin: s.bin, lot: s.lot, type: 'sale_reserve', quantity: 0,
            reservedDelta: li.baseQty, damagedDelta: 0, soldDelta: 0, unit: prod?.baseUnit ?? li.unit,
            reason: `Reserved for ${order.refId}`, referenceDocId: order.id, referenceDocRef: order.refId,
            performedBy: actor, createdAt: now,
          });
        }

        return {
          ...d,
          stocks,
          movements: [...newMovs, ...d.movements],
          quotesOrders: d.quotesOrders.map((q) =>
            q.id === id
              ? { ...q, stockReserved: true, reservedBranchId: order.branchId, status: q.kind === 'quote' ? 'reserved' : q.status, updatedAt: now }
              : q
          ),
          activities: appendActivity(d, 'sales', 'stock_reserved', `Reserved stock for ${order.refId} (${order.lineItems.length} items).`, order.refId, 'success'),
        };
      });

      return { ok: true, id, refId: order.refId };
    },

    releaseStockForOrder: (id) => {
      const { data } = get();
      const order = data.quotesOrders.find((q) => q.id === id);
      if (!order || !order.stockReserved) return { ok: false, error: 'No active reservation to release.' };
      const now = new Date().toISOString();

      commit((d) => {
        const stocks = [...d.stocks];
        const newMovs: StockMovement[] = [];
        const existingRefs = d.movements.map((m) => m.refId);
        const actor = getActorName(d);
        const bId = order.reservedBranchId ?? order.branchId;

        for (const li of order.lineItems) {
          const idx = stocks.findIndex(
            (s) => s.productId === li.productId && s.branchId === bId && s.status !== 'archived'
          );
          if (idx === -1) continue;
          const s = stocks[idx];
          const prod = d.products.find((p) => p.id === li.productId);
          const releaseQty = Math.min(s.reserved, li.baseQty);
          stocks[idx] = refreshStockStatus(
            {
              ...s,
              reserved: roundCurrency(Math.max(0, s.reserved - releaseQty)),
              lastMovementType: 'sale_release',
              lastMovementReason: `Released reservation for ${order.refId}`,
              updatedAt: now,
            },
            prod,
            d.settings.policies.overstockMultiplier
          );
          const movRef = nextRefId('MOV', existingRefs, 9001);
          existingRefs.push(movRef);
          newMovs.push({
            id: generateId('mov'), refId: movRef, productId: li.productId, branchId: bId,
            stockId: s.id, bin: s.bin, lot: s.lot, type: 'sale_release', quantity: 0,
            reservedDelta: -releaseQty, damagedDelta: 0, soldDelta: 0, unit: prod?.baseUnit ?? li.unit,
            reason: `Reservation released for ${order.refId}`, referenceDocId: order.id, referenceDocRef: order.refId,
            performedBy: actor, createdAt: now,
          });
        }

        return {
          ...d,
          stocks,
          movements: [...newMovs, ...d.movements],
          quotesOrders: d.quotesOrders.map((q) =>
            q.id === id ? { ...q, stockReserved: false, status: q.kind === 'quote' ? 'approved' : q.status, updatedAt: now } : q
          ),
          activities: appendActivity(d, 'sales', 'stock_released', `Released reserved stock for ${order.refId}.`, order.refId),
        };
      });

      return { ok: true, id, refId: order.refId };
    },

    convertQuoteToInvoice: (id) => {
      const { data } = get();
      const order = data.quotesOrders.find((q) => q.id === id);
      if (!order) return { ok: false, error: 'Order not found.' };
      if (order.stockIssued) return { ok: false, error: 'Invoice already posted and stock issued (double deduction blocked).' };
      if (['cancelled', 'reversed'].includes(order.status)) {
        return { ok: false, error: 'Cannot invoice a cancelled or reversed document.' };
      }

      const bId = order.reservedBranchId ?? order.branchId;
      // Validate stock availability (if not already reserved, check available)
      for (const li of order.lineItems) {
        const stock = data.stocks.find((s) => s.productId === li.productId && s.branchId === bId && s.status !== 'archived');
        const avail = stock ? getAvailableQty(stock) + (order.stockReserved ? li.baseQty : 0) : 0;
        if (!data.settings.policies.allowNegativeStock && avail < li.baseQty) {
          return {
            ok: false,
            error: `Insufficient stock to issue invoice for ${li.sku}. Need ${li.baseQty}, available ${avail}.`,
          };
        }
      }

      const now = new Date().toISOString();
      const newInvRef = order.kind === 'invoice'
        ? order.refId
        : nextRefId(data.settings.refFormats.invoice, data.quotesOrders.map((q) => q.refId), 4001);

      commit((d) => {
        const stocks = [...d.stocks];
        const newMovs: StockMovement[] = [];
        const existingRefs = d.movements.map((m) => m.refId);
        const actor = getActorName(d);

        for (const li of order.lineItems) {
          const idx = stocks.findIndex((s) => s.productId === li.productId && s.branchId === bId && s.status !== 'archived');
          if (idx === -1) continue;
          const s = stocks[idx];
          const prod = d.products.find((p) => p.id === li.productId);
          const reservedRelease = order.stockReserved ? Math.min(s.reserved, li.baseQty) : 0;
          stocks[idx] = refreshStockStatus(
            {
              ...s,
              onHand: roundCurrency(Math.max(0, s.onHand - li.baseQty)),
              reserved: roundCurrency(Math.max(0, s.reserved - reservedRelease)),
              soldTotal: roundCurrency(s.soldTotal + li.baseQty),
              lastMovementType: 'sale_issue',
              lastMovementReason: `Issued for ${newInvRef}`,
              updatedAt: now,
            },
            prod,
            d.settings.policies.overstockMultiplier
          );
          const movRef = nextRefId('MOV', existingRefs, 9001);
          existingRefs.push(movRef);
          newMovs.push({
            id: generateId('mov'), refId: movRef, productId: li.productId, branchId: bId,
            stockId: s.id, bin: s.bin, lot: s.lot, type: 'sale_issue', quantity: -li.baseQty,
            reservedDelta: -reservedRelease, damagedDelta: 0, soldDelta: li.baseQty,
            unit: prod?.baseUnit ?? li.unit, reason: `Invoice issued (${newInvRef})`,
            referenceDocId: order.id, referenceDocRef: newInvRef, performedBy: actor, createdAt: now,
          });
        }

        const quotesOrders = d.quotesOrders.map((q) =>
          q.id === id
            ? {
                ...q,
                kind: 'invoice' as const,
                quoteRefId: q.kind === 'quote' ? q.refId : q.quoteRefId,
                refId: newInvRef,
                status: 'invoiced' as const,
                stockReserved: false,
                stockIssued: true,
                dueDate: q.dueDate ?? new Date(Date.now() + 21 * 86400000).toISOString(),
                updatedAt: now,
              }
            : q
        );

        return {
          ...d,
          stocks,
          movements: [...newMovs, ...d.movements],
          quotesOrders,
          contractors: syncContractorBalances(d.contractors, quotesOrders, d.settings.policies.autoWarnCreditPercent),
          activities: appendActivity(d, 'sales', 'invoice_issued', `Issued invoice ${newInvRef} and deducted stock ledger.`, newInvRef, 'success'),
        };
      });

      return { ok: true, id: order.id, refId: newInvRef };
    },

    recordOrderPayment: ({ orderId, amount, method, reference, note, isRefund }) => {
      const { data } = get();
      const order = data.quotesOrders.find((q) => q.id === orderId);
      if (!order) return { ok: false, error: 'Invoice not found.' };
      if (order.kind !== 'invoice' || ['draft', 'cancelled', 'reversed'].includes(order.status)) {
        return { ok: false, error: 'Payments can only be recorded on posted invoices.' };
      }
      if (amount <= 0) return { ok: false, error: 'Amount must be greater than zero.' };

      const outstanding = roundCurrency(order.grandTotal - order.paidAmount);
      if (!isRefund && amount > outstanding + 0.01) {
        return { ok: false, error: `Payment exceeds outstanding balance of ₹${outstanding}.` };
      }
      if (isRefund && amount > order.paidAmount + 0.01) {
        return { ok: false, error: `Refund exceeds paid amount of ₹${order.paidAmount}.` };
      }

      const now = new Date().toISOString();
      const payRef = nextRefId('PAY', data.quotesOrders.flatMap((q) => q.payments.map((p) => p.refId)), 1001);
      const entry: PaymentEntry = {
        id: generateId('pay'),
        refId: payRef,
        date: now,
        amount: roundCurrency(isRefund ? -amount : amount),
        method,
        reference: reference || `DEMO-${payRef}`,
        note: note || (isRefund ? 'Demo refund recorded locally' : 'Demo payment recorded locally'),
        recordedBy: getActorName(data),
        isRefund,
      };

      commit((d) => {
        const quotesOrders = d.quotesOrders.map((q) => {
          if (q.id !== orderId) return q;
          const paidAmount = roundCurrency(Math.max(0, q.paidAmount + entry.amount));
          const status: QuoteOrder['status'] =
            paidAmount >= q.grandTotal - 0.01
              ? 'paid'
              : paidAmount > 0
              ? 'partially_paid'
              : 'invoiced';
          return { ...q, paidAmount, status, payments: [entry, ...q.payments], updatedAt: now };
        });

        return {
          ...d,
          quotesOrders,
          contractors: syncContractorBalances(d.contractors, quotesOrders, d.settings.policies.autoWarnCreditPercent),
          activities: appendActivity(
            d,
            'sales',
            isRefund ? 'refund_recorded' : 'payment_recorded',
            `${isRefund ? 'Refunded' : 'Recorded payment'} ₹${amount} on ${order.refId} (${method}).`,
            order.refId,
            isRefund ? 'warning' : 'success'
          ),
        };
      });

      return { ok: true, id: entry.id, refId: payRef };
    },

    cancelOrReverseOrder: (id, reason) => {
      const { data } = get();
      const order = data.quotesOrders.find((q) => q.id === id);
      if (!order) return { ok: false, error: 'Document not found.' };
      if (['cancelled', 'reversed'].includes(order.status)) {
        return { ok: false, error: 'Document is already cancelled/reversed.' };
      }
      const now = new Date().toISOString();
      const bId = order.reservedBranchId ?? order.branchId;

      commit((d) => {
        const stocks = [...d.stocks];
        const newMovs: StockMovement[] = [];
        const existingRefs = d.movements.map((m) => m.refId);
        const actor = getActorName(d);

        // If stock was reserved (not issued), release it. If issued, reverse it back into onHand.
        for (const li of order.lineItems) {
          const idx = stocks.findIndex((s) => s.productId === li.productId && s.branchId === bId && s.status !== 'archived');
          if (idx === -1) continue;
          const s = stocks[idx];
          const prod = d.products.find((p) => p.id === li.productId);
          if (order.stockIssued) {
            stocks[idx] = refreshStockStatus(
              {
                ...s,
                onHand: roundCurrency(s.onHand + li.baseQty),
                soldTotal: roundCurrency(Math.max(0, s.soldTotal - li.baseQty)),
                lastMovementType: 'return_accepted',
                lastMovementReason: `Reversal of ${order.refId}: ${reason}`,
                updatedAt: now,
              },
              prod,
              d.settings.policies.overstockMultiplier
            );
            const movRef = nextRefId('MOV', existingRefs, 9001);
            existingRefs.push(movRef);
            newMovs.push({
              id: generateId('mov'), refId: movRef, productId: li.productId, branchId: bId,
              stockId: s.id, bin: s.bin, lot: s.lot, type: 'return_accepted', quantity: li.baseQty,
              reservedDelta: 0, damagedDelta: 0, soldDelta: -li.baseQty, unit: prod?.baseUnit ?? li.unit,
              reason: `Reversal of ${order.refId}: ${reason}`, referenceDocId: order.id, referenceDocRef: order.refId,
              performedBy: actor, createdAt: now,
            });
          } else if (order.stockReserved) {
            const rel = Math.min(s.reserved, li.baseQty);
            stocks[idx] = refreshStockStatus(
              {
                ...s,
                reserved: roundCurrency(Math.max(0, s.reserved - rel)),
                lastMovementType: 'sale_release',
                lastMovementReason: `Cancelled ${order.refId}: ${reason}`,
                updatedAt: now,
              },
              prod,
              d.settings.policies.overstockMultiplier
            );
            const movRef = nextRefId('MOV', existingRefs, 9001);
            existingRefs.push(movRef);
            newMovs.push({
              id: generateId('mov'), refId: movRef, productId: li.productId, branchId: bId,
              stockId: s.id, bin: s.bin, lot: s.lot, type: 'sale_release', quantity: 0,
              reservedDelta: -rel, damagedDelta: 0, soldDelta: 0, unit: prod?.baseUnit ?? li.unit,
              reason: `Cancelled ${order.refId}: ${reason}`, referenceDocId: order.id, referenceDocRef: order.refId,
              performedBy: actor, createdAt: now,
            });
          }
        }

        const nextStatus: QuoteOrder['status'] = order.stockIssued ? 'reversed' : 'cancelled';
        const quotesOrders = d.quotesOrders.map((q) =>
          q.id === id
            ? {
                ...q,
                status: nextStatus,
                stockReserved: false,
                stockIssued: false,
                notes: `${q.notes ? `${q.notes}\n` : ''}[${nextStatus.toUpperCase()}] ${reason}`,
                updatedAt: now,
              }
            : q
        );

        return {
          ...d,
          stocks,
          movements: [...newMovs, ...d.movements],
          quotesOrders,
          contractors: syncContractorBalances(d.contractors, quotesOrders, d.settings.policies.autoWarnCreditPercent),
          activities: appendActivity(d, 'sales', nextStatus, `${nextStatus === 'reversed' ? 'Reversed' : 'Cancelled'} ${order.refId}: ${reason}`, order.refId, 'danger'),
        };
      });

      return { ok: true, id, refId: order.refId };
    },

    archiveOrder: (id, restore = false) => {
      commit((d) => ({
        ...d,
        quotesOrders: d.quotesOrders.map((q) => (q.id === id ? { ...q, archived: !restore } : q)),
      }));
      return { ok: true, id };
    },

    // ============ PURCHASING ============
    saveSupplier: (input) => {
      const { data } = get();
      if (input.id) {
        commit((d) => ({
          ...d,
          suppliers: d.suppliers.map((s) => (s.id === input.id ? { ...s, ...input } : s)),
        }));
        return { ok: true, id: input.id };
      }
      const id = generateId('sup');
      const refId = nextRefId('SUP', data.suppliers.map((s) => s.refId), 5001);
      commit((d) => ({
        ...d,
        suppliers: [{ ...input, id, refId }, ...d.suppliers],
        activities: appendActivity(d, 'purchasing', 'supplier_created', `Added supplier ${refId} (${input.name}).`, refId, 'success'),
      }));
      return { ok: true, id, refId };
    },

    savePurchaseOrder: (params) => {
      const { data } = get();
      if (params.lineItems.length === 0) return { ok: false, error: 'Add at least one PO item.' };
      const sup = data.suppliers.find((s) => s.id === params.supplierId);
      if (!sup) return { ok: false, error: 'Select a valid supplier.' };

      const subtotal = roundCurrency(params.lineItems.reduce((s, li) => s + li.orderedQty * li.unitCost, 0));
      const taxTotal = roundCurrency(params.lineItems.reduce((s, li) => s + li.orderedQty * li.unitCost * (li.taxPercent / 100), 0));
      const totalCost = roundCurrency(subtotal + taxTotal);
      const now = new Date().toISOString();

      if (params.id) {
        commit((d) => ({
          ...d,
          purchaseOrders: d.purchaseOrders.map((po) =>
            po.id === params.id
              ? { ...po, ...params, supplierName: sup.name, subtotal, taxTotal, totalCost, updatedAt: now }
              : po
          ),
        }));
        return { ok: true, id: params.id };
      }

      const id = generateId('po');
      const refId = nextRefId(data.settings.refFormats.po, data.purchaseOrders.map((p) => p.refId), 6001);
      const po: PurchaseOrder = {
        id, refId, branchId: params.branchId, supplierId: sup.id, supplierName: sup.name,
        expectedDate: params.expectedDate, lineItems: params.lineItems, subtotal, taxTotal, totalCost,
        paidAmount: 0, paymentDueDate: params.paymentDueDate, status: params.status ?? 'ordered',
        notes: params.notes, createdBy: getActorName(data), createdAt: now, updatedAt: now,
      };
      commit((d) => ({
        ...d,
        purchaseOrders: [po, ...d.purchaseOrders],
        activities: appendActivity(d, 'purchasing', 'po_created', `Created purchase order ${refId} for ${sup.name}.`, refId, 'success'),
      }));
      return { ok: true, id, refId };
    },

    receivePOItems: ({ poId, receipts }) => {
      const { data } = get();
      const po = data.purchaseOrders.find((p) => p.id === poId);
      if (!po) return { ok: false, error: 'PO not found.' };
      if (['cancelled', 'received'].includes(po.status)) {
        return { ok: false, error: `Cannot receive items on a ${po.status} PO.` };
      }

      const validReceipts = receipts.filter((r) => r.receiveQty > 0);
      if (validReceipts.length === 0) return { ok: false, error: 'Enter at least one positive quantity to receive.' };

      for (const r of validReceipts) {
        const line = po.lineItems.find((li) => li.id === r.lineId);
        if (!line) return { ok: false, error: 'Invalid PO line item.' };
        const remaining = roundCurrency(line.orderedQty - line.receivedQty);
        if (r.receiveQty > remaining + 0.001) {
          return { ok: false, error: `Cannot receive ${r.receiveQty} for ${line.sku}; only ${remaining} remaining.` };
        }
      }

      const now = new Date().toISOString();
      commit((d) => {
        const stocks = [...d.stocks];
        const newMovs: StockMovement[] = [];
        const existingMovRefs = d.movements.map((m) => m.refId);
        const existingStkRefs = stocks.map((s) => s.refId);
        const actor = getActorName(d);

        const nextLines = po.lineItems.map((li) => {
          const rec = validReceipts.find((r) => r.lineId === li.id);
          if (!rec) return li;
          const baseAdd = roundCurrency(rec.receiveQty * li.conversionFactor);
          const prod = d.products.find((p) => p.id === li.productId);
          const idx = stocks.findIndex(
            (s) => s.productId === li.productId && s.branchId === po.branchId && s.status !== 'archived'
          );
          let stockId = '';
          let bin = rec.bin?.trim() || prod?.binHint || 'RECEIVING';
          let lot = rec.lot?.trim() || `LOT-${po.refId}`;

          if (idx >= 0) {
            stockId = stocks[idx].id;
            bin = stocks[idx].bin;
            stocks[idx] = refreshStockStatus(
              {
                ...stocks[idx],
                onHand: roundCurrency(stocks[idx].onHand + baseAdd),
                lot,
                lastMovementType: 'purchase_receive',
                lastMovementReason: `Received against ${po.refId}`,
                updatedAt: now,
              },
              prod,
              d.settings.policies.overstockMultiplier
            );
          } else {
            stockId = generateId('stk');
            const stkRef = nextRefId(d.settings.refFormats.stock, existingStkRefs, 2001);
            existingStkRefs.push(stkRef);
            stocks.unshift(
              refreshStockStatus(
                {
                  id: stockId, refId: stkRef, productId: li.productId, branchId: po.branchId,
                  bin, lot, onHand: baseAdd, reserved: 0, damaged: 0, soldTotal: 0,
                  status: 'healthy', lastMovementType: 'purchase_receive', lastMovementReason: `Received against ${po.refId}`, updatedAt: now,
                },
                prod,
                d.settings.policies.overstockMultiplier
              )
            );
          }

          const movRef = nextRefId('MOV', existingMovRefs, 9001);
          existingMovRefs.push(movRef);
          newMovs.push({
            id: generateId('mov'), refId: movRef, productId: li.productId, branchId: po.branchId,
            stockId, bin, lot, type: 'purchase_receive', quantity: baseAdd,
            reservedDelta: 0, damagedDelta: 0, soldDelta: 0, unit: prod?.baseUnit ?? li.unit,
            reason: `Goods receipt against ${po.refId} (${rec.receiveQty} ${li.unit})`,
            referenceDocId: po.id, referenceDocRef: po.refId, performedBy: actor, createdAt: now,
          });

          return { ...li, receivedQty: roundCurrency(li.receivedQty + rec.receiveQty) };
        });

        const allReceived = nextLines.every((li) => li.receivedQty >= li.orderedQty - 0.001);
        const status: PurchaseOrder['status'] = allReceived ? 'received' : 'partially_received';

        return {
          ...d,
          stocks,
          movements: [...newMovs, ...d.movements],
          purchaseOrders: d.purchaseOrders.map((p) =>
            p.id === poId ? { ...p, lineItems: nextLines, status, updatedAt: now } : p
          ),
          activities: appendActivity(d, 'purchasing', 'po_received', `Received items against ${po.refId} (${status.replace('_', ' ')}).`, po.refId, 'success'),
        };
      });

      return { ok: true, id: po.id, refId: po.refId };
    },

    recordPOPayment: (poId, amount) => {
      const po = get().data.purchaseOrders.find((p) => p.id === poId);
      if (!po) return { ok: false, error: 'PO not found.' };
      if (amount <= 0) return { ok: false, error: 'Amount must be greater than zero.' };
      const remaining = roundCurrency(po.totalCost - po.paidAmount);
      if (amount > remaining + 0.01) return { ok: false, error: `Exceeds payable balance ₹${remaining}.` };
      commit((d) => ({
        ...d,
        purchaseOrders: d.purchaseOrders.map((p) =>
          p.id === poId ? { ...p, paidAmount: roundCurrency(p.paidAmount + amount), updatedAt: new Date().toISOString() } : p
        ),
        activities: appendActivity(d, 'purchasing', 'po_payment', `Recorded demo supplier payment of ₹${amount} on ${po.refId}.`, po.refId, 'success'),
      }));
      return { ok: true, id: poId, refId: po.refId };
    },

    cancelPO: (poId) => {
      const po = get().data.purchaseOrders.find((p) => p.id === poId);
      if (!po) return { ok: false, error: 'PO not found.' };
      if (po.lineItems.some((l) => l.receivedQty > 0)) {
        return { ok: false, error: 'Cannot cancel a PO that already has received stock.' };
      }
      commit((d) => ({
        ...d,
        purchaseOrders: d.purchaseOrders.map((p) =>
          p.id === poId ? { ...p, status: 'cancelled', updatedAt: new Date().toISOString() } : p
        ),
        activities: appendActivity(d, 'purchasing', 'po_cancelled', `Cancelled ${po.refId}.`, po.refId, 'warning'),
      }));
      return { ok: true, id: poId };
    },

    // ============ DISPATCH & RETURNS ============
    createDispatch: ({ invoiceId, vehicle, driver, site, scheduledDate, proofNote }) => {
      const { data } = get();
      const inv = data.quotesOrders.find((q) => q.id === invoiceId && q.kind === 'invoice');
      if (!inv) return { ok: false, error: 'Select a valid posted invoice.' };
      const id = generateId('dr');
      const refId = nextRefId(data.settings.refFormats.dispatch, data.dispatchReturns.map((d) => d.refId), 7001);
      const now = new Date().toISOString();
      const rec: DispatchReturn = {
        id, refId, kind: 'dispatch', branchId: inv.branchId, invoiceId: inv.id, invoiceRefId: inv.refId,
        customerName: inv.customerName, vehicle, driver, site, scheduledDate,
        proofNote: proofNote ?? '',
        lineItems: inv.lineItems.map((li, idx) => ({
          id: `${id}_li_${idx + 1}`, productId: li.productId, sku: li.sku, productName: li.productName,
          unit: li.unit, conversionFactor: li.conversionFactor, qty: li.qty, returnedQty: 0, condition: 'good',
        })),
        condition: 'good', status: 'scheduled', reconciledToStock: false, createdAt: now, updatedAt: now,
      };
      commit((d) => ({
        ...d,
        dispatchReturns: [rec, ...d.dispatchReturns],
        activities: appendActivity(d, 'dispatch', 'dispatch_created', `Scheduled dispatch ${refId} for ${inv.refId}.`, refId, 'success'),
      }));
      return { ok: true, id, refId };
    },

    updateDispatchStatus: (id, status, proofNote) => {
      const rec = get().data.dispatchReturns.find((r) => r.id === id);
      if (!rec) return { ok: false, error: 'Record not found.' };
      commit((d) => ({
        ...d,
        dispatchReturns: d.dispatchReturns.map((r) =>
          r.id === id
            ? {
                ...r,
                status,
                proofNote: proofNote !== undefined ? proofNote : r.proofNote,
                reconciledToStock: status === 'delivered' ? true : r.reconciledToStock,
                updatedAt: new Date().toISOString(),
              }
            : r
        ),
        activities: appendActivity(d, 'dispatch', status, `Updated ${rec.refId} status to ${status.replace('_', ' ')}.`, rec.refId, status === 'delivered' ? 'success' : 'neutral'),
      }));
      return { ok: true, id, refId: rec.refId };
    },

    createReturnRecord: ({ invoiceId, vehicle, driver, site, scheduledDate, proofNote, condition, items }) => {
      const { data } = get();
      const inv = data.quotesOrders.find((q) => q.id === invoiceId && q.kind === 'invoice');
      if (!inv) return { ok: false, error: 'Select a valid posted invoice.' };
      const valid = items.filter((i) => i.returnedQty > 0);
      if (valid.length === 0) return { ok: false, error: 'Enter at least one returned quantity.' };

      const id = generateId('dr');
      const refId = nextRefId(data.settings.refFormats.return, data.dispatchReturns.map((d) => d.refId), 7001);
      const now = new Date().toISOString();

      const lineItems = valid.map((it, idx) => {
        const invLine = inv.lineItems.find((l) => l.productId === it.productId)!;
        return {
          id: `${id}_li_${idx + 1}`,
          productId: invLine.productId, sku: invLine.sku, productName: invLine.productName,
          unit: invLine.unit, conversionFactor: invLine.conversionFactor, qty: invLine.qty,
          returnedQty: it.returnedQty, condition: it.condition,
        };
      });

      const rec: DispatchReturn = {
        id, refId, kind: 'return', branchId: inv.branchId, invoiceId: inv.id, invoiceRefId: inv.refId,
        customerName: inv.customerName, vehicle, driver, site, scheduledDate, proofNote,
        lineItems, condition, status: 'return_pending', reconciledToStock: false, createdAt: now, updatedAt: now,
      };
      commit((d) => ({
        ...d,
        dispatchReturns: [rec, ...d.dispatchReturns],
        activities: appendActivity(d, 'dispatch', 'return_created', `Logged return ${refId} against ${inv.refId}.`, refId, 'warning'),
      }));
      return { ok: true, id, refId };
    },

    reconcileReturn: (id, outcome, proofNote) => {
      const { data } = get();
      const rec = data.dispatchReturns.find((r) => r.id === id);
      if (!rec) return { ok: false, error: 'Return record not found.' };
      if (rec.reconciledToStock) return { ok: false, error: 'Return already reconciled to stock (double entry blocked).' };
      const now = new Date().toISOString();

      commit((d) => {
        const stocks = [...d.stocks];
        const newMovs: StockMovement[] = [];
        const existingRefs = d.movements.map((m) => m.refId);
        const actor = getActorName(d);

        for (const li of rec.lineItems) {
          if (li.returnedQty <= 0) continue;
          const baseQty = roundCurrency(li.returnedQty * li.conversionFactor);
          const idx = stocks.findIndex(
            (s) => s.productId === li.productId && s.branchId === rec.branchId && s.status !== 'archived'
          );
          if (idx === -1) continue;
          const s = stocks[idx];
          const prod = d.products.find((p) => p.id === li.productId);
          const isDamaged = outcome === 'return_damaged';
          stocks[idx] = refreshStockStatus(
            {
              ...s,
              onHand: roundCurrency(s.onHand + baseQty),
              damaged: roundCurrency(s.damaged + (isDamaged ? baseQty : 0)),
              soldTotal: roundCurrency(Math.max(0, s.soldTotal - baseQty)),
              lastMovementType: outcome,
              lastMovementReason: `Return ${rec.refId} (${isDamaged ? 'quarantined damaged' : 'accepted restock'})`,
              updatedAt: now,
            },
            prod,
            d.settings.policies.overstockMultiplier
          );
          const movRef = nextRefId('MOV', existingRefs, 9001);
          existingRefs.push(movRef);
          newMovs.push({
            id: generateId('mov'), refId: movRef, productId: li.productId, branchId: rec.branchId,
            stockId: s.id, bin: s.bin, lot: s.lot, type: outcome, quantity: baseQty,
            reservedDelta: 0, damagedDelta: isDamaged ? baseQty : 0, soldDelta: -baseQty,
            unit: prod?.baseUnit ?? li.unit,
            reason: `Return ${rec.refId} reconciled (${isDamaged ? 'damaged' : 'accepted'})`,
            referenceDocId: rec.id, referenceDocRef: rec.refId, performedBy: actor, createdAt: now,
          });
        }

        return {
          ...d,
          stocks,
          movements: [...newMovs, ...d.movements],
          dispatchReturns: d.dispatchReturns.map((r) =>
            r.id === id
              ? {
                  ...r,
                  status: outcome,
                  reconciledToStock: true,
                  proofNote: proofNote ? `${r.proofNote ? `${r.proofNote} | ` : ''}${proofNote}` : r.proofNote,
                  updatedAt: now,
                }
              : r
          ),
          activities: appendActivity(
            d,
            'dispatch',
            outcome,
            `Reconciled return ${rec.refId} as ${outcome === 'return_accepted' ? 'accepted restock' : 'damaged quarantine'}.`,
            rec.refId,
            outcome === 'return_accepted' ? 'success' : 'warning'
          ),
        };
      });

      return { ok: true, id, refId: rec.refId };
    },

    // ============ BACKUP / RESET ============
    restoreBackupJSON: (raw) => {
      try {
        const parsed = JSON.parse(raw) as HardwareHubData;
        if (
          !parsed ||
          typeof parsed !== 'object' ||
          !Array.isArray(parsed.products) ||
          !Array.isArray(parsed.stocks) ||
          !Array.isArray(parsed.quotesOrders) ||
          !parsed.settings
        ) {
          return { ok: false, error: 'Invalid backup file format. Required collections are missing.' };
        }
        persistData(parsed);
        document.documentElement.classList.toggle('dark', parsed.settings.theme === 'dark');
        set({ data: parsed });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse JSON backup file.' };
      }
    },

    resetDemoData: () => {
      const seed = createSeedData();
      persistData(seed);
      document.documentElement.classList.toggle('dark', seed.settings.theme === 'dark');
      set({ data: seed });
    },
  };
});
