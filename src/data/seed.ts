import type {
  ActivityLog,
  AppSettings,
  AppUser,
  Branch,
  ContractorAccount,
  DispatchReturn,
  HardwareHubData,
  NotificationItem,
  Product,
  PurchaseOrder,
  QuoteOrder,
  StockMovement,
  Supplier,
  WarehouseStock,
} from '@/types/models';
import { computeLineItem, computeOrderTotals, computeStockStatus, getAvailableQty } from '@/lib/calculations';
import { roundCurrency } from '@/lib/utils';

export const SCHEMA_VERSION = 1;

function daysAgo(days: number, hour = 10, minute = 30): string {
  const d = new Date('2026-12-24T00:00:00+05:30');
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function daysFromNow(days: number, hour = 11, minute = 0): string {
  const d = new Date('2026-12-24T00:00:00+05:30');
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createSeedData(): HardwareHubData {
  const branches: Branch[] = [
    {
      id: 'br_chn',
      code: 'CHN-HQ',
      name: 'Guindy Main Yard',
      city: 'Chennai',
      address: '142 Mount Poonamallee Rd, Guindy Industrial Estate, Chennai - 600032',
      phone: '+91 44 2250 4812',
      managerName: 'Karthik Sundaram',
      isDefault: true,
    },
    {
      id: 'br_cbe',
      code: 'CBE-02',
      name: 'Peelamedu Depot',
      city: 'Coimbatore',
      address: '88 Avinashi Road, Peelamedu, Coimbatore - 641004',
      phone: '+91 422 257 3910',
      managerName: 'Meenakshi Raman',
    },
    {
      id: 'br_mdu',
      code: 'MDU-03',
      name: 'Mattuthavani Counter',
      city: 'Madurai',
      address: '19 Ring Road Commercial Hub, Mattuthavani, Madurai - 625020',
      phone: '+91 452 248 7721',
      managerName: 'Senthil Murugan',
    },
  ];

  const users: AppUser[] = [
    { id: 'usr_1', name: 'Aravind Narayanan', email: 'aravind@leohardware.demo', role: 'owner', branchId: 'br_chn', phone: '+91 98401 11204', active: true },
    { id: 'usr_2', name: 'Divya Krishnan', email: 'divya@leohardware.demo', role: 'counter_sales', branchId: 'br_chn', phone: '+91 98401 22419', active: true },
    { id: 'usr_3', name: 'Prakash Venkat', email: 'prakash@leohardware.demo', role: 'account_manager', branchId: 'br_cbe', phone: '+91 98422 33018', active: true },
    { id: 'usr_4', name: 'Murugesan K.', email: 'murugesan@leohardware.demo', role: 'storekeeper', branchId: 'br_chn', phone: '+91 98401 44512', active: true },
    { id: 'usr_5', name: 'Anitha Balasubramanian', email: 'anitha@leohardware.demo', role: 'purchaser', branchId: 'br_mdu', phone: '+91 98421 55890', active: true },
  ];

  const categories = [
    'Cement & Aggregates',
    'Steel & TMT',
    'Fasteners & Anchors',
    'Electrical & Conduit',
    'Plumbing & UPVC',
    'Paints & Waterproofing',
    'Plywood & Boards',
    'Power Tools & Safety',
  ];

  const adjustmentReasons = [
    'Cycle count variance',
    'Damaged in yard handling',
    'Opened demo/sample unit',
    'Moisture/weather damage',
    'Supplier short-supply audit',
    'Branch rebalance transfer',
    'Customer return inspection',
    'Initial stock onboarding',
  ];

  const products: Product[] = [
    {
      id: 'prd_1', refId: 'PRD-1001', sku: 'CEM-RAM-50', name: 'Ramco Supergrade PPC Cement', category: 'Cement & Aggregates', brand: 'Ramco', sizeSpec: '50 kg HDPE Bag', baseUnit: 'bag',
      packConversions: [{ unit: 'kg', toBaseFactor: 0.02, label: 'kg (50 kg = 1 bag)' }, { unit: 'pallet', toBaseFactor: 40, label: 'pallet (40 bags)' }],
      rate: 395, costRate: 342, taxPercent: 28, reorderPoint: 120, binHint: 'BAY-A1', hsnCode: '2523', status: 'active', createdAt: daysAgo(120), updatedAt: daysAgo(2),
    },
    {
      id: 'prd_2', refId: 'PRD-1002', sku: 'TMT-TIS-12', name: 'TISCON Fe550D TMT Bar', category: 'Steel & TMT', brand: 'Tata Tiscon', sizeSpec: '12 mm × 12 m Length', baseUnit: 'length',
      packConversions: [{ unit: 'bundle', toBaseFactor: 8, label: 'bundle (8 lengths)' }],
      rate: 695, costRate: 618, taxPercent: 18, reorderPoint: 90, binHint: 'YARD-S2', hsnCode: '7214', status: 'active', createdAt: daysAgo(115), updatedAt: daysAgo(3),
    },
    {
      id: 'prd_3', refId: 'PRD-1003', sku: 'TMT-TIS-16', name: 'TISCON Fe550D TMT Bar', category: 'Steel & TMT', brand: 'Tata Tiscon', sizeSpec: '16 mm × 12 m Length', baseUnit: 'length',
      packConversions: [{ unit: 'bundle', toBaseFactor: 5, label: 'bundle (5 lengths)' }],
      rate: 1235, costRate: 1105, taxPercent: 18, reorderPoint: 60, binHint: 'YARD-S3', hsnCode: '7214', status: 'active', createdAt: daysAgo(115), updatedAt: daysAgo(5),
    },
    {
      id: 'prd_4', refId: 'PRD-1004', sku: 'FST-HIL-M10', name: 'SS304 Wedge Anchor Bolt', category: 'Fasteners & Anchors', brand: 'Fischer', sizeSpec: 'M10 × 100 mm', baseUnit: 'pcs',
      packConversions: [{ unit: 'box', toBaseFactor: 50, label: 'box (50 pcs)' }],
      rate: 28, costRate: 19, taxPercent: 18, reorderPoint: 300, binHint: 'RACK-F4', hsnCode: '7318', status: 'active', createdAt: daysAgo(95), updatedAt: daysAgo(4),
    },
    {
      id: 'prd_5', refId: 'PRD-1005', sku: 'FST-UNI-DR2', name: 'Drywall Gypsum Screw (Phosphate)', category: 'Fasteners & Anchors', brand: 'Unbrako', sizeSpec: '3.5 × 38 mm', baseUnit: 'box',
      packConversions: [{ unit: 'carton', toBaseFactor: 10, label: 'carton (10 boxes)' }],
      rate: 215, costRate: 158, taxPercent: 18, reorderPoint: 45, binHint: 'RACK-F2', hsnCode: '7318', status: 'active', createdAt: daysAgo(90), updatedAt: daysAgo(6),
    },
    {
      id: 'prd_6', refId: 'PRD-1006', sku: 'ELC-POL-25W', name: 'FRLS House Wiring Cable (Red)', category: 'Electrical & Conduit', brand: 'Polycab', sizeSpec: '2.5 sqmm × 90 m Coil', baseUnit: 'box',
      packConversions: [{ unit: 'mtr', toBaseFactor: 0.0111, label: 'mtr (90 m = 1 box)' }],
      rate: 2490, costRate: 2080, taxPercent: 18, reorderPoint: 25, binHint: 'RACK-E1', hsnCode: '8544', status: 'active', createdAt: daysAgo(85), updatedAt: daysAgo(1),
    },
    {
      id: 'prd_7', refId: 'PRD-1007', sku: 'ELC-SUP-25C', name: 'Heavy Duty PVC Conduit Pipe', category: 'Electrical & Conduit', brand: 'Supreme', sizeSpec: '25 mm × 3 m (HMS)', baseUnit: 'length',
      packConversions: [{ unit: 'bundle', toBaseFactor: 25, label: 'bundle (25 lengths)' }],
      rate: 62, costRate: 46, taxPercent: 18, reorderPoint: 180, binHint: 'BAY-E4', hsnCode: '3917', status: 'active', createdAt: daysAgo(80), updatedAt: daysAgo(8),
    },
    {
      id: 'prd_8', refId: 'PRD-1008', sku: 'PLM-ASH-1IN', name: 'CPVC SDR-11 Hot/Cold Pipe', category: 'Plumbing & UPVC', brand: 'Ashirvad', sizeSpec: '25 mm (1") × 3 m', baseUnit: 'length',
      packConversions: [{ unit: 'bundle', toBaseFactor: 10, label: 'bundle (10 lengths)' }],
      rate: 285, costRate: 222, taxPercent: 18, reorderPoint: 75, binHint: 'YARD-P1', hsnCode: '3917', status: 'active', createdAt: daysAgo(75), updatedAt: daysAgo(4),
    },
    {
      id: 'prd_9', refId: 'PRD-1009', sku: 'PLM-FIN-4IN', name: 'UPVC SWR Drainage Pipe Type B', category: 'Plumbing & UPVC', brand: 'Finolex', sizeSpec: '110 mm (4") × 3 m', baseUnit: 'length',
      packConversions: [{ unit: 'bundle', toBaseFactor: 4, label: 'bundle (4 lengths)' }],
      rate: 540, costRate: 438, taxPercent: 18, reorderPoint: 50, binHint: 'YARD-P3', hsnCode: '3917', status: 'active', createdAt: daysAgo(70), updatedAt: daysAgo(7),
    },
    {
      id: 'prd_10', refId: 'PRD-1010', sku: 'PNT-DRF-20L', name: 'LW+ Integral Waterproofing Compound', category: 'Paints & Waterproofing', brand: 'Dr. Fixit', sizeSpec: '20 Ltr Drum', baseUnit: 'ltr',
      packConversions: [{ unit: 'drum', toBaseFactor: 20, label: 'drum (20 ltr)' }, { unit: 'can', toBaseFactor: 5, label: 'can (5 ltr)' }],
      rate: 168, costRate: 132, taxPercent: 18, reorderPoint: 100, binHint: 'RACK-C2', hsnCode: '3824', status: 'active', createdAt: daysAgo(68), updatedAt: daysAgo(2),
    },
    {
      id: 'prd_11', refId: 'PRD-1011', sku: 'PNT-ASI-APR', name: 'Apex Ultima Exterior Emulsion', category: 'Paints & Waterproofing', brand: 'Asian Paints', sizeSpec: '20 Ltr Bucket (White)', baseUnit: 'ltr',
      packConversions: [{ unit: 'bucket', toBaseFactor: 20, label: 'bucket (20 ltr)' }],
      rate: 315, costRate: 256, taxPercent: 18, reorderPoint: 80, binHint: 'RACK-C5', hsnCode: '3209', status: 'active', createdAt: daysAgo(65), updatedAt: daysAgo(3),
    },
    {
      id: 'prd_12', refId: 'PRD-1012', sku: 'PLY-CEN-18M', name: 'Century Sainik 710 Marine Plywood', category: 'Plywood & Boards', brand: 'CenturyPly', sizeSpec: '18 mm × 8 ft × 4 ft', baseUnit: 'pcs',
      packConversions: [{ unit: 'stack', toBaseFactor: 20, label: 'stack (20 sheets)' }],
      rate: 2890, costRate: 2380, taxPercent: 18, reorderPoint: 35, binHint: 'BAY-W1', hsnCode: '4412', status: 'active', createdAt: daysAgo(62), updatedAt: daysAgo(1),
    },
    {
      id: 'prd_13', refId: 'PRD-1013', sku: 'TLS-BOS-4AG', name: 'GWS 600 Angle Grinder 670W', category: 'Power Tools & Safety', brand: 'Bosch', sizeSpec: '100 mm (4") 11000 RPM', baseUnit: 'pcs',
      packConversions: [{ unit: 'carton', toBaseFactor: 6, label: 'carton (6 pcs)' }],
      rate: 2650, costRate: 2140, taxPercent: 18, reorderPoint: 15, binHint: 'LOCK-T1', hsnCode: '8467', status: 'active', createdAt: daysAgo(60), updatedAt: daysAgo(4),
    },
    {
      id: 'prd_14', refId: 'PRD-1014', sku: 'TLS-3M-HLMT', name: 'Industrial Safety Helmet (Yellow)', category: 'Power Tools & Safety', brand: 'Karam', sizeSpec: 'PN521 Ratchet Type', baseUnit: 'pcs',
      packConversions: [{ unit: 'box', toBaseFactor: 25, label: 'box (25 pcs)' }],
      rate: 245, costRate: 175, taxPercent: 12, reorderPoint: 60, binHint: 'RACK-T4', hsnCode: '6506', status: 'active', createdAt: daysAgo(58), updatedAt: daysAgo(9),
    },
    {
      id: 'prd_15', refId: 'PRD-1015', sku: 'BIND-WIR-18G', name: 'GI Binding Wire (Annealed)', category: 'Steel & TMT', brand: 'Kalyani', sizeSpec: '18 Gauge Coil', baseUnit: 'kg',
      packConversions: [{ unit: 'coil', toBaseFactor: 25, label: 'coil (25 kg)' }],
      rate: 92, costRate: 74, taxPercent: 18, reorderPoint: 200, binHint: 'YARD-S5', hsnCode: '7217', status: 'active', createdAt: daysAgo(55), updatedAt: daysAgo(2),
    },
    {
      id: 'prd_16', refId: 'PRD-1016', sku: 'CEM-JK-WTP', name: 'JK Wall Putty White', category: 'Paints & Waterproofing', brand: 'JK Cement', sizeSpec: '40 kg Bag', baseUnit: 'bag',
      packConversions: [{ unit: 'kg', toBaseFactor: 0.025, label: 'kg (40 kg = 1 bag)' }],
      rate: 840, costRate: 695, taxPercent: 18, reorderPoint: 45, binHint: 'BAY-A3', hsnCode: '3214', status: 'active', createdAt: daysAgo(50), updatedAt: daysAgo(6),
    },
  ];

  const rawStocks: Array<{
    id: string; refId: string; productId: string; branchId: string; bin: string; lot: string;
    onHand: number; reserved: number; damaged: number; soldTotal: number; reason: string; updatedDays: number;
  }> = [
    { id: 'stk_1', refId: 'STK-2001', productId: 'prd_1', branchId: 'br_chn', bin: 'BAY-A1', lot: 'LOT-RM2612', onHand: 340, reserved: 60, damaged: 4, soldTotal: 520, reason: 'Sales dispatch issue', updatedDays: 1 },
    { id: 'stk_2', refId: 'STK-2002', productId: 'prd_1', branchId: 'br_cbe', bin: 'BAY-A2', lot: 'LOT-RM2611', onHand: 82, reserved: 20, damaged: 0, soldTotal: 290, reason: 'Low stock after contractor pickup', updatedDays: 2 },
    { id: 'stk_3', refId: 'STK-2003', productId: 'prd_2', branchId: 'br_chn', bin: 'YARD-S2', lot: 'LOT-TT12A', onHand: 185, reserved: 40, damaged: 0, soldTotal: 410, reason: 'Quote reservation', updatedDays: 1 },
    { id: 'stk_4', refId: 'STK-2004', productId: 'prd_3', branchId: 'br_chn', bin: 'YARD-S3', lot: 'LOT-TT16B', onHand: 44, reserved: 15, damaged: 0, soldTotal: 215, reason: 'Site delivery issued', updatedDays: 3 },
    { id: 'stk_5', refId: 'STK-2005', productId: 'prd_4', branchId: 'br_chn', bin: 'RACK-F4', lot: 'LOT-FS88', onHand: 950, reserved: 100, damaged: 12, soldTotal: 1420, reason: 'Goods receipt posted', updatedDays: 4 },
    { id: 'stk_6', refId: 'STK-2006', productId: 'prd_5', branchId: 'br_cbe', bin: 'RACK-F2', lot: 'LOT-UN38', onHand: 28, reserved: 5, damaged: 1, soldTotal: 112, reason: 'Cycle count variance', updatedDays: 5 },
    { id: 'stk_7', refId: 'STK-2007', productId: 'prd_6', branchId: 'br_chn', bin: 'RACK-E1', lot: 'LOT-PC25', onHand: 18, reserved: 6, damaged: 0, soldTotal: 96, reason: 'Invoice issue', updatedDays: 1 },
    { id: 'stk_8', refId: 'STK-2008', productId: 'prd_7', branchId: 'br_mdu', bin: 'BAY-E4', lot: 'LOT-SP25', onHand: 420, reserved: 50, damaged: 6, soldTotal: 680, reason: 'Transfer received', updatedDays: 2 },
    { id: 'stk_9', refId: 'STK-2009', productId: 'prd_8', branchId: 'br_chn', bin: 'YARD-P1', lot: 'LOT-AS01', onHand: 64, reserved: 10, damaged: 2, soldTotal: 185, reason: 'Damaged pipe quarantined', updatedDays: 2 },
    { id: 'stk_10', refId: 'STK-2010', productId: 'prd_9', branchId: 'br_cbe', bin: 'YARD-P3', lot: 'LOT-FN04', onHand: 0, reserved: 0, damaged: 0, soldTotal: 140, reason: 'Stock exhausted — PO ordered', updatedDays: 1 },
    { id: 'stk_11', refId: 'STK-2011', productId: 'prd_10', branchId: 'br_chn', bin: 'RACK-C2', lot: 'LOT-DF20', onHand: 240, reserved: 40, damaged: 0, soldTotal: 320, reason: 'Goods receipt posted', updatedDays: 3 },
    { id: 'stk_12', refId: 'STK-2012', productId: 'prd_11', branchId: 'br_mdu', bin: 'RACK-C5', lot: 'LOT-AP99', onHand: 60, reserved: 20, damaged: 0, soldTotal: 140, reason: 'Site reservation', updatedDays: 2 },
    { id: 'stk_13', refId: 'STK-2013', productId: 'prd_12', branchId: 'br_chn', bin: 'BAY-W1', lot: 'LOT-CP18', onHand: 72, reserved: 12, damaged: 2, soldTotal: 158, reason: 'Returned sheets inspected', updatedDays: 1 },
    { id: 'stk_14', refId: 'STK-2014', productId: 'prd_13', branchId: 'br_chn', bin: 'LOCK-T1', lot: 'LOT-BS04', onHand: 9, reserved: 2, damaged: 0, soldTotal: 41, reason: 'Low stock warning', updatedDays: 2 },
    { id: 'stk_15', refId: 'STK-2015', productId: 'prd_14', branchId: 'br_mdu', bin: 'RACK-T4', lot: 'LOT-KR21', onHand: 265, reserved: 0, damaged: 0, soldTotal: 190, reason: 'Opening stock onboarding', updatedDays: 7 },
    { id: 'stk_16', refId: 'STK-2016', productId: 'prd_15', branchId: 'br_chn', bin: 'YARD-S5', lot: 'LOT-KY18', onHand: 520, reserved: 75, damaged: 0, soldTotal: 890, reason: 'Bulk contractor dispatch', updatedDays: 2 },
    { id: 'stk_17', refId: 'STK-2017', productId: 'prd_16', branchId: 'br_cbe', bin: 'BAY-A3', lot: 'LOT-JK40', onHand: 18, reserved: 10, damaged: 2, soldTotal: 145, reason: 'Moisture damage quarantine', updatedDays: 1 },
    { id: 'stk_18', refId: 'STK-2018', productId: 'prd_2', branchId: 'br_cbe', bin: 'YARD-S1', lot: 'LOT-TT12C', onHand: 110, reserved: 0, damaged: 0, soldTotal: 180, reason: 'Branch transfer in', updatedDays: 6 },
  ];

  const productMap = new Map(products.map((p) => [p.id, p]));
  const stocks: WarehouseStock[] = rawStocks.map((s) => {
    const p = productMap.get(s.productId)!;
    const avail = getAvailableQty(s);
    const status = computeStockStatus(avail, p.reorderPoint, 4);
    return {
      id: s.id,
      refId: s.refId,
      productId: s.productId,
      branchId: s.branchId,
      bin: s.bin,
      lot: s.lot,
      onHand: s.onHand,
      reserved: s.reserved,
      damaged: s.damaged,
      soldTotal: s.soldTotal,
      status,
      lastMovementType: s.onHand === 0 ? 'sale_issue' : s.damaged > 0 ? 'return_damaged' : 'purchase_receive',
      lastMovementReason: s.reason,
      updatedAt: daysAgo(s.updatedDays, 14, 15),
    };
  });

  const movements: StockMovement[] = [
    {
      id: 'mov_1', refId: 'MOV-9001', productId: 'prd_1', branchId: 'br_chn', stockId: 'stk_1', bin: 'BAY-A1', lot: 'LOT-RM2612',
      type: 'purchase_receive', quantity: 200, reservedDelta: 0, damagedDelta: 0, soldDelta: 0, unit: 'bag',
      reason: 'Received against PO-6001', referenceDocId: 'po_1', referenceDocRef: 'PO-6001', performedBy: 'Murugesan K.', createdAt: daysAgo(14),
    },
    {
      id: 'mov_2', refId: 'MOV-9002', productId: 'prd_2', branchId: 'br_chn', stockId: 'stk_3', bin: 'YARD-S2', lot: 'LOT-TT12A',
      type: 'sale_issue', quantity: -40, reservedDelta: 0, damagedDelta: 0, soldDelta: 40, unit: 'length',
      reason: 'Issued for INV-4001', referenceDocId: 'qo_1', referenceDocRef: 'INV-4001', performedBy: 'Divya Krishnan', createdAt: daysAgo(11),
    },
    {
      id: 'mov_3', refId: 'MOV-9003', productId: 'prd_12', branchId: 'br_chn', stockId: 'stk_13', bin: 'BAY-W1', lot: 'LOT-CP18',
      type: 'return_damaged', quantity: 2, reservedDelta: 0, damagedDelta: 2, soldDelta: -2, unit: 'pcs',
      reason: 'Edge-chipped sheets returned from Velachery site', referenceDocId: 'dr_6', referenceDocRef: 'RET-7006', performedBy: 'Murugesan K.', createdAt: daysAgo(3),
    },
    {
      id: 'mov_4', refId: 'MOV-9004', productId: 'prd_2', branchId: 'br_chn', stockId: 'stk_3', bin: 'YARD-S2', lot: 'LOT-TT12A',
      type: 'sale_reserve', quantity: 0, reservedDelta: 40, damagedDelta: 0, soldDelta: 0, unit: 'length',
      reason: 'Reserved for approved quote QTE-4008', referenceDocId: 'qo_8', referenceDocRef: 'QTE-4008', performedBy: 'Prakash Venkat', createdAt: daysAgo(2),
    },
    {
      id: 'mov_5', refId: 'MOV-9005', productId: 'prd_16', branchId: 'br_cbe', stockId: 'stk_17', bin: 'BAY-A3', lot: 'LOT-JK40',
      type: 'damage_writeoff', quantity: 0, reservedDelta: 0, damagedDelta: 2, soldDelta: 0, unit: 'bag',
      reason: 'Moisture damage quarantine during inspection', performedBy: 'Meenakshi Raman', createdAt: daysAgo(1),
    },
    {
      id: 'mov_6', refId: 'MOV-9006', productId: 'prd_10', branchId: 'br_chn', stockId: 'stk_11', bin: 'RACK-C2', lot: 'LOT-DF20',
      type: 'purchase_receive', quantity: 120, reservedDelta: 0, damagedDelta: 0, soldDelta: 0, unit: 'ltr',
      reason: 'Partial receipt against PO-6004', referenceDocId: 'po_4', referenceDocRef: 'PO-6004', performedBy: 'Murugesan K.', createdAt: daysAgo(4),
    },
    {
      id: 'mov_7', refId: 'MOV-9007', productId: 'prd_2', branchId: 'br_cbe', stockId: 'stk_18', bin: 'YARD-S1', lot: 'LOT-TT12C',
      type: 'transfer_in', quantity: 40, reservedDelta: 0, damagedDelta: 0, soldDelta: 0, unit: 'length',
      reason: 'Branch rebalance transfer from Guindy Main Yard', performedBy: 'Karthik Sundaram', createdAt: daysAgo(6),
    },
    {
      id: 'mov_8', refId: 'MOV-9008', productId: 'prd_1', branchId: 'br_chn', stockId: 'stk_1', bin: 'BAY-A1', lot: 'LOT-RM2612',
      type: 'sale_reserve', quantity: 0, reservedDelta: 60, damagedDelta: 0, soldDelta: 0, unit: 'bag',
      reason: 'Reserved for QTE-4008 bulk foundation order', referenceDocId: 'qo_8', referenceDocRef: 'QTE-4008', performedBy: 'Prakash Venkat', createdAt: daysAgo(2),
    },
  ];

  const contractors: ContractorAccount[] = [
    {
      id: 'ctr_1', refId: 'CTR-3001', firm: 'Kaveri Infra & Builders Pvt Ltd', contactPerson: 'Raghavan Iyengar', phone: '+91 98402 61120', email: 'raghavan@kaveriinfra.demo', gstin: '33AAACK4921M1Z2',
      projectReference: 'PRJ-OMR-Skyline Tower B', siteAddress: 'Plot 14, OMR IT Expressway, Sholinganallur, Chennai', branchId: 'br_chn',
      creditLimit: 500000, paymentTerms: 'Net 30 days from invoice date', outstanding: 0, status: 'active', createdAt: daysAgo(140), updatedAt: daysAgo(1),
    },
    {
      id: 'ctr_2', refId: 'CTR-3002', firm: 'Chola Structural Projects', contactPerson: 'Saravanan Pillai', phone: '+91 98422 72019', email: 'saravanan@cholaprojects.demo', gstin: '33AABCC7812E1Z5',
      projectReference: 'PRJ-CBE-Textile Park Annex', siteAddress: 'SF 41, Kalapatti Industrial Zone, Coimbatore', branchId: 'br_cbe',
      creditLimit: 300000, paymentTerms: '50% advance, balance Net 15 days', outstanding: 0, status: 'warning', createdAt: daysAgo(110), updatedAt: daysAgo(2),
    },
    {
      id: 'ctr_3', refId: 'CTR-3003', firm: 'Thamirabarani Civil Works', contactPerson: 'Muthuvel Raj', phone: '+91 98421 88410', email: 'muthuvel@thamiracivil.demo', gstin: '33AADCT3021R1Z9',
      projectReference: 'PRJ-MDU-Civic Complex Phase 2', siteAddress: 'Bypass Road Junction, Madurai', branchId: 'br_mdu',
      creditLimit: 250000, paymentTerms: 'Net 21 days, cheque on delivery acceptable', outstanding: 0, status: 'active', createdAt: daysAgo(105), updatedAt: daysAgo(3),
    },
    {
      id: 'ctr_4', refId: 'CTR-3004', firm: 'Pallava Homes & Interiors', contactPerson: 'Lakshmi Narayanan', phone: '+91 98409 44123', email: 'lakshmi@pallavahomes.demo', gstin: '33ABECP9910K1Z1',
      projectReference: 'PRJ-VEL-Greenwood Villas', siteAddress: '27 Velachery Main Rd, Chennai', branchId: 'br_chn',
      creditLimit: 200000, paymentTerms: 'Net 15 days', outstanding: 0, status: 'credit_hold', createdAt: daysAgo(98), updatedAt: daysAgo(1),
    },
    {
      id: 'ctr_5', refId: 'CTR-3005', firm: 'Kongu Electricals & MEP', contactPerson: 'Balamurugan S.', phone: '+91 98430 55210', email: 'bala@kongumep.demo', gstin: '33AACCK2144D1Z4',
      projectReference: 'PRJ-CBE-Hospital Wing C', siteAddress: 'Trichy Road, Ramanathapuram, Coimbatore', branchId: 'br_cbe',
      creditLimit: 350000, paymentTerms: 'Net 30 days', outstanding: 0, status: 'active', createdAt: daysAgo(88), updatedAt: daysAgo(4),
    },
    {
      id: 'ctr_6', refId: 'CTR-3006', firm: 'Vaigai Plumbing Contractors', contactPerson: 'Ilangovan T.', phone: '+91 98421 19044', email: 'ilangovan@vaigaiplumb.demo', gstin: '33AAEFV6512B1Z8',
      projectReference: 'PRJ-MDU-Lakeview Apartments', siteAddress: 'Alagar Kovil Road, Madurai', branchId: 'br_mdu',
      creditLimit: 180000, paymentTerms: 'Net 15 days', outstanding: 0, status: 'active', createdAt: daysAgo(76), updatedAt: daysAgo(6),
    },
    {
      id: 'ctr_7', refId: 'CTR-3007', firm: 'Coromandel Roofing & Steel', contactPerson: 'Vijayaraghavan P.', phone: '+91 98404 99120', email: 'vijay@coromandelroof.demo', gstin: '33AABCC1099J1Z3',
      projectReference: 'PRJ-AMB-Logistics Shed 4', siteAddress: 'Ambattur Industrial Estate, Chennai', branchId: 'br_chn',
      creditLimit: 450000, paymentTerms: 'Net 30 days with PO copy', outstanding: 0, status: 'active', createdAt: daysAgo(65), updatedAt: daysAgo(2),
    },
    {
      id: 'ctr_8', refId: 'CTR-3008', firm: 'Noyyal Renovation Studio', contactPerson: 'Gayathri Mohan', phone: '+91 98422 61209', email: 'gayathri@noyyalstudio.demo', gstin: '33AAHCN7731A1Z7',
      projectReference: 'PRJ-CBE-RS Puram Boutique', siteAddress: 'DB Road, RS Puram, Coimbatore', branchId: 'br_cbe',
      creditLimit: 150000, paymentTerms: 'Immediate on delivery / Net 7 days', outstanding: 0, status: 'active', createdAt: daysAgo(52), updatedAt: daysAgo(5),
    },
  ];

  const makeOrder = (opts: {
    id: string; refId: string; quoteRefId?: string; kind: 'quote' | 'invoice'; branchId: string;
    contractorId?: string; customerName: string; customerPhone?: string; projectSite?: string;
    status: QuoteOrder['status']; items: Array<{ prdId: string; unit: string; qty: number }>;
    discount?: number; deliveryFee?: number; paidAmount?: number; paymentMethod?: 'cash' | 'upi' | 'bank_transfer' | 'cheque';
    stockReserved?: boolean; stockIssued?: boolean; daysAgoVal: number; assignedTo: string; notes?: string;
  }): QuoteOrder => {
    const lineItems = opts.items.map((it, idx) =>
      computeLineItem({
        id: `${opts.id}_li_${idx + 1}`,
        product: productMap.get(it.prdId)!,
        unit: it.unit,
        qty: it.qty,
      })
    );
    const totals = computeOrderTotals({
      lineItems,
      discount: opts.discount ?? 0,
      deliveryFee: opts.deliveryFee ?? 0,
    });
    const paidAmount = roundCurrency(opts.paidAmount ?? 0);
    const payments =
      paidAmount > 0
        ? [
            {
              id: `${opts.id}_pay_1`,
              refId: `PAY-${opts.refId.replace(/\D/g, '')}`,
              date: daysAgo(Math.max(0, opts.daysAgoVal - 1), 15, 20),
              amount: paidAmount,
              method: opts.paymentMethod ?? 'bank_transfer',
              reference: `DEMO-UTR-${opts.refId.replace(/\D/g, '')}`,
              note: 'Demo payment recorded locally',
              recordedBy: opts.assignedTo,
            },
          ]
        : [];
    return {
      id: opts.id,
      refId: opts.refId,
      quoteRefId: opts.quoteRefId,
      kind: opts.kind,
      branchId: opts.branchId,
      contractorId: opts.contractorId,
      customerName: opts.customerName,
      customerPhone: opts.customerPhone,
      projectSite: opts.projectSite,
      status: opts.status,
      lineItems,
      ...totals,
      paidAmount,
      payments,
      stockReserved: Boolean(opts.stockReserved),
      stockIssued: Boolean(opts.stockIssued),
      reservedBranchId: opts.stockReserved ? opts.branchId : undefined,
      issueDate: daysAgo(opts.daysAgoVal, 11, 0),
      validUntil: opts.kind === 'quote' ? daysFromNow(14) : undefined,
      dueDate: opts.kind === 'invoice' ? daysFromNow(20 - opts.daysAgoVal) : undefined,
      notes: opts.notes,
      assignedTo: opts.assignedTo,
      createdAt: daysAgo(opts.daysAgoVal, 10, 45),
      updatedAt: daysAgo(Math.max(0, opts.daysAgoVal - 1), 16, 10),
    };
  };

  const quotesOrders: QuoteOrder[] = [
    makeOrder({
      id: 'qo_1', refId: 'INV-4001', quoteRefId: 'QTE-3981', kind: 'invoice', branchId: 'br_chn',
      contractorId: 'ctr_1', customerName: 'Kaveri Infra & Builders Pvt Ltd', projectSite: 'OMR Skyline Tower B',
      status: 'partially_paid', items: [{ prdId: 'prd_1', unit: 'bag', qty: 160 }, { prdId: 'prd_2', unit: 'bundle', qty: 10 }, { prdId: 'prd_15', unit: 'coil', qty: 4 }],
      discount: 2500, deliveryFee: 1800, paidAmount: 95000, paymentMethod: 'bank_transfer', stockIssued: true, daysAgoVal: 18, assignedTo: 'Divya Krishnan',
    }),
    makeOrder({
      id: 'qo_2', refId: 'INV-4002', quoteRefId: 'QTE-3985', kind: 'invoice', branchId: 'br_cbe',
      contractorId: 'ctr_2', customerName: 'Chola Structural Projects', projectSite: 'Kalapatti Textile Park Annex',
      status: 'partially_paid', items: [{ prdId: 'prd_2', unit: 'bundle', qty: 20 }, { prdId: 'prd_3', unit: 'bundle', qty: 16 }, { prdId: 'prd_1', unit: 'bag', qty: 120 }],
      discount: 4000, deliveryFee: 2400, paidAmount: 65000, paymentMethod: 'bank_transfer', stockIssued: true, daysAgoVal: 15, assignedTo: 'Prakash Venkat',
    }),
    makeOrder({
      id: 'qo_3', refId: 'INV-4003', kind: 'invoice', branchId: 'br_chn',
      contractorId: 'ctr_4', customerName: 'Pallava Homes & Interiors', projectSite: 'Velachery Greenwood Villas',
      status: 'invoiced', items: [{ prdId: 'prd_12', unit: 'pcs', qty: 45 }, { prdId: 'prd_6', unit: 'box', qty: 18 }, { prdId: 'prd_5', unit: 'box', qty: 12 }],
      discount: 1500, deliveryFee: 1200, paidAmount: 0, stockIssued: true, daysAgoVal: 12, assignedTo: 'Divya Krishnan', notes: 'Credit hold triggered — follow up before next dispatch',
    }),
    makeOrder({
      id: 'qo_4', refId: 'INV-4004', kind: 'invoice', branchId: 'br_mdu',
      contractorId: 'ctr_3', customerName: 'Thamirabarani Civil Works', projectSite: 'Civic Complex Phase 2',
      status: 'paid', items: [{ prdId: 'prd_7', unit: 'bundle', qty: 8 }, { prdId: 'prd_14', unit: 'box', qty: 4 }],
      discount: 0, deliveryFee: 600, paidAmount: 29486, paymentMethod: 'upi', stockIssued: true, daysAgoVal: 10, assignedTo: 'Anitha Balasubramanian',
    }),
    makeOrder({
      id: 'qo_5', refId: 'INV-4005', kind: 'invoice', branchId: 'br_chn',
      customerName: 'Walk-in Counter — Selvam M.', customerPhone: '+91 97901 23411',
      status: 'paid', items: [{ prdId: 'prd_13', unit: 'pcs', qty: 2 }, { prdId: 'prd_4', unit: 'box', qty: 2 }],
      discount: 100, deliveryFee: 0, paidAmount: 9440, paymentMethod: 'cash', stockIssued: true, daysAgoVal: 8, assignedTo: 'Divya Krishnan',
    }),
    makeOrder({
      id: 'qo_6', refId: 'INV-4006', kind: 'invoice', branchId: 'br_chn',
      contractorId: 'ctr_7', customerName: 'Coromandel Roofing & Steel', projectSite: 'Ambattur Logistics Shed 4',
      status: 'partially_paid', items: [{ prdId: 'prd_3', unit: 'bundle', qty: 10 }, { prdId: 'prd_4', unit: 'box', qty: 6 }, { prdId: 'prd_10', unit: 'drum', qty: 6 }],
      discount: 1200, deliveryFee: 1500, paidAmount: 60000, paymentMethod: 'bank_transfer', stockIssued: true, daysAgoVal: 6, assignedTo: 'Aravind Narayanan',
    }),
    makeOrder({
      id: 'qo_7', refId: 'INV-4007', kind: 'invoice', branchId: 'br_cbe',
      contractorId: 'ctr_5', customerName: 'Kongu Electricals & MEP', projectSite: 'Hospital Wing C',
      status: 'invoiced', items: [{ prdId: 'prd_6', unit: 'box', qty: 14 }, { prdId: 'prd_7', unit: 'bundle', qty: 6 }],
      discount: 800, deliveryFee: 750, paidAmount: 0, stockIssued: true, daysAgoVal: 4, assignedTo: 'Prakash Venkat',
    }),
    makeOrder({
      id: 'qo_8', refId: 'QTE-4008', kind: 'quote', branchId: 'br_chn',
      contractorId: 'ctr_1', customerName: 'Kaveri Infra & Builders Pvt Ltd', projectSite: 'OMR Skyline Tower B — Foundation Lot',
      status: 'reserved', items: [{ prdId: 'prd_1', unit: 'bag', qty: 60 }, { prdId: 'prd_2', unit: 'bundle', qty: 5 }],
      discount: 1000, deliveryFee: 1200, stockReserved: true, daysAgoVal: 2, assignedTo: 'Prakash Venkat', notes: 'Stock reserved at Guindy yard. Ready to invoice.',
    }),
    makeOrder({
      id: 'qo_9', refId: 'QTE-4009', kind: 'quote', branchId: 'br_mdu',
      contractorId: 'ctr_6', customerName: 'Vaigai Plumbing Contractors', projectSite: 'Lakeview Apartments Block A',
      status: 'approved', items: [{ prdId: 'prd_8', unit: 'bundle', qty: 4 }, { prdId: 'prd_9', unit: 'bundle', qty: 5 }],
      discount: 500, deliveryFee: 900, daysAgoVal: 2, assignedTo: 'Anitha Balasubramanian', notes: 'Approved by owner; awaiting stock reservation.',
    }),
    makeOrder({
      id: 'qo_10', refId: 'QTE-4010', kind: 'quote', branchId: 'br_cbe',
      contractorId: 'ctr_8', customerName: 'Noyyal Renovation Studio', projectSite: 'RS Puram Boutique',
      status: 'pending_approval', items: [{ prdId: 'prd_11', unit: 'bucket', qty: 4 }, { prdId: 'prd_16', unit: 'bag', qty: 18 }, { prdId: 'prd_12', unit: 'pcs', qty: 10 }],
      discount: 2000, deliveryFee: 700, daysAgoVal: 1, assignedTo: 'Prakash Venkat', notes: 'Discount > 2% pending owner approval.',
    }),
    makeOrder({
      id: 'qo_11', refId: 'QTE-4011', kind: 'quote', branchId: 'br_chn',
      customerName: 'Walk-in Contractor — Kumaravel', customerPhone: '+91 98407 88120',
      status: 'draft', items: [{ prdId: 'prd_10', unit: 'can', qty: 6 }, { prdId: 'prd_1', unit: 'bag', qty: 20 }],
      discount: 0, deliveryFee: 400, daysAgoVal: 0, assignedTo: 'Divya Krishnan',
    }),
    makeOrder({
      id: 'qo_12', refId: 'QTE-4012', kind: 'quote', branchId: 'br_mdu',
      contractorId: 'ctr_3', customerName: 'Thamirabarani Civil Works', projectSite: 'Civic Complex Phase 2',
      status: 'cancelled', items: [{ prdId: 'prd_15', unit: 'coil', qty: 3 }],
      discount: 0, deliveryFee: 300, daysAgoVal: 9, assignedTo: 'Anitha Balasubramanian', notes: 'Superseded by consolidated site order.',
    }),
  ];

  // Recompute exact contractor outstanding balances from posted invoices
  for (const ctr of contractors) {
    const due = quotesOrders
      .filter(
        (qo) =>
          qo.contractorId === ctr.id &&
          qo.kind === 'invoice' &&
          !['cancelled', 'reversed', 'draft'].includes(qo.status)
      )
      .reduce((sum, inv) => sum + Math.max(0, inv.grandTotal - inv.paidAmount), 0);
    ctr.outstanding = roundCurrency(due);
    const pct = ctr.creditLimit > 0 ? (ctr.outstanding / ctr.creditLimit) * 100 : 0;
    if (pct >= 100) ctr.status = 'credit_hold';
    else if (pct >= 80) ctr.status = 'warning';
    else ctr.status = 'active';
  }

  const suppliers: Supplier[] = [
    { id: 'sup_1', refId: 'SUP-5001', name: 'Ramco Cements Direct Depot', contactPerson: 'Subramanian V.', phone: '+91 44 2811 9040', email: 'dispatch@ramcodepot.demo', city: 'Chennai', gstin: '33AAACR1234F1Z2', paymentTerms: 'Net 15 days', status: 'active' },
    { id: 'sup_2', refId: 'SUP-5002', name: 'Southern Steel Agencies (Tata)', contactPerson: 'Natarajan K.', phone: '+91 44 2522 6610', email: 'orders@southernsteel.demo', city: 'Chennai', gstin: '33AABCS8821K1Z5', paymentTerms: 'Net 21 days', status: 'active' },
    { id: 'sup_3', refId: 'SUP-5003', name: 'Kovai Fasteners & Tools', contactPerson: 'Rajeshwari S.', phone: '+91 422 239 4412', email: 'sales@kovaifasteners.demo', city: 'Coimbatore', gstin: '33AADCK4410L1Z1', paymentTerms: 'Net 30 days', status: 'active' },
    { id: 'sup_4', refId: 'SUP-5004', name: 'TN Pipes & Sanitary Hub', contactPerson: 'Manikandan R.', phone: '+91 452 234 9981', email: 'billing@tnpipes.demo', city: 'Madurai', gstin: '33AAECT5531P1Z9', paymentTerms: 'Net 15 days', status: 'active' },
    { id: 'sup_5', refId: 'SUP-5005', name: 'Deccan Coatings & Chemicals', contactPerson: 'Deepak Nair', phone: '+91 44 2499 3310', email: 'po@deccancoatings.demo', city: 'Chennai', gstin: '33AABFD9980Q1Z4', paymentTerms: 'Net 30 days', status: 'active' },
    { id: 'sup_6', refId: 'SUP-5006', name: 'Malabar Timber & Boards', contactPerson: 'Joseph George', phone: '+91 422 245 7710', email: 'timber@malabarboards.demo', city: 'Coimbatore', gstin: '33AAECM3201N1Z6', paymentTerms: 'Net 21 days', status: 'active' },
  ];

  const makePO = (opts: {
    id: string; refId: string; branchId: string; supplierId: string; expectedInDays: number;
    status: PurchaseOrder['status']; items: Array<{ prdId: string; unit: string; ordered: number; received: number }>;
    paidAmount: number; dueInDays: number; daysAgoVal: number; notes?: string;
  }): PurchaseOrder => {
    const sup = suppliers.find((s) => s.id === opts.supplierId)!;
    const lineItems = opts.items.map((it, idx) => {
      const p = productMap.get(it.prdId)!;
      const conv = p.packConversions.find((c) => c.unit === it.unit)?.toBaseFactor ?? 1;
      const unitCost = roundCurrency(p.costRate * conv);
      const lineTotal = roundCurrency(it.ordered * unitCost * (1 + p.taxPercent / 100));
      return {
        id: `${opts.id}_li_${idx + 1}`,
        productId: p.id, sku: p.sku, productName: p.name, unit: it.unit, conversionFactor: conv,
        orderedQty: it.ordered, receivedQty: it.received, unitCost, taxPercent: p.taxPercent, lineTotal,
      };
    });
    const subtotal = roundCurrency(lineItems.reduce((s, li) => s + li.orderedQty * li.unitCost, 0));
    const taxTotal = roundCurrency(lineItems.reduce((s, li) => s + li.orderedQty * li.unitCost * (li.taxPercent / 100), 0));
    return {
      id: opts.id, refId: opts.refId, branchId: opts.branchId, supplierId: sup.id, supplierName: sup.name,
      expectedDate: opts.expectedInDays >= 0 ? daysFromNow(opts.expectedInDays) : daysAgo(-opts.expectedInDays),
      lineItems, subtotal, taxTotal, totalCost: roundCurrency(subtotal + taxTotal),
      paidAmount: opts.paidAmount, paymentDueDate: daysFromNow(opts.dueInDays),
      status: opts.status, notes: opts.notes, createdBy: 'Anitha Balasubramanian',
      createdAt: daysAgo(opts.daysAgoVal), updatedAt: daysAgo(Math.max(0, opts.daysAgoVal - 2)),
    };
  };

  const purchaseOrders: PurchaseOrder[] = [
    makePO({
      id: 'po_1', refId: 'PO-6001', branchId: 'br_chn', supplierId: 'sup_1', expectedInDays: -14, status: 'received',
      items: [{ prdId: 'prd_1', unit: 'bag', ordered: 200, received: 200 }], paidAmount: 87552, dueInDays: 1, daysAgoVal: 20,
    }),
    makePO({
      id: 'po_2', refId: 'PO-6002', branchId: 'br_cbe', supplierId: 'sup_4', expectedInDays: 2, status: 'ordered',
      items: [{ prdId: 'prd_9', unit: 'bundle', ordered: 20, received: 0 }, { prdId: 'prd_8', unit: 'bundle', ordered: 10, received: 0 }],
      paidAmount: 0, dueInDays: 17, daysAgoVal: 4, notes: 'Urgent replenishment — Coimbatore out of stock on 4" SWR pipe',
    }),
    makePO({
      id: 'po_3', refId: 'PO-6003', branchId: 'br_chn', supplierId: 'sup_2', expectedInDays: 4, status: 'ordered',
      items: [{ prdId: 'prd_3', unit: 'bundle', ordered: 15, received: 0 }, { prdId: 'prd_15', unit: 'coil', ordered: 10, received: 0 }],
      paidAmount: 40000, dueInDays: 25, daysAgoVal: 3,
    }),
    makePO({
      id: 'po_4', refId: 'PO-6004', branchId: 'br_chn', supplierId: 'sup_5', expectedInDays: -1, status: 'partially_received',
      items: [{ prdId: 'prd_10', unit: 'drum', ordered: 12, received: 6 }, { prdId: 'prd_16', unit: 'bag', ordered: 40, received: 20 }],
      paidAmount: 25000, dueInDays: 19, daysAgoVal: 8, notes: 'Balance 6 drums & 20 bags expected on next truck.',
    }),
    makePO({
      id: 'po_5', refId: 'PO-6005', branchId: 'br_cbe', supplierId: 'sup_3', expectedInDays: 5, status: 'partially_received',
      items: [{ prdId: 'prd_5', unit: 'box', ordered: 60, received: 25 }, { prdId: 'prd_13', unit: 'pcs', ordered: 12, received: 0 }],
      paidAmount: 0, dueInDays: 30, daysAgoVal: 6,
    }),
    makePO({
      id: 'po_6', refId: 'PO-6006', branchId: 'br_mdu', supplierId: 'sup_6', expectedInDays: 7, status: 'draft',
      items: [{ prdId: 'prd_12', unit: 'pcs', ordered: 30, received: 0 }],
      paidAmount: 0, dueInDays: 28, daysAgoVal: 1,
    }),
  ];

  const dispatchReturns: DispatchReturn[] = [
    {
      id: 'dr_1', refId: 'DSP-7001', kind: 'dispatch', branchId: 'br_chn', invoiceId: 'qo_1', invoiceRefId: 'INV-4001',
      customerName: 'Kaveri Infra & Builders Pvt Ltd', vehicle: 'TN-09-CL-4821 (Lorry)', driver: 'Velu S.', site: 'OMR Skyline Tower B',
      scheduledDate: daysAgo(16), proofNote: 'Signed delivery challan #DC-401 received by site engineer.',
      lineItems: [{ id: 'drli_1', productId: 'prd_1', sku: 'CEM-RAM-50', productName: 'Ramco Supergrade PPC Cement', unit: 'bag', conversionFactor: 1, qty: 160, returnedQty: 0, condition: 'good' }],
      condition: 'good', status: 'delivered', reconciledToStock: true, createdAt: daysAgo(17), updatedAt: daysAgo(16),
    },
    {
      id: 'dr_2', refId: 'DSP-7002', kind: 'dispatch', branchId: 'br_cbe', invoiceId: 'qo_2', invoiceRefId: 'INV-4002',
      customerName: 'Chola Structural Projects', vehicle: 'TN-37-BD-1190 (Flatbed)', driver: 'Periyasamy M.', site: 'Kalapatti Textile Park Annex',
      scheduledDate: daysFromNow(0), proofNote: 'Loaded at Peelamedu yard; awaiting departure gate pass.',
      lineItems: [{ id: 'drli_2', productId: 'prd_2', sku: 'TMT-TIS-12', productName: 'TISCON Fe550D TMT Bar', unit: 'bundle', conversionFactor: 8, qty: 20, returnedQty: 0, condition: 'good' }],
      condition: 'good', status: 'loaded', reconciledToStock: false, createdAt: daysAgo(2), updatedAt: daysAgo(0),
    },
    {
      id: 'dr_3', refId: 'DSP-7003', kind: 'dispatch', branchId: 'br_chn', invoiceId: 'qo_6', invoiceRefId: 'INV-4006',
      customerName: 'Coromandel Roofing & Steel', vehicle: 'TN-02-AH-9034 (Pickup)', driver: 'Ramesh K.', site: 'Ambattur Logistics Shed 4',
      scheduledDate: daysFromNow(0), proofNote: 'Left Guindy yard at 09:40 AM — ETA 12:15 PM.',
      lineItems: [{ id: 'drli_3', productId: 'prd_3', sku: 'TMT-TIS-16', productName: 'TISCON Fe550D TMT Bar', unit: 'bundle', conversionFactor: 5, qty: 10, returnedQty: 0, condition: 'good' }],
      condition: 'good', status: 'in_transit', reconciledToStock: false, createdAt: daysAgo(1), updatedAt: daysAgo(0),
    },
    {
      id: 'dr_4', refId: 'DSP-7004', kind: 'dispatch', branchId: 'br_cbe', invoiceId: 'qo_7', invoiceRefId: 'INV-4007',
      customerName: 'Kongu Electricals & MEP', vehicle: 'TN-38-CK-2214 (Van)', driver: 'Arulraj N.', site: 'Hospital Wing C',
      scheduledDate: daysFromNow(1), proofNote: 'Scheduled morning slot 08:30–10:30 AM.',
      lineItems: [{ id: 'drli_4', productId: 'prd_6', sku: 'ELC-POL-25W', productName: 'FRLS House Wiring Cable (Red)', unit: 'box', conversionFactor: 1, qty: 14, returnedQty: 0, condition: 'good' }],
      condition: 'good', status: 'scheduled', reconciledToStock: false, createdAt: daysAgo(1), updatedAt: daysAgo(1),
    },
    {
      id: 'dr_5', refId: 'DSP-7005', kind: 'dispatch', branchId: 'br_mdu', invoiceId: 'qo_4', invoiceRefId: 'INV-4004',
      customerName: 'Thamirabarani Civil Works', vehicle: 'TN-58-AE-5509 (Tempo)', driver: 'Pandian T.', site: 'Civic Complex Phase 2',
      scheduledDate: daysAgo(9), proofNote: 'Delivered and signed at site gate.',
      lineItems: [{ id: 'drli_5', productId: 'prd_7', sku: 'ELC-SUP-25C', productName: 'Heavy Duty PVC Conduit Pipe', unit: 'bundle', conversionFactor: 25, qty: 8, returnedQty: 0, condition: 'good' }],
      condition: 'good', status: 'delivered', reconciledToStock: true, createdAt: daysAgo(10), updatedAt: daysAgo(9),
    },
    {
      id: 'dr_6', refId: 'RET-7006', kind: 'return', branchId: 'br_chn', invoiceId: 'qo_3', invoiceRefId: 'INV-4003',
      customerName: 'Pallava Homes & Interiors', vehicle: 'TN-09-AT-6612 (Mini)', driver: 'Sathish B.', site: 'Velachery Greenwood Villas',
      scheduledDate: daysAgo(3), proofNote: '2 sheets edge-chipped during unloading; quarantined in BAY-W1.',
      lineItems: [{ id: 'drli_6', productId: 'prd_12', sku: 'PLY-CEN-18M', productName: 'Century Sainik 710 Marine Plywood', unit: 'pcs', conversionFactor: 1, qty: 45, returnedQty: 2, condition: 'damaged' }],
      condition: 'damaged', status: 'return_damaged', reconciledToStock: true, createdAt: daysAgo(4), updatedAt: daysAgo(3),
    },
    {
      id: 'dr_7', refId: 'RET-7007', kind: 'return', branchId: 'br_chn', invoiceId: 'qo_1', invoiceRefId: 'INV-4001',
      customerName: 'Kaveri Infra & Builders Pvt Ltd', vehicle: 'Site Return Pickup', driver: 'Velu S.', site: 'OMR Skyline Tower B',
      scheduledDate: daysFromNow(1), proofNote: '4 unopened bags excess cement requested for return inspection.',
      lineItems: [{ id: 'drli_7', productId: 'prd_1', sku: 'CEM-RAM-50', productName: 'Ramco Supergrade PPC Cement', unit: 'bag', conversionFactor: 1, qty: 160, returnedQty: 4, condition: 'good' }],
      condition: 'good', status: 'return_pending', reconciledToStock: false, createdAt: daysAgo(1), updatedAt: daysAgo(0),
    },
    {
      id: 'dr_8', refId: 'RET-7008', kind: 'return', branchId: 'br_mdu', invoiceId: 'qo_4', invoiceRefId: 'INV-4004',
      customerName: 'Thamirabarani Civil Works', vehicle: 'Counter Return', driver: 'Customer Drop', site: 'Civic Complex Phase 2',
      scheduledDate: daysAgo(5), proofNote: '1 box helmets returned sealed; accepted back into stock.',
      lineItems: [{ id: 'drli_8', productId: 'prd_14', sku: 'TLS-3M-HLMT', productName: 'Industrial Safety Helmet (Yellow)', unit: 'box', conversionFactor: 25, qty: 4, returnedQty: 1, condition: 'good' }],
      condition: 'good', status: 'return_accepted', reconciledToStock: true, createdAt: daysAgo(6), updatedAt: daysAgo(5),
    },
  ];

  const activities: ActivityLog[] = [
    { id: 'act_1', timestamp: daysAgo(0, 10, 45), actor: 'Aravind Narayanan', role: 'owner', module: 'dashboard', action: 'session_started', summary: 'Opened LEO HardwareHub default admin demo session.', tone: 'neutral' },
    { id: 'act_2', timestamp: daysAgo(0, 9, 40), actor: 'Ramesh K.', role: 'storekeeper', module: 'dispatch', action: 'in_transit', entityRef: 'DSP-7003', summary: 'Marked delivery DSP-7003 (INV-4006) in transit to Ambattur.', tone: 'warning' },
    { id: 'act_3', timestamp: daysAgo(1, 16, 15), actor: 'Meenakshi Raman', role: 'storekeeper', module: 'stock', action: 'damage_writeoff', entityRef: 'STK-2017', summary: 'Quarantined 2 moisture-damaged JK Wall Putty bags at Peelamedu.', tone: 'danger' },
    { id: 'act_4', timestamp: daysAgo(2, 14, 10), actor: 'Prakash Venkat', role: 'account_manager', module: 'sales', action: 'stock_reserved', entityRef: 'QTE-4008', summary: 'Reserved 60 cement bags & 5 TMT bundles for Kaveri Infra quote QTE-4008.', tone: 'success' },
    { id: 'act_5', timestamp: daysAgo(3, 12, 20), actor: 'Murugesan K.', role: 'storekeeper', module: 'dispatch', action: 'return_damaged', entityRef: 'RET-7006', summary: 'Reconciled 2 damaged CenturyPly sheets into quarantine stock.', tone: 'warning' },
    { id: 'act_6', timestamp: daysAgo(4, 11, 5), actor: 'Murugesan K.', role: 'storekeeper', module: 'purchasing', action: 'partial_receive', entityRef: 'PO-6004', summary: 'Received 6 drums Dr. Fixit & 20 bags Wall Putty against PO-6004.', tone: 'success' },
  ];

  const notifications: NotificationItem[] = [
    { id: 'ntf_1', title: 'Out of Stock Alert', message: 'UPVC SWR Drainage Pipe 110mm is out of stock at Peelamedu Depot. PO-6002 is in transit.', module: 'stock', targetPath: '/stock?status=out_of_stock', severity: 'danger', read: false, createdAt: daysAgo(1) },
    { id: 'ntf_2', title: 'Credit Warning / Hold', message: 'Pallava Homes & Interiors has reached credit hold status on INV-4003.', module: 'contractors', targetPath: '/contractors', severity: 'warning', read: false, createdAt: daysAgo(1) },
    { id: 'ntf_3', title: 'Quote Pending Approval', message: 'QTE-4010 (Noyyal Renovation Studio) requests owner approval for bulk discount.', module: 'sales', targetPath: '/sales', severity: 'info', read: false, createdAt: daysAgo(1) },
    { id: 'ntf_4', title: 'Return Inspection Pending', message: 'RET-7007 (4 cement bags from Kaveri Infra) awaits warehouse condition check.', module: 'dispatch', targetPath: '/dispatch', severity: 'warning', read: false, createdAt: daysAgo(0, 8, 30) },
  ];

  const settings: AppSettings = {
    business: {
      companyName: 'Legendary One',
      productName: 'LEO HardwareHub',
      tagline: 'Where Innovation Meets Excellence',
      gstin: '33AAACL1092H1Z8',
      address: '142 Mount Poonamallee Rd, Guindy Industrial Estate, Chennai - 600032, Tamil Nadu',
      phone: '+91 44 2250 4812',
      email: 'support@legendaryone.in',
      website: 'https://www.legendaryone.in',
      invoiceFooter: 'Thank you for your business. Demo document generated locally — not a statutory tax invoice.',
    },
    refFormats: {
      product: 'PRD',
      stock: 'STK',
      contractor: 'CTR',
      quote: 'QTE',
      invoice: 'INV',
      po: 'PO',
      dispatch: 'DSP',
      return: 'RET',
    },
    policies: {
      allowNegativeStock: false,
      defaultTaxPercent: 18,
      lowStockMultiplier: 1,
      overstockMultiplier: 4,
      autoWarnCreditPercent: 80,
      quoteValidityDays: 14,
      defaultCurrency: 'INR',
      dateFormat: 'dd MMM yyyy',
    },
    hours: {
      weekdays: '08:00 AM – 08:00 PM',
      saturday: '08:30 AM – 07:00 PM',
      sunday: '09:30 AM – 02:00 PM (Counter only)',
      holidays: ['2027-01-14 Pongal', '2027-01-26 Republic Day', '2027-05-01 May Day'],
    },
    theme: 'light',
    sidebarCollapsed: false,
    notificationsEnabled: true,
    activeBranchId: 'all',
    activeRole: 'owner',
    language: 'en-IN',
    categories,
    adjustmentReasons,
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    branches,
    users,
    products,
    stocks,
    movements,
    contractors,
    quotesOrders,
    suppliers,
    purchaseOrders,
    dispatchReturns,
    activities,
    notifications,
    settings,
  };
}
