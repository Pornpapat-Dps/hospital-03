"use client";

import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { th } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { TimePicker, TimePickerColumns, TimePickerPanel } from '@/components/reui/time-picker';

const thaiMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

function formatThaiDate(day) {
  return day ? `${String(day.getDate()).padStart(2, '0')}/${String(day.getMonth() + 1).padStart(2, '0')}/${day.getFullYear() + 543}` : '';
}

function formatDateDraft(value) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

function parseThaiDate(value) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const date = new Date(year - 543, month - 1, day);
  return date.getFullYear() === year - 543 && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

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
  const [dateInput, setDateInput] = useState(() => formatThaiDate(selected));
  const [dateError, setDateError] = useState('');
  const navigate = (next) => setVisibleMonth(next);
  const applyTypedDate = () => {
    const day = parseThaiDate(dateInput);
    if (!day) { setDateError('กรอกวันที่ให้ถูกต้อง เช่น 15/08/2569'); return; }
    if ((minDate && day < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())) ||
        (maxDate && day > new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate())) ||
        day < new Date(firstMonth.getFullYear(), firstMonth.getMonth(), 1)) {
      setDateError('วันที่อยู่นอกช่วงที่เลือกได้');
      return;
    }
    setDateError('');
    setVisibleMonth(day);
    chooseDay(day);
  };
  const time = value?.includes('T') ? value.slice(11, 16) : defaultTime;
  const chooseDay = (day) => {
    if (!day) return;
    setDateInput(formatThaiDate(day));
    setDateError('');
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
    <Popover open={open} onOpenChange={(next) => { if (next) { navigate(selected || lastMonth); setDateInput(formatThaiDate(selected)); setDateError(''); } setOpen(next); }}>
      <PopoverTrigger asChild><Button id={id} type="button" variant="outline" disabled={disabled} className="min-h-11 w-full min-w-0 justify-start overflow-hidden border-slate-300 bg-white text-left font-normal text-[#101828] hover:bg-[#E6EDF5]"><CalendarDays data-icon="inline-start" /><span className="min-w-0 truncate">{selected ? `${selected.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}${dateOnly ? '' : ` · ${time} น.`}` : dateOnly ? 'เลือกวันที่' : 'เลือกวันเวลา'}</span></Button></PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} container={popupContainer} className="max-h-[min(80dvh,36rem)] w-[min(22rem,calc(100vw-1rem))] overflow-y-auto border-slate-200 bg-white p-2 text-[#101828] shadow-xl sm:w-auto sm:max-w-[calc(100vw-1rem)]">
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div className="px-3 pt-2">
              <label htmlFor={`${id}-date-input`} className="block text-sm font-medium text-[#1B2A4A]">วันที่ (พ.ศ.)</label>
              <div className="mt-1.5 flex gap-2">
                <input id={`${id}-date-input`} type="text" inputMode="numeric" autoComplete="off" placeholder="วว/ดด/พ.ศ." value={dateInput} onChange={(event) => { setDateInput(formatDateDraft(event.target.value)); setDateError(''); }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); applyTypedDate(); } }} aria-invalid={Boolean(dateError)} aria-describedby={dateError ? `${id}-date-error` : undefined} className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-base text-[#1B2A4A] placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-[#1B2A4A]" />
                <button type="button" onClick={applyTypedDate} className="min-h-11 shrink-0 rounded-lg bg-[#1B2A4A] px-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]">ใช้วันที่นี้</button>
              </div>
              {dateError && <p id={`${id}-date-error`} role="alert" className="mt-1.5 text-sm text-red-700">{dateError}</p>}
            </div>
            <Calendar mode="single" month={visibleMonth} onMonthChange={navigate} selected={selected} onSelect={chooseDay} disabled={disabledDays} locale={th} formatters={{ formatCaption: (date) => `${thaiMonths[date.getMonth()]} ${date.getFullYear() + 543}` }} captionLayout="label" startMonth={firstMonth} endMonth={lastMonth} initialFocus />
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
