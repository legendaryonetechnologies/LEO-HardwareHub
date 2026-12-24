import { z } from 'zod';

export const productSchema = z.object({
  sku: z.string().trim().min(2, 'SKU must be at least 2 characters').max(32),
  name: z.string().trim().min(2, 'Item name is required').max(120),
  category: z.string().trim().min(2, 'Category is required'),
  brand: z.string().trim().min(1, 'Brand is required').max(60),
  sizeSpec: z.string().trim().min(1, 'Size/Spec is required').max(80),
  baseUnit: z.enum(['pcs', 'box', 'kg', 'length', 'bag', 'mtr', 'ltr']),
  rate: z.coerce.number().min(0, 'Rate cannot be negative'),
  costRate: z.coerce.number().min(0, 'Cost cannot be negative'),
  taxPercent: z.coerce.number().min(0, 'Tax cannot be negative').max(50, 'Tax must be ≤ 50%'),
  reorderPoint: z.coerce.number().min(0, 'Reorder point cannot be negative'),
  hsnCode: z.string().trim().max(16).optional(),
  binHint: z.string().trim().max(40).optional(),
  description: z.string().trim().max(400).optional(),
});

export const contractorSchema = z.object({
  firm: z.string().trim().min(2, 'Firm name is required').max(120),
  contactPerson: z.string().trim().min(2, 'Contact person is required').max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9\-\s]{8,16}$/, 'Enter a valid phone number (8–16 digits)'),
  email: z.string().trim().email('Enter a valid email address'),
  gstin: z
    .string()
    .trim()
    .max(15)
    .optional()
    .refine((v) => !v || v.length === 15, 'GSTIN must be 15 characters when provided'),
  projectReference: z.string().trim().min(2, 'Project reference is required').max(100),
  siteAddress: z.string().trim().min(4, 'Site address is required').max(200),
  branchId: z.string().trim().min(1, 'Branch is required'),
  creditLimit: z.coerce.number().min(0, 'Credit limit cannot be negative'),
  paymentTerms: z.string().trim().min(2, 'Payment terms are required').max(200),
  notes: z.string().trim().max(400).optional(),
});

export const stockAdjustmentSchema = z.object({
  productId: z.string().min(1, 'Select an item'),
  branchId: z.string().min(1, 'Select a branch'),
  bin: z.string().trim().min(1, 'Bin is required').max(40),
  lot: z.string().trim().min(1, 'Lot is required').max(40),
  movementType: z.enum([
    'adjustment_in',
    'adjustment_out',
    'damage_writeoff',
    'opening',
  ]),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  reason: z.string().trim().min(2, 'Reason is required').max(200),
});

export const stockTransferSchema = z.object({
  productId: z.string().min(1, 'Select an item'),
  fromBranchId: z.string().min(1, 'Select source branch'),
  toBranchId: z.string().min(1, 'Select destination branch'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  toBin: z.string().trim().min(1, 'Destination bin is required'),
  reason: z.string().trim().min(2, 'Reason is required'),
}).refine((d) => d.fromBranchId !== d.toBranchId, {
  message: 'Destination branch must differ from source branch',
  path: ['toBranchId'],
});

export const dispatchFormSchema = z.object({
  invoiceId: z.string().min(1, 'Select a posted invoice'),
  vehicle: z.string().trim().min(2, 'Vehicle number is required'),
  driver: z.string().trim().min(2, 'Driver name is required'),
  site: z.string().trim().min(2, 'Delivery site is required'),
  scheduledDate: z.string().min(1, 'Scheduled date is required'),
  proofNote: z.string().trim().max(300).optional(),
});
