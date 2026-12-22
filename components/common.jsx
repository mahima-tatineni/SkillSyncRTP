import Link from 'next/link';
import { Loader2, Inbox, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { initials } from '@/lib/format';

export const Container = ({ className, children }) => (
  <div className={cn('mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8', className)}>{children}</div>
);

export const PageHeader = ({ title, subtitle, action }) => (
  <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="text-3xl font-bold text-white">{title}</h1>
      {subtitle && <p className="mt-1 text-gray-400">{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const Spinner = ({ label = 'Loading…' }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-16 text-gray-400">
    <Loader2 className="h-5 w-5 animate-spin" /> {label}
  </div>
);

export const EmptyState = ({ title, hint, action }) => (
  <div className="rounded-2xl border border-dashed border-gray-700 px-6 py-14 text-center">
    <Inbox className="mx-auto h-8 w-8 text-gray-500" />
    <p className="mt-3 font-medium text-gray-200">{title}</p>
    {hint && <p className="mt-1 text-sm text-gray-400">{hint}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorBanner = ({ message }) =>
  message ? (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {message}
    </div>
  ) : null;

export const Card = ({ className, children, ...p }) => (
  <div className={cn('rounded-2xl border border-gray-700 bg-gray-800/50 p-5', className)} {...p}>{children}</div>
);

export const Badge = ({ className, children }) => (
  <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium', className)}>{children}</span>
);

export const SkillTags = ({ skills = [], highlight = [], max = 6 }) => {
  const hl = new Set(highlight.map((s) => s.toLowerCase()));
  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.slice(0, max).map((s) => (
        <span key={s} className={cn('rounded-md px-2 py-0.5 text-xs',
          hl.has(s.toLowerCase()) ? 'bg-teal-500/20 text-teal-200 ring-1 ring-teal-400/40' : 'bg-indigo-500/15 text-indigo-200')}>
          {s}
        </span>
      ))}
      {skills.length > max && <span className="px-1 text-xs text-gray-400">+{skills.length - max}</span>}
    </div>
  );
};

export const Avatar = ({ name, className }) => (
  <span aria-hidden className={cn('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-teal-400 text-sm font-semibold text-white', className)}>
    {initials(name)}
  </span>
);

const inputBase =
  'w-full rounded-lg border border-gray-600 bg-gray-900 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400';

export const Field = ({ label, hint, id, children }) => (
  <div>
    <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-200">{label}</label>
    {children}
    {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
  </div>
);
export const Input = (p) => <input {...p} className={cn(inputBase, p.className)} />;
export const Textarea = (p) => <textarea rows={4} {...p} className={cn(inputBase, p.className)} />;
export const Select = ({ children, ...p }) => <select {...p} className={cn(inputBase, p.className)}>{children}</select>;

const btn = {
  primary: 'bg-indigo-500 text-white hover:bg-indigo-400',
  secondary: 'border border-gray-600 bg-gray-800 text-gray-100 hover:bg-gray-700',
  danger: 'bg-red-600 text-white hover:bg-red-500',
  ghost: 'text-gray-300 hover:bg-gray-800',
};
const btnBase = 'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300';

export const Btn = ({ variant = 'primary', loading, className, children, ...p }) => (
  <button {...p} disabled={p.disabled || loading} className={cn(btnBase, btn[variant], className)}>
    {loading && <Loader2 className="h-4 w-4 animate-spin" />} {children}
  </button>
);
export const LinkBtn = ({ variant = 'primary', className, ...p }) => (
  <Link {...p} className={cn(btnBase, btn[variant], className)} />
);
