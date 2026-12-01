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
  const [decadeStart, setDecadeStart] = useState(2020);
  const [yearInput, setYearInput] = useState('');
  const rootRef = useRef(null);
  const selectedIndex = options?.findIndex((option) => String(option.value) === String(value)) ?? -1;
  const isYear = options?.length > 20;
  const years = isYear ? options.filter((option) => Number(option.value) >= decadeStart && Number(option.value) < decadeStart + 10) : [];
  const firstYear = Number(options?.[0]?.value);
  const lastYear = Number(options?.at(-1)?.value);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const selectedLabel = options?.[selectedIndex]?.label;
  const selectValue = (next) => {
    onChange({ target: { value: String(next) } });
    setOpen(false);
  };
  const submitYear = () => {
    if (options?.some((option) => String(option.value) === yearInput && !option.disabled)) selectValue(yearInput);
  };
  return <div ref={rootRef} className="relative">
    <button type="button" role="combobox" aria-label={ariaLabel} aria-expanded={open} aria-controls={open ? `${ariaLabel}-options` : undefined} disabled={disabled} onClick={() => { setOpen((current) => !current); setDecadeStart(Math.floor(Number(value) / 10) * 10); setYearInput(String(value)); }} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }} className="inline-flex min-h-9 items-center justify-between gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold text-[#1B2A4A] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]">
      {selectedLabel}<ChevronDown size={15} aria-hidden="true" />
    </button>
    {open && <div id={`${ariaLabel}-options`} role="dialog" aria-label={ariaLabel} className="absolute left-0 top-full z-50 mt-1 min-w-24 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
      {isYear && <>
        <div className="mb-2 flex items-center justify-between gap-2 whitespace-nowrap text-sm font-semibold text-[#1B2A4A]">
          <button type="button" aria-label="ช่วงปีก่อนหน้า" disabled={decadeStart <= firstYear} onClick={() => setDecadeStart((year) => year - 10)} className="rounded-lg px-2 py-1 hover:bg-[#E6EDF5] disabled:opacity-30">‹</button>
          <span>{decadeStart}–{Math.min(decadeStart + 9, lastYear)}</span>
          <button type="button" aria-label="ช่วงปีถัดไป" disabled={decadeStart + 10 > lastYear} onClick={() => setDecadeStart((year) => year + 10)} className="rounded-lg px-2 py-1 hover:bg-[#E6EDF5] disabled:opacity-30">›</button>
        </div>
        <div className="mb-2 flex gap-1"><input type="number" aria-label="กรอกปี ค.ศ." min={firstYear} max={lastYear} value={yearInput} onChange={(event) => setYearInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') submitYear(); if (event.key === 'Escape') setOpen(false); }} className="min-w-0 w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm" /><button type="button" onClick={submitYear} className="rounded-lg bg-[#1B2A4A] px-2 text-sm text-white">ไปปี</button></div>
      </>}
      <div className="grid grid-cols-3 gap-1">
        {(isYear ? years : options)?.map((option) => <button key={option.value} type="button" aria-label={String(option.label)} aria-pressed={String(option.value) === String(value)} disabled={option.disabled} onClick={() => selectValue(option.value)} className="flex h-9 min-w-12 items-center justify-center gap-1 rounded-lg px-2 text-sm text-[#1B2A4A] hover:bg-[#E6EDF5] focus-visible:bg-[#E6EDF5] focus-visible:outline-none aria-pressed:bg-[#E6EDF5] disabled:opacity-40">
          {String(option.value) === String(value) && <Check size={13} aria-hidden="true" />}{option.label}
        </button>)}
      </div>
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
