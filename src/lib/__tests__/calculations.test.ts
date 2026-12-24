import { describe, expect, it } from 'vitest';
import {
  computeLineItem,
  computeOrderTotals,
  getAvailableQty,
  getCreditUtilization,
  computeStockStatus,
} from '@/lib/calculations';
import type { Product } from '@/types/models';

const sampleProduct: Product = {
  id: 'p_test',
  refId: 'PRD-9001',
  sku: 'TMT-TEST-12',
  name: 'TISCON Test Bar',
  category: 'Steel & TMT',
  brand: 'Tata',
  sizeSpec: '12 mm × 12 m',
  baseUnit: 'length',
  packConversions: [{ unit: 'bundle', toBaseFactor: 8 }],
  rate: 700,
  costRate: 620,
  taxPercent: 18,
  reorderPoint: 50,
  status: 'active',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

describe('LEO HardwareHub calculations', () => {
  it('calculates available stock accurately separating reserved and damaged', () => {
    expect(getAvailableQty({ onHand: 100, reserved: 25, damaged: 5 })).toBe(70);
    expect(getAvailableQty({ onHand: 10, reserved: 12, damaged: 0 })).toBe(0);
  });

  it('converts pack units to base units and computes GST line totals', () => {
    // 2 bundles × 8 lengths = 16 base lengths; rate per bundle = 700 × 8 = 5600
    const li = computeLineItem({ id: 'li_1', product: sampleProduct, unit: 'bundle', qty: 2 });
    expect(li.baseQty).toBe(16);
    expect(li.rate).toBe(5600);
    expect(li.lineSubtotal).toBe(11200);
    expect(li.lineTax).toBe(2016); // 18% of 11200
    expect(li.lineTotal).toBe(13216);
  });

  it('computes order totals with discount and delivery fee', () => {
    const li = computeLineItem({ id: 'li_1', product: sampleProduct, unit: 'bundle', qty: 2 });
    const totals = computeOrderTotals({ lineItems: [li], discount: 1200, deliveryFee: 500 });
    expect(totals.subtotal).toBe(11200);
    expect(totals.discount).toBe(1200);
    expect(totals.deliveryFee).toBe(500);
    // Discounted taxable ratio = 10000 / 11200 => tax = 1800
    expect(totals.taxTotal).toBe(1800);
    expect(totals.grandTotal).toBe(12300);
  });

  it('evaluates stock status thresholds correctly', () => {
    expect(computeStockStatus(0, 50)).toBe('out_of_stock');
    expect(computeStockStatus(30, 50)).toBe('low');
    expect(computeStockStatus(100, 50)).toBe('healthy');
    expect(computeStockStatus(250, 50)).toBe('overstock');
  });

  it('evaluates contractor credit utilization and warnings', () => {
    expect(getCreditUtilization({ creditLimit: 100000, outstanding: 50000 }).level).toBe('safe');
    expect(getCreditUtilization({ creditLimit: 100000, outstanding: 85000 }).level).toBe('warning');
    expect(getCreditUtilization({ creditLimit: 100000, outstanding: 105000 }).level).toBe('exceeded');
  });
});
