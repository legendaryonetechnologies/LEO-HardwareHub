export type UserRole =
  | 'owner'
  | 'counter_sales'
  | 'account_manager'
  | 'storekeeper'
  | 'purchaser';

export type ModuleKey =
  | 'dashboard'
  | 'products'
  | 'stock'
  | 'contractors'
  | 'sales'
  | 'purchasing'
  | 'dispatch'
  | 'reports'
  | 'settings';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'archive'
  | 'export';

export type BaseUnit = 'pcs' | 'box' | 'kg' | 'length' | 'bag' | 'mtr' | 'ltr';

export interface PackConversion {
  unit: string;
  toBaseFactor: number; // 1 [unit] = toBaseFactor * baseUnit
  label?: string;
}

export type RecordStatus = 'active' | 'inactive' | 'archived';

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  managerName: string;
  isDefault?: boolean;
}

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchId: string;
  phone: string;
  active: boolean;
}

export interface Product {
  id: string;
  refId: string; // e.g., PRD-1001
  sku: string;
  name: string;
  category: string;
  brand: string;
  sizeSpec: string;
  baseUnit: BaseUnit;
  packConversions: PackConversion[];
  rate: number; // selling rate per base unit in INR
  costRate: number; // default purchase cost per base unit
  taxPercent: number;
  reorderPoint: number; // in base unit
  binHint?: string;
  hsnCode?: string;
  description?: string;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface WarehouseStock {
  id: string;
  refId: string; // e.g., STK-2001
  productId: string;
  branchId: string;
  bin: string;
  lot: string;
  onHand: number; // total physical stock in branch/bin (includes reserved + damaged)
  reserved: number; // allocated to approved/reserved quotes & invoices
  damaged: number; // quarantined damaged stock
  soldTotal: number; // cumulative sold qty dispatched/issued (ledger stat)
  status: 'healthy' | 'low' | 'out_of_stock' | 'overstock' | 'archived';
  lastMovementType: MovementType;
  lastMovementReason: string;
  updatedAt: string;
}

export type MovementType =
  | 'opening'
  | 'purchase_receive'
  | 'sale_reserve'
  | 'sale_release'
  | 'sale_issue'
  | 'transfer_out'
  | 'transfer_in'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'return_accepted'
  | 'return_damaged'
  | 'damage_writeoff';

export interface StockMovement {
  id: string;
  refId: string; // MOV-xxxx
  productId: string;
  branchId: string;
  stockId: string;
  bin: string;
  lot: string;
  type: MovementType;
  quantity: number; // signed delta on onHand (or positive for reserve/release with clear type)
  reservedDelta: number;
  damagedDelta: number;
  soldDelta: number;
  unit: string;
  reason: string;
  referenceDocId?: string;
  referenceDocRef?: string;
  performedBy: string;
  createdAt: string;
}

export interface ContractorAccount {
  id: string;
  refId: string; // CTR-3001
  firm: string;
  contactPerson: string;
  phone: string;
  email: string;
  gstin?: string;
  projectReference: string;
  siteAddress: string;
  branchId: string;
  creditLimit: number;
  paymentTerms: string; // e.g., Net 30 days, 50% advance
  outstanding: number; // computed/maintained balance from invoices - payments
  status: 'active' | 'credit_hold' | 'warning' | 'archived';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type QuoteOrderKind = 'quote' | 'invoice';

export type QuoteOrderStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'reserved'
  | 'invoiced'
  | 'partially_paid'
  | 'paid'
  | 'cancelled'
  | 'reversed';

export interface LineItemSnapshot {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  sizeSpec: string;
  unit: string; // selected sale unit (could be base unit or pack conversion unit)
  conversionFactor: number; // 1 unit = conversionFactor base units
  qty: number;
  baseQty: number; // qty * conversionFactor
  rate: number; // per selected unit
  taxPercent: number;
  lineSubtotal: number; // qty * rate
  lineTax: number;
  lineTotal: number;
}

export interface PaymentEntry {
  id: string;
  refId: string; // PAY-xxxx
  date: string;
  amount: number;
  method: 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'card' | 'credit_note';
  reference?: string;
  note?: string;
  recordedBy: string;
  isRefund?: boolean;
}

export interface QuoteOrder {
  id: string;
  refId: string; // QTE-4001 or INV-4001
  quoteRefId?: string;
  kind: QuoteOrderKind;
  branchId: string;
  contractorId?: string; // optional for walk-in counter sales
  customerName: string; // contractor firm or walk-in label
  customerPhone?: string;
  projectSite?: string;
  status: QuoteOrderStatus;
  lineItems: LineItemSnapshot[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  taxTotal: number;
  grandTotal: number;
  paidAmount: number;
  payments: PaymentEntry[];
  stockReserved: boolean;
  stockIssued: boolean;
  reservedBranchId?: string;
  issueDate: string;
  validUntil?: string;
  dueDate?: string;
  notes?: string;
  assignedTo: string;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  refId: string; // SUP-5001
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  gstin?: string;
  paymentTerms: string;
  status: RecordStatus;
}

export interface POLineItem {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  unit: string;
  conversionFactor: number;
  orderedQty: number;
  receivedQty: number;
  unitCost: number;
  taxPercent: number;
  lineTotal: number;
}

export type POStatus =
  | 'draft'
  | 'ordered'
  | 'partially_received'
  | 'received'
  | 'cancelled'
  | 'archived';

export interface PurchaseOrder {
  id: string;
  refId: string; // PO-6001
  branchId: string;
  supplierId: string;
  supplierName: string;
  expectedDate: string;
  lineItems: POLineItem[];
  subtotal: number;
  taxTotal: number;
  totalCost: number;
  paidAmount: number;
  paymentDueDate: string;
  status: POStatus;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type DispatchReturnKind = 'dispatch' | 'return';

export type DispatchStatus =
  | 'scheduled'
  | 'loaded'
  | 'in_transit'
  | 'delivered'
  | 'failed'
  | 'return_pending'
  | 'return_accepted'
  | 'return_damaged'
  | 'cancelled'
  | 'archived';

export interface DispatchLineItem {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  unit: string;
  conversionFactor: number;
  qty: number;
  returnedQty: number;
  condition: 'good' | 'damaged' | 'partial';
}

export interface DispatchReturn {
  id: string;
  refId: string; // DSP-7001 or RET-7001
  kind: DispatchReturnKind;
  branchId: string;
  invoiceId: string;
  invoiceRefId: string;
  customerName: string;
  vehicle: string;
  driver: string;
  site: string;
  scheduledDate: string;
  proofNote: string;
  lineItems: DispatchLineItem[];
  condition: 'good' | 'damaged' | 'partial' | 'mixed';
  status: DispatchStatus;
  reconciledToStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  module: ModuleKey;
  action: string;
  entityRef?: string;
  summary: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  module: ModuleKey;
  targetPath: string;
  severity: 'info' | 'warning' | 'danger' | 'success';
  read: boolean;
  createdAt: string;
}

export interface BusinessProfile {
  companyName: string;
  productName: string;
  tagline: string;
  gstin: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  invoiceFooter: string;
}

export interface ReferenceFormats {
  product: string;
  stock: string;
  contractor: string;
  quote: string;
  invoice: string;
  po: string;
  dispatch: string;
  return: string;
}

export interface StockPolicies {
  allowNegativeStock: boolean;
  defaultTaxPercent: number;
  lowStockMultiplier: number;
  overstockMultiplier: number;
  autoWarnCreditPercent: number;
  quoteValidityDays: number;
  defaultCurrency: 'INR';
  dateFormat: 'dd/MM/yyyy' | 'dd MMM yyyy' | 'yyyy-MM-dd';
}

export interface OperatingHours {
  weekdays: string;
  saturday: string;
  sunday: string;
  holidays: string[];
}

export interface AppSettings {
  business: BusinessProfile;
  refFormats: ReferenceFormats;
  policies: StockPolicies;
  hours: OperatingHours;
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  notificationsEnabled: boolean;
  activeBranchId: string; // 'all' or branch id
  activeRole: UserRole;
  language: 'en-IN';
  categories: string[];
  adjustmentReasons: string[];
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'default' | 'success' | 'warning' | 'danger';
}

export interface HardwareHubData {
  schemaVersion: number;
  branches: Branch[];
  users: AppUser[];
  products: Product[];
  stocks: WarehouseStock[];
  movements: StockMovement[];
  contractors: ContractorAccount[];
  quotesOrders: QuoteOrder[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  dispatchReturns: DispatchReturn[];
  activities: ActivityLog[];
  notifications: NotificationItem[];
  settings: AppSettings;
}
