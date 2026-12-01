"use client";

import { useState } from 'react';
import { CalendarDays, Check, ChevronDown } from 'lucide-react';
import { Select as SelectPrimitive } from 'radix-ui';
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
  const popupContainer = typeof document !== 'undefined' ? document.querySelector('[data-calendar-dropdown-container]') || undefined : undefined;
  return <SelectPrimitive.Root value={String(value)} onValueChange={(next) => onChange({ target: { value: next } })} disabled={disabled}>
    <SelectPrimitive.Trigger aria-label={ariaLabel} className="inline-flex min-h-9 items-center justify-between gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-semibold text-[#1B2A4A] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]">
      <SelectPrimitive.Value />
      <SelectPrimitive.Icon><ChevronDown size={15} aria-hidden="true" /></SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
    <SelectPrimitive.Portal container={popupContainer}>
      <SelectPrimitive.Content position="popper" sideOffset={4} collisionPadding={8} className="z-[200] max-h-[min(16rem,50dvh)] overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
        <SelectPrimitive.Viewport className="max-h-[min(15rem,48dvh)] min-w-[5.5rem] overflow-y-auto">
          {options?.map((option) => <SelectPrimitive.Item key={option.value} value={String(option.value)} disabled={option.disabled} className="relative flex min-h-10 cursor-pointer items-center rounded-lg py-2 pl-8 pr-3 text-sm text-[#1B2A4A] outline-none data-[highlighted]:bg-[#E6EDF5] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40">
            <SelectPrimitive.ItemIndicator className="absolute left-2"><Check size={15} aria-hidden="true" /></SelectPrimitive.ItemIndicator>
            <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
          </SelectPrimitive.Item>)}
        </SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  </SelectPrimitive.Root>;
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
