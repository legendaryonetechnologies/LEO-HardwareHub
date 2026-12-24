import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, isValid } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(value: number, opts?: { compact?: boolean; decimals?: number }): string {
  const num = Number.isFinite(value) ? value : 0;
  if (opts?.compact) {
    const abs = Math.abs(num);
    if (abs >= 10000000) return `${num < 0 ? '-' : ''}₹${(abs / 10000000).toFixed(2)} Cr`;
    if (abs >= 100000) return `${num < 0 ? '-' : ''}₹${(abs / 100000).toFixed(2)} L`;
    if (abs >= 1000) return `${num < 0 ? '-' : ''}₹${(abs / 1000).toFixed(1)}k`;
  }
  const decimals = opts?.decimals ?? (Number.isInteger(num) ? 0 : 2);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatNumber(value: number, decimals = 2): string {
  const num = Number.isFinite(value) ? value : 0;
  const maxFrac = Number.isInteger(num) ? 0 : decimals;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: maxFrac,
  }).format(num);
}

export function formatDate(
  iso: string | undefined,
  pattern: 'dd/MM/yyyy' | 'dd MMM yyyy' | 'yyyy-MM-dd' = 'dd MMM yyyy'
): string {
  if (!iso) return '—';
  const d = parseISO(iso);
  if (!isValid(d)) return '—';
  return format(d, pattern);
}

export function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—';
  const d = parseISO(iso);
  if (!isValid(d)) return '—';
  return format(d, 'dd MMM yyyy, hh:mm a');
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function nextRefId(prefix: string, existingRefs: string[], start = 1001): string {
  const cleanPrefix = prefix.replace(/-$/, '');
  const regex = new RegExp(`^${cleanPrefix}-(\\d+)$`);
  let maxNum = start - 1;
  for (const ref of existingRefs) {
    const match = ref.match(regex);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${cleanPrefix}-${maxNum + 1}`;
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
