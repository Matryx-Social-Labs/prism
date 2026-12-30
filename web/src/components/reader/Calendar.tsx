"use client";

import { useRef, useState } from "react";

/** The owner supplies consecutive calendar days in reading order, including
 * unavailable days. No device-time conversion or inferred availability.
 */
type Day = { date: string; day: number; label: string; available: boolean };

export function ReaderCalendar({ label, weekdays, offset, days, value, onChange }: {
  label: string;
  weekdays: readonly string[];
  offset: number;
  days: readonly Day[];
  value?: string;
  onChange: (date: string) => void;
}) {
  const cells = useRef(new Map<string, HTMLButtonElement>());
  const [cursor, setCursor] = useState<string>();
  const current = days.find((d) => d.date === cursor) ?? days.find((d) => d.date === value)
    ?? days.find((d) => d.available) ?? days[0];
  return (
    <div className="reader-calendar" role="group" aria-label={label}>
      {weekdays.map((weekday, i) => <span key={i} aria-hidden>{weekday}</span>)}
      {days.map((day, index) => (
        <button type="button" key={day.date} aria-label={day.label}
          ref={(node) => {
            if (node) cells.current.set(day.date, node);
            else cells.current.delete(day.date);
          }}
          style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
          tabIndex={current === day ? 0 : -1} aria-disabled={!day.available} aria-pressed={day.date === value}
          onFocus={() => setCursor(day.date)}
          onClick={() => { if (day.available) onChange(day.date); }}
          onKeyDown={(event) => {
            const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
            const step = { ArrowRight: forward, ArrowLeft: -forward, ArrowDown: 7, ArrowUp: -7 }[event.key];
            if (!step) return;
            event.preventDefault();
            const next = days[index + step];
            if (next) cells.current.get(next.date)?.focus();
          }}>
          {day.day}
        </button>
      ))}
    </div>
  );
}
