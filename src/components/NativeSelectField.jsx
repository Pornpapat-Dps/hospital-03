import { ChevronDown } from 'lucide-react';

export default function NativeSelectField({ id, label, value, onChange, disabled, children, className = '' }) {
  return <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
    <label htmlFor={id} className="text-sm font-medium text-[#1B2A4A]">{label}</label>
    <div className="relative min-w-0">
      <select id={id} value={value} onChange={onChange} disabled={disabled} className="min-h-11 w-full min-w-0 appearance-none rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-base text-[#101828] outline-none focus-visible:border-[#1B2A4A] focus-visible:ring-2 focus-visible:ring-[#1B2A4A]/25 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500">
        {children}
      </select>
      <ChevronDown aria-hidden="true" size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#1B2A4A]" />
    </div>
  </div>;
}
