import type {
  ContractorAccount,
  HardwareHubData,
  LineItemSnapshot,
  Product,
  QuoteOrder,
  WarehouseStock,
} from '@/types/models';
import { roundCurrency } from './utils';

export function getAvailableQty(stock: Pick<WarehouseStock, 'onHand' | 'reserved' | 'damaged'>): number {
  return Math.max(0, roundCurrency(stock.onHand - stock.reserved - stock.damaged));
}

export function getUnitOptions(product: Product): Array<{ unit: string; factor: number; label: string }> {
  const options: Array<{ unit: string; factor: number; label: string }> = [
    { unit: product.baseUnit, factor: 1, label: `${product.baseUnit} (base)` },
  ];
  for (const conv of product.packConversions) {
    if (conv.unit && conv.unit !== product.baseUnit && conv.toBaseFactor > 0) {
      options.push({
        unit: conv.unit,
        factor: conv.toBaseFactor,
        label: conv.label || `${conv.unit} (1 = ${conv.toBaseFactor} ${product.baseUnit})`,
      });
    }
  }
  return options;
}

export function getConversionFactor(product: Product, unit: string): number {
  if (unit === product.baseUnit) return 1;
  const found = product.packConversions.find((c) => c.unit.toLowerCase() === unit.toLowerCase());
  return found && found.toBaseFactor > 0 ? found.toBaseFactor : 1;
}

export function computeLineItem(params: {
  id: string;
  product: Product;
  unit: string;
  qty: number;
  rateOverride?: number;
}): LineItemSnapshot {
  const factor = getConversionFactor(params.product, params.unit);
  const qty = Math.max(0, params.qty);
  const baseQty = roundCurrency(qty * factor);
  const defaultUnitRate = roundCurrency(params.product.rate * factor);
  const rate = params.rateOverride !== undefined ? Math.max(0, params.rateOverride) : defaultUnitRate;
  const lineSubtotal = roundCurrency(qty * rate);
  const lineTax = roundCurrency((lineSubtotal * params.product.taxPercent) / 100);
  const lineTotal = roundCurrency(lineSubtotal + lineTax);

  return {
    id: params.id,
    productId: params.product.id,
    sku: params.product.sku,
    productName: params.product.name,
    sizeSpec: params.product.sizeSpec,
    unit: params.unit,
    conversionFactor: factor,
    qty,
    baseQty,
    rate,
    taxPercent: params.product.taxPercent,
    lineSubtotal,
    lineTax,
    lineTotal,
  };
}

export function computeOrderTotals(params: {
  lineItems: LineItemSnapshot[];
  discount: number;
  deliveryFee: number;
}): {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  taxTotal: number;
  grandTotal: number;
} {
  const subtotal = roundCurrency(params.lineItems.reduce((sum, li) => sum + li.lineSubtotal, 0));
  const rawTax = params.lineItems.reduce((sum, li) => sum + li.lineTax, 0);
  const discount = Math.min(subtotal, Math.max(0, roundCurrency(params.discount)));
  const deliveryFee = Math.max(0, roundCurrency(params.deliveryFee));
  // Proportionally reduce tax when order-level discount applies (demo rule)
  const taxableRatio = subtotal > 0 ? (subtotal - discount) / subtotal : 1;
  const taxTotal = roundCurrency(rawTax * taxableRatio);
  const grandTotal = roundCurrency(Math.max(0, subtotal - discount + deliveryFee + taxTotal));
  return { subtotal, discount, deliveryFee, taxTotal, grandTotal };
}

export function computeStockStatus(
  available: number,
  reorderPoint: number,
  overstockMultiplier = 4
): 'healthy' | 'low' | 'out_of_stock' | 'overstock' {
  if (available <= 0) return 'out_of_stock';
  if (available <= reorderPoint) return 'low';
  if (reorderPoint > 0 && available >= reorderPoint * overstockMultiplier) return 'overstock';
  return 'healthy';
}

export function getProductBranchAvailability(
  stocks: WarehouseStock[],
  productId: string,
  branchId?: string
): { onHand: number; reserved: number; damaged: number; available: number; soldTotal: number } {
  const matching = stocks.filter(
    (s) => s.productId === productId && s.status !== 'archived' && (!branchId || branchId === 'all' || s.branchId === branchId)
  );
  const onHand = roundCurrency(matching.reduce((sum, s) => sum + s.onHand, 0));
  const reserved = roundCurrency(matching.reduce((sum, s) => sum + s.reserved, 0));
  const damaged = roundCurrency(matching.reduce((sum, s) => sum + s.damaged, 0));
  const soldTotal = roundCurrency(matching.reduce((sum, s) => sum + s.soldTotal, 0));
  return {
    onHand,
    reserved,
    damaged,
    available: Math.max(0, roundCurrency(onHand - reserved - damaged)),
    soldTotal,
  };
}

export function computeContractorOutstanding(
  contractorId: string,
  quotesOrders: QuoteOrder[]
): number {
  const invoices = quotesOrders.filter(
    (qo) =>
      qo.contractorId === contractorId &&
      qo.kind === 'invoice' &&
      !qo.archived &&
      qo.status !== 'cancelled' &&
      qo.status !== 'reversed' &&
      qo.status !== 'draft'
  );
  return roundCurrency(
    invoices.reduce((sum, inv) => sum + Math.max(0, inv.grandTotal - inv.paidAmount), 0)
  );
}

export function getCreditUtilization(contractor: Pick<ContractorAccount, 'creditLimit' | 'outstanding'>): {
  percent: number;
  level: 'safe' | 'warning' | 'exceeded';
  headroom: number;
} {
  const limit = contractor.creditLimit;
  const headroom = roundCurrency(limit - contractor.outstanding);
  if (limit <= 0) {
    return {
      percent: contractor.outstanding > 0 ? 100 : 0,
      level: contractor.outstanding > 0 ? 'exceeded' : 'safe',
      headroom,
    };
  }
  const percent = Math.round((contractor.outstanding / limit) * 100);
  const level = percent >= 100 ? 'exceeded' : percent >= 80 ? 'warning' : 'safe';
  return { percent, level, headroom };
}

export interface DashboardMetrics {
  stockRiskCount: number;
  outOfStockCount: number;
  lowStockCount: number;
  damagedUnits: number;
  totalInventoryValue: number;
  contractorExposure: number;
  contractorCreditLimitTotal: number;
  creditWarningCount: number;
  openQuotesCount: number;
  openQuotesValue: number;
  invoicedRevenue: number;
  collectedAmount: number;
  outstandingReceivables: number;
  pendingDeliveriesCount: number;
  pendingReturnsCount: number;
  pendingPOsCount: number;
  salesByUnit: Array<{ unit: string; revenue: number; qty: number }>;
  salesTrend: Array<{ label: string; invoices: number; quotes: number }>;
  stockRiskByCategory: Array<{ category: string; healthy: number; low: number; out: number }>;
  dispatchStatusBreakdown: Array<{ status: string; count: number }>;
}

export function computeDashboardMetrics(
  data: HardwareHubData,
  branchId: string,
  daysFilter: number | 'all' = 90
): DashboardMetrics {
  const now = Date.now();
  const cutoff = daysFilter === 'all' ? 0 : now - daysFilter * 24 * 60 * 60 * 1000;

  const branchMatch = (bId: string) => branchId === 'all' || bId === branchId;
  const dateMatch = (iso: string) => {
    if (cutoff === 0) return true;
    const t = Date.parse(iso);
    return Number.isNaN(t) ? true : t >= cutoff;
  };

  const activeProducts = data.products.filter((p) => p.status !== 'archived');
  const productMap = new Map(activeProducts.map((p) => [p.id, p]));

  const relevantStocks = data.stocks.filter((s) => s.status !== 'archived' && branchMatch(s.branchId));

  let outOfStockCount = 0;
  let lowStockCount = 0;
  let damagedUnits = 0;
  let totalInventoryValue = 0;
  const catMap = new Map<string, { healthy: number; low: number; out: number }>();

  for (const s of relevantStocks) {
    const p = productMap.get(s.productId);
    if (!p) continue;
    const avail = getAvailableQty(s);
    damagedUnits += s.damaged;
    totalInventoryValue += s.onHand * p.costRate;
    const st = computeStockStatus(avail, p.reorderPoint, data.settings.policies.overstockMultiplier);
    const cat = catMap.get(p.category) ?? { healthy: 0, low: 0, out: 0 };
    if (st === 'out_of_stock') {
      outOfStockCount++;
      cat.out++;
    } else if (st === 'low') {
      lowStockCount++;
      cat.low++;
    } else {
      cat.healthy++;
    }
    catMap.set(p.category, cat);
  }

  const contractors = data.contractors.filter((c) => c.status !== 'archived' && branchMatch(c.branchId));
  let contractorExposure = 0;
  let contractorCreditLimitTotal = 0;
  let creditWarningCount = 0;
  for (const c of contractors) {
    contractorExposure += c.outstanding;
    contractorCreditLimitTotal += c.creditLimit;
    const util = getCreditUtilization(c);
    if (util.percent >= data.settings.policies.autoWarnCreditPercent) {
      creditWarningCount++;
    }
  }

  const qoList = data.quotesOrders.filter(
    (q) => !q.archived && branchMatch(q.branchId) && dateMatch(q.issueDate)
  );

  const openQuotes = qoList.filter(
    (q) => q.kind === 'quote' && ['draft', 'pending_approval', 'approved', 'reserved'].includes(q.status)
  );
  const postedInvoices = qoList.filter(
    (q) => q.kind === 'invoice' && !['cancelled', 'reversed', 'draft'].includes(q.status)
  );

  const unitMap = new Map<string, { revenue: number; qty: number }>();
  for (const inv of postedInvoices) {
    for (const li of inv.lineItems) {
      const cur = unitMap.get(li.unit) ?? { revenue: 0, qty: 0 };
      cur.revenue = roundCurrency(cur.revenue + li.lineTotal);
      cur.qty = roundCurrency(cur.qty + li.qty);
      unitMap.set(li.unit, cur);
    }
  }

  const invoicedRevenue = roundCurrency(postedInvoices.reduce((s, i) => s + i.grandTotal, 0));
  const collectedAmount = roundCurrency(postedInvoices.reduce((s, i) => s + i.paidAmount, 0));
  const outstandingReceivables = roundCurrency(Math.max(0, invoicedRevenue - collectedAmount));

  // Trend grouped by week/month bucket using issueDate
  const trendMap = new Map<string, { invoices: number; quotes: number; sortKey: number }>();
  for (const q of qoList) {
    if (q.status === 'cancelled' || q.status === 'reversed') continue;
    const d = new Date(q.issueDate);
    if (Number.isNaN(d.getTime())) continue;
    const label = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    const sortKey = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const entry = trendMap.get(label) ?? { invoices: 0, quotes: 0, sortKey };
    if (q.kind === 'invoice') entry.invoices = roundCurrency(entry.invoices + q.grandTotal);
    else entry.quotes = roundCurrency(entry.quotes + q.grandTotal);
    trendMap.set(label, entry);
  }
  const salesTrend = Array.from(trendMap.entries())
    .sort((a, b) => a[1].sortKey - b[1].sortKey)
    .slice(-10)
    .map(([label, v]) => ({ label, invoices: v.invoices, quotes: v.quotes }));

  const dispatches = data.dispatchReturns.filter((d) => d.status !== 'archived' && branchMatch(d.branchId));
  const pendingDeliveriesCount = dispatches.filter(
    (d) => d.kind === 'dispatch' && ['scheduled', 'loaded', 'in_transit'].includes(d.status)
  ).length;
  const pendingReturnsCount = dispatches.filter(
    (d) => d.kind === 'return' && d.status === 'return_pending'
  ).length;

  const statusCountMap = new Map<string, number>();
  for (const d of dispatches) {
    statusCountMap.set(d.status, (statusCountMap.get(d.status) ?? 0) + 1);
  }

  const pendingPOsCount = data.purchaseOrders.filter(
    (po) =>
      branchMatch(po.branchId) &&
      ['draft', 'ordered', 'partially_received'].includes(po.status)
  ).length;

  return {
    stockRiskCount: outOfStockCount + lowStockCount,
    outOfStockCount,
    lowStockCount,
    damagedUnits: roundCurrency(damagedUnits),
    totalInventoryValue: roundCurrency(totalInventoryValue),
    contractorExposure: roundCurrency(contractorExposure),
    contractorCreditLimitTotal: roundCurrency(contractorCreditLimitTotal),
    creditWarningCount,
    openQuotesCount: openQuotes.length,
    openQuotesValue: roundCurrency(openQuotes.reduce((s, q) => s + q.grandTotal, 0)),
    invoicedRevenue,
    collectedAmount,
    outstandingReceivables,
    pendingDeliveriesCount,
    pendingReturnsCount,
    pendingPOsCount,
    salesByUnit: Array.from(unitMap.entries())
      .map(([unit, v]) => ({ unit, ...v }))
      .sort((a, b) => b.revenue - a.revenue),
    salesTrend,
    stockRiskByCategory: Array.from(catMap.entries()).map(([category, v]) => ({ category, ...v })),
    dispatchStatusBreakdown: Array.from(statusCountMap.entries()).map(([status, count]) => ({ status, count })),
  };
}
