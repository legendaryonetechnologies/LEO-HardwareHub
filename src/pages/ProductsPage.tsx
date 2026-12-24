import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  Upload,
  Eye,
  Edit2,
  Copy,
  Archive,
  RotateCcw,
  Package,
  Trash2,
} from 'lucide-react';
import { useHardwareStore } from '@/store/useHardwareStore';
import {
  Card,
  Button,
  Input,
  Select,
  Textarea,
  Field,
  Modal,
  Drawer,
  StatusBadge,
  PageHeader,
  EmptyState,
  Badge,
} from '@/components/ui/primitives';
import { getProductBranchAvailability } from '@/lib/calculations';
import { productSchema } from '@/lib/validation';
import { can } from '@/lib/permissions';
import { exportToCSV, exportToExcel, parseCSVText } from '@/lib/exports';
import { formatDate, formatINR, formatNumber } from '@/lib/utils';
import type { BaseUnit, PackConversion, Product } from '@/types/models';

const BASE_UNITS: BaseUnit[] = ['pcs', 'box', 'kg', 'length', 'bag', 'mtr', 'ltr'];

export function ProductsPage() {
  const data = useHardwareStore((s) => s.data);
  const saveProduct = useHardwareStore((s) => s.saveProduct);
  const archiveProduct = useHardwareStore((s) => s.archiveProduct);
  const duplicateProduct = useHardwareStore((s) => s.duplicateProduct);
  const importProductsCSV = useHardwareStore((s) => s.importProductsCSV);
  const pushToast = useHardwareStore((s) => s.pushToast);

  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [sortBy, setSortBy] = useState<'name' | 'rate' | 'updatedAt'>('updatedAt');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [detail, setDetail] = useState<Product | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importPreview, setImportPreview] = useState<Array<{ sku: string; name: string; category: string; brand: string; sizeSpec: string; baseUnit: BaseUnit; rate: number; taxPercent: number; reorderPoint: number; valid: boolean; error?: string }>>([]);

  // Form state
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState(data.settings.categories[0]);
  const [brand, setBrand] = useState('');
  const [sizeSpec, setSizeSpec] = useState('');
  const [baseUnit, setBaseUnit] = useState<BaseUnit>('pcs');
  const [rate, setRate] = useState('0');
  const [costRate, setCostRate] = useState('0');
  const [taxPercent, setTaxPercent] = useState(String(data.settings.policies.defaultTaxPercent));
  const [reorderPoint, setReorderPoint] = useState('25');
  const [hsnCode, setHsnCode] = useState('');
  const [binHint, setBinHint] = useState('');
  const [description, setDescription] = useState('');
  const [conversions, setConversions] = useState<PackConversion[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const role = data.settings.activeRole;
  const branchId = data.settings.activeBranchId;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.products
      .filter((p) => {
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
        if (q && !(
          p.sku.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.refId.toLowerCase().includes(q) ||
          p.sizeSpec.toLowerCase().includes(q)
        )) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'rate') return b.rate - a.rate;
        return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      });
  }, [data.products, search, categoryFilter, statusFilter, sortBy]);

  const openCreate = () => {
    setEditing(null);
    setSku('');
    setName('');
    setCategory(data.settings.categories[0]);
    setBrand('');
    setSizeSpec('');
    setBaseUnit('pcs');
    setRate('100');
    setCostRate('80');
    setTaxPercent(String(data.settings.policies.defaultTaxPercent));
    setReorderPoint('25');
    setHsnCode('');
    setBinHint('');
    setDescription('');
    setConversions([]);
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setSku(p.sku);
    setName(p.name);
    setCategory(p.category);
    setBrand(p.brand);
    setSizeSpec(p.sizeSpec);
    setBaseUnit(p.baseUnit);
    setRate(String(p.rate));
    setCostRate(String(p.costRate));
    setTaxPercent(String(p.taxPercent));
    setReorderPoint(String(p.reorderPoint));
    setHsnCode(p.hsnCode ?? '');
    setBinHint(p.binHint ?? '');
    setDescription(p.description ?? '');
    setConversions(p.packConversions.map((c) => ({ ...c })));
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = () => {
    const parsed = productSchema.safeParse({
      sku, name, category, brand, sizeSpec, baseUnit,
      rate, costRate, taxPercent, reorderPoint, hsnCode, binHint, description,
    });
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        map[String(issue.path[0])] = issue.message;
      }
      setErrors(map);
      return;
    }
    const cleanConv = conversions.filter((c) => c.unit.trim() && c.toBaseFactor > 0);
    const res = saveProduct({
      id: editing?.id,
      ...parsed.data,
      packConversions: cleanConv.map((c) => ({
        unit: c.unit.trim().toLowerCase(),
        toBaseFactor: Number(c.toBaseFactor),
        label: c.label?.trim() || `${c.unit.trim().toLowerCase()} (1 = ${c.toBaseFactor} ${parsed.data.baseUnit})`,
      })),
      status: editing?.status ?? 'active',
    });
    if (!res.ok) {
      setErrors({ sku: res.error ?? 'Could not save product' });
      return;
    }
    pushToast({ title: editing ? 'Product updated' : 'Product created', description: `${res.refId} saved locally.`, variant: 'success' });
    setFormOpen(false);
  };

  const handleExport = (kind: 'csv' | 'xlsx') => {
    const headers = ['Ref ID', 'SKU', 'Item', 'Category', 'Brand', 'Size/Spec', 'Base Unit', 'Conversions', 'Rate (INR)', 'GST %', 'Reorder Pt', 'Available Stock', 'Status'];
    const rows = filtered.map((p) => {
      const avail = getProductBranchAvailability(data.stocks, p.id, branchId).available;
      return [
        p.refId, p.sku, p.name, p.category, p.brand, p.sizeSpec, p.baseUnit,
        p.packConversions.map((c) => `1 ${c.unit}=${c.toBaseFactor} ${p.baseUnit}`).join('; '),
        p.rate, p.taxPercent, p.reorderPoint, avail, p.status,
      ];
    });
    if (kind === 'csv') exportToCSV('leo-hardwarehub-products.csv', headers, rows);
    else exportToExcel('leo-hardwarehub-products.xlsx', [{ name: 'Products', headers, rows }]);
    pushToast({ title: `Exported ${filtered.length} products (${kind.toUpperCase()})`, variant: 'success' });
  };

  const handleParseImport = (text: string) => {
    setImportText(text);
    const { rows } = parseCSVText(text);
    const preview = rows.map((cols) => {
      const [rSku = '', rName = '', rCat = 'Fasteners & Anchors', rBrand = 'Generic', rSize = 'Std', rUnit = 'pcs', rRate = '0', rTax = '18', rReorder = '20'] = cols;
      const numRate = Number(rRate);
      const valid = rSku.trim().length >= 2 && rName.trim().length >= 2 && Number.isFinite(numRate) && numRate >= 0;
      const baseU = BASE_UNITS.includes(rUnit.toLowerCase() as BaseUnit) ? (rUnit.toLowerCase() as BaseUnit) : 'pcs';
      return {
        sku: rSku.trim(),
        name: rName.trim(),
        category: rCat.trim() || 'Fasteners & Anchors',
        brand: rBrand.trim() || 'Generic',
        sizeSpec: rSize.trim() || 'Standard',
        baseUnit: baseU,
        rate: Number.isFinite(numRate) ? numRate : 0,
        taxPercent: Number.isFinite(Number(rTax)) ? Number(rTax) : 18,
        reorderPoint: Number.isFinite(Number(rReorder)) ? Number(rReorder) : 20,
        valid,
        error: valid ? undefined : 'Missing SKU, Name, or invalid Rate',
      };
    });
    setImportPreview(preview);
  };

  const commitImport = () => {
    const validRows = importPreview.filter((r) => r.valid);
    if (validRows.length === 0) return;
    const res = importProductsCSV(
      validRows.map((r) => ({
        sku: r.sku,
        name: r.name,
        category: r.category,
        brand: r.brand,
        sizeSpec: r.sizeSpec,
        baseUnit: r.baseUnit,
        packConversions: [],
        rate: r.rate,
        costRate: Math.round(r.rate * 0.8),
        taxPercent: r.taxPercent,
        reorderPoint: r.reorderPoint,
        status: 'active',
      }))
    );
    pushToast({
      title: 'CSV Import complete',
      description: `Imported ${res.imported} items, skipped ${res.skipped} duplicate SKUs.`,
      variant: 'success',
    });
    setImportOpen(false);
    setImportText('');
    setImportPreview([]);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Product & Units"
        subtitle="Manage hardware SKUs, pack-to-base unit conversions, GST rates, and reorder thresholds."
        actions={
          <>
            {can(role, 'products', 'export') && (
              <>
                <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="w-3.5 h-3.5" /> CSV
                </Button>
                <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}>
                  <Download className="w-3.5 h-3.5" /> Excel
                </Button>
              </>
            )}
            {can(role, 'products', 'create') && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
                  <Upload className="w-3.5 h-3.5" /> Import CSV
                </Button>
                <Button variant="primary" size="sm" onClick={openCreate}>
                  <Plus className="w-3.5 h-3.5" /> New Product
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-ink-muted absolute left-2.5 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKU, item name, brand, size/spec..."
            className="pl-8"
          />
        </div>
        <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-48">
          <option value="all">All Categories</option>
          {data.settings.categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'active' | 'archived' | 'all')} className="w-36">
          <option value="active">Active</option>
          <option value="archived">Archived</option>
          <option value="all">All Status</option>
        </Select>
        <Select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'name' | 'rate' | 'updatedAt')} className="w-40">
          <option value="updatedAt">Sort: Recent</option>
          <option value="name">Sort: Name</option>
          <option value="rate">Sort: Rate (High)</option>
        </Select>
      </Card>

      {/* Products Table */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Package className="w-5 h-5" />}
            title="No matching products"
            description="Try clearing your search filter or add a new SKU to the catalogue."
            action={can(role, 'products', 'create') ? <Button variant="primary" size="sm" onClick={openCreate}>Add Product</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted/70 border-b border-border text-[11px] uppercase tracking-wider text-ink-muted">
                  <th className="py-2.5 px-3 font-semibold">Ref / SKU</th>
                  <th className="py-2.5 px-3 font-semibold">Item & Brand</th>
                  <th className="py-2.5 px-3 font-semibold">Category</th>
                  <th className="py-2.5 px-3 font-semibold">Size / Spec</th>
                  <th className="py-2.5 px-3 font-semibold">Unit & Conversions</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Rate</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Avail</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filtered.map((p) => {
                  const avail = getProductBranchAvailability(data.stocks, p.id, branchId).available;
                  return (
                    <tr key={p.id} className="hover:bg-surface-muted/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                        <div className="font-semibold text-ink">{p.sku}</div>
                        <div className="text-[10px] text-ink-muted">{p.refId}</div>
                      </td>
                      <td className="py-2.5 px-3 min-w-[180px]">
                        <button onClick={() => setDetail(p)} className="font-semibold text-ink hover:text-accent text-left cursor-pointer">
                          {p.name}
                        </button>
                        <div className="text-[11px] text-ink-muted">{p.brand}</div>
                      </td>
                      <td className="py-2.5 px-3 text-ink-secondary whitespace-nowrap">{p.category}</td>
                      <td className="py-2.5 px-3 text-ink-secondary whitespace-nowrap">{p.sizeSpec}</td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge tone="neutral">{p.baseUnit}</Badge>
                          {p.packConversions.map((c) => (
                            <Badge key={c.unit} tone="accent">1 {c.unit}={c.toBaseFactor}</Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-ink">{formatINR(p.rate)}</div>
                        <div className="text-[10px] text-ink-muted">GST {p.taxPercent}%</div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        <span className={avail <= 0 ? 'text-red-600 font-semibold' : avail <= p.reorderPoint ? 'text-amber-600 font-semibold' : 'text-ink font-medium'}>
                          {formatNumber(avail)} {p.baseUnit}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap"><StatusBadge status={p.status} /></td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <Button variant="ghost" size="icon" onClick={() => setDetail(p)} aria-label="View product"><Eye className="w-3.5 h-3.5" /></Button>
                          {can(role, 'products', 'edit') && (
                            <Button variant="ghost" size="icon" onClick={() => openEdit(p)} aria-label="Edit product"><Edit2 className="w-3.5 h-3.5" /></Button>
                          )}
                          {can(role, 'products', 'create') && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                const r = duplicateProduct(p.id);
                                if (r.ok) pushToast({ title: 'Duplicated product', description: `Created ${r.refId}`, variant: 'success' });
                              }}
                              aria-label="Duplicate product"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          {can(role, 'products', 'archive') && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                const restore = p.status === 'archived';
                                archiveProduct(p.id, restore);
                                pushToast({ title: restore ? 'Product restored' : 'Product archived', description: p.refId, variant: 'default' });
                              }}
                              aria-label={p.status === 'archived' ? 'Restore product' : 'Archive product'}
                            >
                              {p.status === 'archived' ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Product — ${editing.refId}` : 'Add Product & Unit Conversions'}
        description="Define base selling unit and optional pack conversions (e.g., box → 50 pcs, bundle → 8 lengths)."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>{editing ? 'Save Changes' : 'Create Product'}</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="SKU" required error={errors.sku}>
            <Input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g., TMT-JSW-10" />
          </Field>
          <Field label="Item Name" required error={errors.name}>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., JSW Neosteel TMT Bar" />
          </Field>
          <Field label="Category" required error={errors.category}>
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {data.settings.categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Brand" required error={errors.brand}>
            <Input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g., Tata Tiscon, Ramco" />
          </Field>
          <Field label="Size / Specification" required error={errors.sizeSpec}>
            <Input value={sizeSpec} onChange={(e) => setSizeSpec(e.target.value)} placeholder="e.g., 12 mm × 12 m" />
          </Field>
          <Field label="Base Unit" required error={errors.baseUnit}>
            <Select value={baseUnit} onChange={(e) => setBaseUnit(e.target.value as BaseUnit)}>
              {BASE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
          </Field>
          <Field label="Selling Rate (₹ per base unit)" required error={errors.rate}>
            <Input type="number" min="0" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} />
          </Field>
          <Field label="Default Cost Rate (₹)" required error={errors.costRate}>
            <Input type="number" min="0" step="0.01" value={costRate} onChange={(e) => setCostRate(e.target.value)} />
          </Field>
          <Field label="Tax / GST (%)" required error={errors.taxPercent}>
            <Input type="number" min="0" max="50" step="0.5" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} />
          </Field>
          <Field label="Reorder Point (base unit)" required error={errors.reorderPoint}>
            <Input type="number" min="0" value={reorderPoint} onChange={(e) => setReorderPoint(e.target.value)} />
          </Field>
          <Field label="HSN Code">
            <Input value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} placeholder="e.g., 7214" />
          </Field>
          <Field label="Default Bin Hint">
            <Input value={binHint} onChange={(e) => setBinHint(e.target.value)} placeholder="e.g., BAY-A1" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional storage or application notes" />
          </Field>

          {/* Pack Conversions */}
          <div className="sm:col-span-2 border border-border rounded-lg p-3 bg-surface-muted/40 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">Pack Conversions (optional)</span>
              <Button
                variant="subtle"
                size="xs"
                onClick={() => setConversions((c) => [...c, { unit: 'box', toBaseFactor: 10, label: '' }])}
              >
                <Plus className="w-3 h-3" /> Add Unit
              </Button>
            </div>
            {conversions.length === 0 ? (
              <p className="text-[11px] text-ink-muted">No secondary units added. Item will be sold in {baseUnit}.</p>
            ) : (
              <div className="space-y-2">
                {conversions.map((conv, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      className="col-span-4 h-8 text-xs"
                      placeholder="Unit (e.g., box, bundle)"
                      value={conv.unit}
                      onChange={(e) =>
                        setConversions((prev) => prev.map((c, i) => (i === idx ? { ...c, unit: e.target.value } : c)))
                      }
                    />
                    <span className="col-span-1 text-center text-xs text-ink-muted">=</span>
                    <Input
                      type="number"
                      min="0.001"
                      step="any"
                      className="col-span-3 h-8 text-xs"
                      value={conv.toBaseFactor}
                      onChange={(e) =>
                        setConversions((prev) => prev.map((c, i) => (i === idx ? { ...c, toBaseFactor: Number(e.target.value) } : c)))
                      }
                    />
                    <span className="col-span-3 text-xs text-ink-muted truncate">{baseUnit}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="col-span-1"
                      onClick={() => setConversions((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? detail.name : ''}
        subtitle={detail ? `${detail.refId} · ${detail.sku} · ${detail.brand}` : ''}
        footer={
          detail && can(role, 'products', 'edit') ? (
            <Button variant="primary" size="sm" onClick={() => { const d = detail; setDetail(null); openEdit(d); }}>
              <Edit2 className="w-3.5 h-3.5" /> Edit Product
            </Button>
          ) : undefined
        }
      >
        {detail && (() => {
          const branchStocks = data.stocks.filter((s) => s.productId === detail.id && s.status !== 'archived');
          const avail = getProductBranchAvailability(data.stocks, detail.id, branchId);
          return (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-surface-muted/60">
                  <div className="text-[11px] text-ink-muted">Selling Rate</div>
                  <div className="text-base font-bold text-ink tabular-nums">{formatINR(detail.rate)} / {detail.baseUnit}</div>
                  <div className="text-[10px] text-ink-muted">GST {detail.taxPercent}% · Cost {formatINR(detail.costRate)}</div>
                </div>
                <div className="p-3 rounded-lg bg-surface-muted/60">
                  <div className="text-[11px] text-ink-muted">Stock (Selected View)</div>
                  <div className="text-base font-bold text-ink tabular-nums">{formatNumber(avail.available)} {detail.baseUnit}</div>
                  <div className="text-[10px] text-ink-muted">On hand {avail.onHand} · Reserved {avail.reserved} · Damaged {avail.damaged}</div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <h3 className="font-semibold text-ink">Specifications & Conversions</h3>
                <div className="grid grid-cols-2 gap-y-1.5 border border-border rounded-lg p-3">
                  <span className="text-ink-muted">Category</span><span className="text-ink font-medium">{detail.category}</span>
                  <span className="text-ink-muted">Size / Spec</span><span className="text-ink font-medium">{detail.sizeSpec}</span>
                  <span className="text-ink-muted">Reorder Point</span><span className="text-ink font-medium">{detail.reorderPoint} {detail.baseUnit}</span>
                  <span className="text-ink-muted">HSN / Bin</span><span className="text-ink font-mono">{detail.hsnCode || '—'} / {detail.binHint || '—'}</span>
                  <span className="text-ink-muted">Last Updated</span><span className="text-ink">{formatDate(detail.updatedAt, data.settings.policies.dateFormat)}</span>
                </div>
                {detail.packConversions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {detail.packConversions.map((c) => (
                      <Badge key={c.unit} tone="accent">1 {c.unit} = {c.toBaseFactor} {detail.baseUnit}</Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-ink">Branch Stock Positions</h3>
                {branchStocks.length === 0 ? (
                  <p className="text-xs text-ink-muted">No warehouse records yet for this SKU.</p>
                ) : (
                  <div className="divide-y divide-border border border-border rounded-lg overflow-hidden text-xs">
                    {branchStocks.map((s) => {
                      const b = data.branches.find((br) => br.id === s.branchId);
                      return (
                        <div key={s.id} className="flex items-center justify-between p-2.5">
                          <div>
                            <div className="font-semibold text-ink">{b?.city} — {s.bin}</div>
                            <div className="text-[10px] text-ink-muted font-mono">Lot: {s.lot} · {s.refId}</div>
                          </div>
                          <div className="text-right tabular-nums">
                            <div className="font-semibold text-ink">{s.onHand} on hand</div>
                            <div className="text-[10px] text-ink-muted">{s.reserved} rsv · {s.damaged} dmg</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </Drawer>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Products via CSV"
        description="Paste CSV rows (header required): SKU, Name, Category, Brand, Size, BaseUnit, Rate, Tax%, ReorderPt"
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={importPreview.filter((r) => r.valid).length === 0}
              onClick={commitImport}
            >
              Import {importPreview.filter((r) => r.valid).length} Valid Rows
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Textarea
            rows={5}
            value={importText}
            onChange={(e) => handleParseImport(e.target.value)}
            placeholder={`SKU,Name,Category,Brand,Size,BaseUnit,Rate,Tax,Reorder\nFST-M12-BLK,HT Hex Bolt M12,Fasteners & Anchors,Unbrako,M12 x 60 mm,box,480,18,20`}
            className="font-mono text-xs"
          />
          {importPreview.length > 0 && (
            <div className="border border-border rounded-lg overflow-x-auto max-h-60">
              <table className="w-full text-xs text-left">
                <thead className="bg-surface-muted border-b border-border text-[10px] uppercase">
                  <tr>
                    <th className="p-2">SKU</th><th className="p-2">Name</th><th className="p-2">Unit</th><th className="p-2">Rate</th><th className="p-2">Check</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {importPreview.map((r, i) => (
                    <tr key={i}>
                      <td className="p-2 font-mono">{r.sku}</td>
                      <td className="p-2">{r.name}</td>
                      <td className="p-2">{r.baseUnit}</td>
                      <td className="p-2 tabular-nums">{formatINR(r.rate)}</td>
                      <td className="p-2">{r.valid ? <Badge tone="success">Valid</Badge> : <Badge tone="danger">{r.error}</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
