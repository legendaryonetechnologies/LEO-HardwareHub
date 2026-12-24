import React, { useEffect } from 'react';
import { X, AlertTriangle, CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useHardwareStore } from '@/store/useHardwareStore';

/* ==================== BUTTON ==================== */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'subtle';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary: 'bg-accent text-accent-ink hover:bg-accent-hover shadow-sm border border-transparent',
      secondary: 'bg-surface text-ink border border-border-strong hover:bg-surface-muted',
      outline: 'bg-transparent text-ink border border-border hover:bg-surface-muted',
      ghost: 'bg-transparent text-ink-secondary hover:bg-surface-muted hover:text-ink border border-transparent',
      danger: 'bg-red-600 text-white hover:bg-red-700 border border-transparent shadow-sm',
      subtle: 'bg-accent-soft text-accent hover:bg-accent/20 border border-transparent',
    };
    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      xs: 'h-7 px-2 text-xs rounded-md gap-1',
      sm: 'h-8 px-3 text-xs rounded-md gap-1.5',
      md: 'h-9 px-3.5 text-sm rounded-lg gap-2',
      lg: 'h-10 px-4 text-sm rounded-lg gap-2',
      icon: 'h-8 w-8 rounded-md justify-center p-0',
    };
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer whitespace-nowrap',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

/* ==================== CARD ==================== */
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('bg-surface border border-border rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)]', className)}
      {...props}
    />
  );
}

/* ==================== INPUT / SELECT / TEXTAREA ==================== */
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-50 cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export function Field({
  label,
  required,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block space-y-1', className)}>
      <span className="text-xs font-medium text-ink-secondary">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </span>
      {children}
      {error && <span className="block text-xs text-red-600 dark:text-red-400">{error}</span>}
      {!error && hint && <span className="block text-[11px] text-ink-muted">{hint}</span>}
    </label>
  );
}

/* ==================== BADGE / STATUS ==================== */
const BADGE_TONES: Record<string, string> = {
  neutral: 'bg-surface-muted text-ink-secondary border-border',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  warning: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  danger: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/60',
  info: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  accent: 'bg-accent-soft text-accent border-accent/25',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof BADGE_TONES;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        BADGE_TONES[tone] ?? BADGE_TONES.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; tone: keyof typeof BADGE_TONES }> = {
    active: { label: 'Active', tone: 'success' },
    healthy: { label: 'Healthy', tone: 'success' },
    paid: { label: 'Paid', tone: 'success' },
    received: { label: 'Received', tone: 'success' },
    delivered: { label: 'Delivered', tone: 'success' },
    return_accepted: { label: 'Return Accepted', tone: 'success' },
    approved: { label: 'Approved', tone: 'info' },
    reserved: { label: 'Reserved', tone: 'accent' },
    invoiced: { label: 'Invoiced', tone: 'info' },
    ordered: { label: 'Ordered', tone: 'info' },
    scheduled: { label: 'Scheduled', tone: 'info' },
    loaded: { label: 'Loaded', tone: 'accent' },
    in_transit: { label: 'In Transit', tone: 'warning' },
    partially_paid: { label: 'Partially Paid', tone: 'warning' },
    partially_received: { label: 'Partially Received', tone: 'warning' },
    pending_approval: { label: 'Pending Approval', tone: 'warning' },
    return_pending: { label: 'Return Pending', tone: 'warning' },
    low: { label: 'Low Stock', tone: 'warning' },
    warning: { label: 'Credit Warning', tone: 'warning' },
    overstock: { label: 'Overstock', tone: 'info' },
    out_of_stock: { label: 'Out of Stock', tone: 'danger' },
    credit_hold: { label: 'Credit Hold', tone: 'danger' },
    return_damaged: { label: 'Damaged Return', tone: 'danger' },
    failed: { label: 'Failed', tone: 'danger' },
    cancelled: { label: 'Cancelled', tone: 'neutral' },
    reversed: { label: 'Reversed', tone: 'danger' },
    archived: { label: 'Archived', tone: 'neutral' },
    inactive: { label: 'Inactive', tone: 'neutral' },
    draft: { label: 'Draft', tone: 'neutral' },
  };
  const cfg = map[status] ?? { label: status.replace(/_/g, ' '), tone: 'neutral' as const };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

/* ==================== MODAL ==================== */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    '2xl': 'max-w-5xl',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className={cn('relative z-10 w-full bg-surface border border-border rounded-xl shadow-2xl flex flex-col max-h-[90vh]', sizes[size])}>
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-border">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {description && <p className="text-xs text-ink-muted mt-0.5">{description}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close modal">
            <X className="w-4 h-4" />
          </Button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border bg-surface-muted/40 rounded-b-xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================== DRAWER ==================== */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-xl bg-surface border-l border-border shadow-2xl h-full flex flex-col">
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-border">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-ink truncate">{title}</h2>
            {subtitle && <p className="text-xs text-ink-muted mt-0.5 truncate">{subtitle}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close detail drawer">
            <X className="w-4 h-4" />
          </Button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1 space-y-5">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border bg-surface-muted/40">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================== CONFIRM DIALOG ==================== */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div className={cn('p-2 rounded-full shrink-0', danger ? 'bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400' : 'bg-accent-soft text-accent')}>
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm text-ink-secondary leading-relaxed">{message}</p>
      </div>
    </Modal>
  );
}

/* ==================== EMPTY STATE ==================== */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-11 h-11 rounded-xl bg-surface-muted text-ink-muted flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="text-xs text-ink-muted max-w-sm mt-1">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ==================== TOASTS ==================== */
export function ToastContainer() {
  const toasts = useHardwareStore((s) => s.toasts);
  const dismissToast = useHardwareStore((s) => s.dismissToast);
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm pointer-events-none no-print">
      {toasts.map((t) => {
        const icon =
          t.variant === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          ) : t.variant === 'danger' ? (
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          ) : t.variant === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-accent shrink-0" />
          );
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-lg border border-border bg-surface p-3 shadow-lg"
            role="status"
          >
            {icon}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-ink">{t.title}</div>
              {t.description && <div className="text-[11px] text-ink-muted mt-0.5">{t.description}</div>}
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="text-ink-muted hover:text-ink cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ==================== PAGE HEADER ==================== */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
      <div>
        <h1 className="text-xl font-bold text-ink tracking-tight">{title}</h1>
        {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
