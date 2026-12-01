"use client";

import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { th } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { TimePicker, TimePickerColumns, TimePickerPanel } from '@/components/reui/time-picker';

const thaiMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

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

export default function DateTimePicker({ value, onChange, label, disabled = false, dateOnly = false, minDate, maxDate, defaultTime = '12:00', id }) {
  const [open, setOpen] = useState(false);
  const selected = parseLocalDate(value);
  const firstMonth = dateOnly ? new Date(1900, 0, 1) : minDate || new Date(2000, 0, 1);
  const lastMonth = maxDate || new Date();
  const [visibleMonth, setVisibleMonth] = useState(() => selected || lastMonth);
  const [yearInput, setYearInput] = useState(() => String((selected || lastMonth).getFullYear() + 543));
  const navigate = (next) => {
    const bounded = new Date(Math.min(Math.max(new Date(next.getFullYear(), next.getMonth(), 1).getTime(), new Date(firstMonth.getFullYear(), firstMonth.getMonth(), 1).getTime()), new Date(lastMonth.getFullYear(), lastMonth.getMonth(), 1).getTime()));
    setVisibleMonth(bounded);
    setYearInput(String(bounded.getFullYear() + 543));
  };
  const commitYear = () => {
    const year = Number(yearInput) - 543;
    if (Number.isInteger(year) && year >= 1900 && year <= 2200) navigate(new Date(year, visibleMonth.getMonth(), 1));
    else setYearInput(String(visibleMonth.getFullYear() + 543));
  };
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
  const popupContainer = typeof document !== 'undefined' ? document.querySelector('.swal2-popup') || undefined : undefined;

  return <div className="flex min-w-0 flex-col gap-1">
    <label htmlFor={id} className="text-sm font-medium text-[#1B2A4A]">{label}</label>
    <Popover open={open} onOpenChange={(next) => { if (next) navigate(selected || lastMonth); setOpen(next); }}>
      <PopoverTrigger asChild><Button id={id} type="button" variant="outline" disabled={disabled} className="min-h-11 w-full min-w-0 justify-start overflow-hidden border-slate-300 bg-white text-left font-normal text-[#101828] hover:bg-[#E6EDF5]"><CalendarDays data-icon="inline-start" /><span className="min-w-0 truncate">{selected ? `${selected.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}${dateOnly ? '' : ` · ${time} น.`}` : dateOnly ? 'เลือกวันที่' : 'เลือกวันเวลา'}</span></Button></PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} container={popupContainer} className="max-h-[min(80dvh,36rem)] w-[min(22rem,calc(100vw-1rem))] overflow-y-auto border-slate-200 bg-white p-2 text-[#101828] shadow-xl sm:w-auto sm:max-w-[calc(100vw-1rem)]">
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2 px-3 pt-2">
              <label className="min-w-0 text-xs font-medium text-slate-600">เดือน
                <select aria-label="เลือกเดือน" value={visibleMonth.getMonth()} onChange={(event) => navigate(new Date(visibleMonth.getFullYear(), Number(event.target.value), 1))} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-base font-medium text-[#1B2A4A] focus-visible:outline-2 focus-visible:outline-[#1B2A4A]">
                  {thaiMonths.map((month, index) => <option key={month} value={index}>{month}</option>)}
                </select>
              </label>
              <label className="text-xs font-medium text-slate-600">ปี พ.ศ.
                <input aria-label="ปี พ.ศ." type="text" inputMode="numeric" pattern="[0-9]*" maxLength={4} value={yearInput} onChange={(event) => setYearInput(event.target.value.replace(/\D/g, ''))} onBlur={commitYear} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } }} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-center text-base font-medium text-[#1B2A4A] focus-visible:outline-2 focus-visible:outline-[#1B2A4A]" />
              </label>
            </div>
            <Calendar mode="single" month={visibleMonth} onMonthChange={navigate} selected={selected} onSelect={chooseDay} disabled={disabledDays} locale={th} captionLayout="label" startMonth={firstMonth} endMonth={lastMonth} initialFocus />
          </div>
          {!dateOnly && <div className="flex justify-center self-stretch border-t border-slate-200 pt-3 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <TimePicker aria-label={`${label} เวลา`} value={time} onValueChange={changeTime} disabled={disabled || !selected} i18n={{ labels: { hour: 'ชั่วโมง', minute: 'นาที', panelLabel: 'เลือกเวลา' } }}>
              <TimePickerPanel className="[--time-picker-rows:7]"><TimePickerColumns /></TimePickerPanel>
            </TimePicker>
          </div>}
        </div>
      </PopoverContent>
    </Popover>
  </div>;
}
