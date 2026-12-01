"use client";

import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronDown } from 'lucide-react';
import { th } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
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
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const selectedIndex = options?.findIndex((option) => String(option.value) === String(value)) ?? -1;

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  useEffect(() => {
    if (open && listRef.current && selectedIndex >= 0) {
      listRef.current.scrollTop = Math.max(0, selectedIndex * 40 - 80);
    }
  }, [open, selectedIndex]);

  const selectedLabel = options?.[selectedIndex]?.label;
  return <div ref={rootRef} className="relative">
    <button type="button" role="combobox" aria-label={ariaLabel} aria-expanded={open} aria-controls={open ? `${ariaLabel}-options` : undefined} disabled={disabled} onClick={() => setOpen((current) => !current)} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }} className="inline-flex min-h-9 items-center justify-between gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold text-[#1B2A4A] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]">
      {selectedLabel}<ChevronDown size={15} aria-hidden="true" />
    </button>
    {open && <div id={`${ariaLabel}-options`} ref={listRef} role="listbox" aria-label={ariaLabel} className="absolute left-0 top-full z-50 mt-1 max-h-60 min-w-24 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
      {options?.map((option) => <button key={option.value} type="button" role="option" aria-selected={String(option.value) === String(value)} disabled={option.disabled} onClick={() => { onChange({ target: { value: String(option.value) } }); setOpen(false); }} className="relative flex h-10 w-full cursor-pointer items-center rounded-lg py-2 pl-8 pr-3 text-left text-sm text-[#1B2A4A] hover:bg-[#E6EDF5] focus-visible:bg-[#E6EDF5] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40">
        {String(option.value) === String(value) && <Check size={15} aria-hidden="true" className="absolute left-2" />}{option.label}
      </button>)}
    </div>}
  </div>;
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
  const popupContainer = typeof document !== 'undefined' ? document.querySelector('.swal2-popup') || undefined : undefined;

  return <div className="flex min-w-0 flex-col gap-1">
    <label htmlFor={id} className="text-sm font-medium text-[#1B2A4A]">{label}</label>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Button id={id} type="button" variant="outline" disabled={disabled} className="min-h-11 w-full min-w-0 justify-start overflow-hidden border-slate-300 bg-white text-left font-normal text-[#101828] hover:bg-[#E6EDF5]"><CalendarDays data-icon="inline-start" /><span className="min-w-0 truncate">{selected ? `${selected.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}${dateOnly ? '' : ` · ${time} น.`}` : dateOnly ? 'เลือกวันที่' : 'เลือกวันเวลา'}</span></Button></PopoverTrigger>
      <PopoverContent data-calendar-dropdown-container align="start" sideOffset={6} container={popupContainer} className={`max-h-[min(80dvh,36rem)] w-[min(22rem,calc(100vw-1rem))] border-slate-200 bg-white p-2 text-[#101828] shadow-xl sm:w-auto sm:max-w-[calc(100vw-1rem)] ${dateOnly ? 'overflow-visible' : 'overflow-y-auto'}`}>
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
          <Calendar mode="single" selected={selected} onSelect={chooseDay} disabled={disabledDays} locale={th} captionLayout="dropdown" components={{ Dropdown: CalendarDropdown }} startMonth={dateOnly ? new Date(1900, 0, 1) : minDate || new Date(2000, 0, 1)} endMonth={maxDate || new Date()} initialFocus />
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
