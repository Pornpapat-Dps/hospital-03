"use client";

import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { th } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { TimePicker, TimePickerColumns, TimePickerPanel } from '@/components/reui/time-picker';

function parseLocalDate(value) {
  if (!value) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return undefined;
  const day = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(day.getTime()) ? undefined : day;
}

function formatLocalDate(day) {
  const year = day.getFullYear();
  const month = String(day.getMonth() + 1).padStart(2, '0');
  const date = String(day.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
}

function CalendarDropdown({ options, value, onChange, disabled, 'aria-label': ariaLabel }) {
  return <select aria-label={ariaLabel} value={String(value)} onChange={onChange} disabled={disabled} className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold text-[#1B2A4A] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]">
    {options?.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
  </select>;
}

export default function DateTimePicker({ value, onChange, label, disabled = false, dateOnly = false, minDate, maxDate, defaultTime = '12:00', id }) {
  const [open, setOpen] = useState(false);
  const selected = parseLocalDate(value);
  const time = value?.includes('T') ? value.slice(11, 16) : defaultTime;
  const chooseDay = (day) => {
    if (!day) return;
    onChange(dateOnly ? formatLocalDate(day) : `${formatLocalDate(day)}T${time}`);
    if (dateOnly) setOpen(false);
  };
  const changeTime = (next) => {
    if (selected && next) onChange(`${formatLocalDate(selected)}T${next}`);
  };
  const disabledDays = minDate || maxDate ? { before: minDate, after: maxDate } : undefined;
  return <div className="flex min-w-0 flex-col gap-1">
    <label htmlFor={id} className="text-sm font-medium text-[#1B2A4A]">{label}</label>
    <Button id={id} type="button" variant="outline" disabled={disabled} aria-expanded={open} onClick={() => setOpen((current) => !current)} className="min-h-11 w-full min-w-0 justify-start overflow-hidden border-slate-300 bg-white text-left font-normal text-[#101828] hover:bg-[#E6EDF5]"><CalendarDays data-icon="inline-start" /><span className="min-w-0 truncate">{selected ? `${selected.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}${dateOnly ? '' : ` · ${time} น.`}` : dateOnly ? 'เลือกวันที่' : 'เลือกวันเวลา'}</span></Button>
    {open && <div className="relative z-10 mt-1 w-fit max-w-full rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
      <div className="flex flex-col items-center gap-3">
        <Calendar mode="single" selected={selected} onSelect={chooseDay} disabled={disabledDays} locale={th} captionLayout="dropdown" components={{ Dropdown: CalendarDropdown }} startMonth={dateOnly ? new Date(1900, 0, 1) : minDate || new Date(2000, 0, 1)} endMonth={maxDate || new Date()} />
        {!dateOnly && <div className="flex justify-center self-stretch border-t border-slate-200 pt-3">
          <TimePicker aria-label={`${label} เวลา`} value={time} onValueChange={changeTime} disabled={disabled || !selected} i18n={{ labels: { hour: 'ชั่วโมง', minute: 'นาที', panelLabel: 'เลือกเวลา' } }}>
            <TimePickerPanel className="[--time-picker-rows:7]"><TimePickerColumns /></TimePickerPanel>
          </TimePicker>
        </div>}
      </div>
      {!dateOnly && <button type="button" onClick={() => setOpen(false)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-[#1B2A4A] hover:bg-[#E6EDF5]">ปิดปฏิทิน</button>}
    </div>}
  </div>;
}
