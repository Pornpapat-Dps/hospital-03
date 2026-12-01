"use client";

import { useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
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

function clampMonth(day, start, end) {
  const month = new Date(day.getFullYear(), day.getMonth(), 1);
  const first = new Date(start.getFullYear(), start.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth(), 1);
  return month < first ? first : month > last ? last : month;
}

export default function DateTimePicker({ value, onChange, label, disabled = false, dateOnly = false, minDate, maxDate, defaultTime = '12:00', id }) {
  const [open, setOpen] = useState(false);
  const selected = parseLocalDate(value);
  const firstMonth = dateOnly ? new Date(1900, 0, 1) : minDate || new Date(2000, 0, 1);
  const lastMonth = maxDate || new Date();
  const [displayedMonth, setDisplayedMonth] = useState(() => clampMonth(selected || new Date(), firstMonth, lastMonth));
  const [yearInput, setYearInput] = useState(null);
  const [yearListOpen, setYearListOpen] = useState(false);
  const [yearPageStart, setYearPageStart] = useState(() => Math.floor((selected || new Date()).getFullYear() / 10) * 10);
  const visibleMonth = clampMonth(displayedMonth, firstMonth, lastMonth);
  const firstYear = firstMonth.getFullYear();
  const lastYear = lastMonth.getFullYear();
  const time = value?.includes('T') ? value.slice(11, 16) : defaultTime;
  const showMonth = (day) => {
    setDisplayedMonth(clampMonth(day, firstMonth, lastMonth));
    setYearInput(null);
    setYearListOpen(false);
  };
  const commitYear = () => {
    if (yearInput !== null && /^\d{4}$/.test(yearInput)) {
      const year = Number(yearInput) - 543;
      if (year >= firstMonth.getFullYear() && year <= lastMonth.getFullYear()) {
        showMonth(new Date(year, visibleMonth.getMonth(), 1));
      }
    }
    setYearInput(null);
  };
  const typeYear = (raw) => {
    const next = raw.replace(/\D/g, '');
    setYearInput(next);
    if (/^\d{4}$/.test(next)) {
      const year = Number(next) - 543;
      if (year >= firstMonth.getFullYear() && year <= lastMonth.getFullYear()) {
        setDisplayedMonth(clampMonth(new Date(year, visibleMonth.getMonth(), 1), firstMonth, lastMonth));
      }
    }
  };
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
    <Popover open={open} onOpenChange={(next) => {
      if (next) showMonth(selected || new Date());
      else setYearListOpen(false);
      setOpen(next);
    }}>
      <PopoverTrigger asChild><Button id={id} type="button" variant="outline" disabled={disabled} className="min-h-11 w-full min-w-0 justify-start overflow-hidden border-slate-300 bg-white text-left font-normal text-[#101828] hover:bg-[#E6EDF5]"><CalendarDays data-icon="inline-start" /><span className="min-w-0 truncate">{selected ? `${selected.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}${dateOnly ? '' : ` · ${time} น.`}` : dateOnly ? 'เลือกวันที่' : 'เลือกวันเวลา'}</span></Button></PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} container={popupContainer} className="max-h-[min(80dvh,36rem)] w-[min(22rem,calc(100vw-1rem))] overflow-y-auto border-slate-200 bg-white p-2 text-[#101828] shadow-xl sm:w-auto sm:max-w-[calc(100vw-1rem)]">
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div className="flex gap-2 px-3 pt-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium text-[#1B2A4A]">
                เดือน
                <select aria-label={`${label} เดือน`} value={visibleMonth.getMonth()} onChange={(event) => showMonth(new Date(visibleMonth.getFullYear(), Number(event.target.value), 1))} className="min-h-11 w-full rounded-md border border-slate-300 bg-white px-2 text-base text-[#101828] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]">
                  {Array.from({ length: 12 }, (_, month) => {
                    const candidate = new Date(visibleMonth.getFullYear(), month, 1);
                    const available = clampMonth(candidate, firstMonth, lastMonth).getTime() === candidate.getTime();
                    return <option key={month} value={month} disabled={!available}>{new Date(2000, month, 1).toLocaleDateString('th-TH', { month: 'long' })}</option>;
                  })}
                </select>
              </label>
              <div className="flex w-32 flex-col gap-1 text-sm font-medium text-[#1B2A4A]">
                <span>ปี พ.ศ.</span>
                <div className="flex">
                  <input aria-label={`${label} ปี พ.ศ.`} type="text" inputMode="numeric" maxLength={4} value={yearInput ?? String(visibleMonth.getFullYear() + 543)} onFocus={(event) => event.currentTarget.select()} onChange={(event) => typeYear(event.target.value)} onBlur={commitYear} onKeyDown={(event) => {
                    if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
                    if (event.key === 'Escape') { setYearInput(null); event.currentTarget.blur(); }
                  }} className="min-h-11 min-w-0 flex-1 rounded-l-md border border-r-0 border-slate-300 bg-white px-2 text-center text-base text-[#101828] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]" />
                  <button type="button" aria-label={`${label} เลือกปี`} aria-expanded={yearListOpen} onClick={() => {
                    setYearPageStart(Math.floor(visibleMonth.getFullYear() / 10) * 10);
                    setYearListOpen((current) => !current);
                  }} className="flex min-h-11 min-w-11 items-center justify-center rounded-r-md border border-slate-300 bg-white text-[#1B2A4A] hover:bg-[#E6EDF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]"><ChevronDown className="size-4" /></button>
                </div>
              </div>
            </div>
            {yearListOpen && <div role="group" aria-label={`${label} เลือกปี พ.ศ.`} className="mx-3 mt-2 rounded-md border border-slate-200 bg-white p-2">
              <div className="mb-2 flex items-center justify-between">
                <button type="button" aria-label="สิบปีก่อนหน้า" disabled={yearPageStart <= Math.floor(firstYear / 10) * 10} onClick={() => setYearPageStart((year) => year - 10)} className="flex min-h-10 min-w-10 items-center justify-center rounded-md hover:bg-[#E6EDF5] focus-visible:outline-2 focus-visible:outline-[#1B2A4A] disabled:opacity-40"><ChevronLeft className="size-4" /></button>
                <span className="text-sm font-medium text-[#1B2A4A]">{yearPageStart + 543}–{yearPageStart + 552}</span>
                <button type="button" aria-label="สิบปีถัดไป" disabled={yearPageStart + 10 > lastYear} onClick={() => setYearPageStart((year) => year + 10)} className="flex min-h-10 min-w-10 items-center justify-center rounded-md hover:bg-[#E6EDF5] focus-visible:outline-2 focus-visible:outline-[#1B2A4A] disabled:opacity-40"><ChevronRight className="size-4" /></button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {Array.from({ length: 10 }, (_, index) => yearPageStart + index).map((year) => <button key={year} type="button" disabled={year < firstYear || year > lastYear} aria-pressed={year === visibleMonth.getFullYear()} onClick={() => showMonth(new Date(year, visibleMonth.getMonth(), 1))} className={`min-h-10 rounded-md px-1 text-sm focus-visible:outline-2 focus-visible:outline-[#1B2A4A] disabled:opacity-40 ${year === visibleMonth.getFullYear() ? 'bg-[#1B2A4A] text-white' : 'text-[#101828] hover:bg-[#E6EDF5]'}`}>{year + 543}</button>)}
              </div>
            </div>}
            <Calendar mode="single" selected={selected} onSelect={chooseDay} disabled={disabledDays} locale={th} captionLayout="label" formatters={{ formatCaption: (day) => day.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }) }} month={visibleMonth} onMonthChange={showMonth} startMonth={firstMonth} endMonth={lastMonth} initialFocus />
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
