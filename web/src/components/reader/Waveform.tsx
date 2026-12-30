"use client";

/** Present only real levels provided by the player. Seeking stays native. */
export function Waveform({ label, levels, max, value, time, onChange }: {
  label: string;
  levels: readonly number[];
  max: number;
  value: number;
  time: string;
  onChange: (position: number) => void;
}) {
  return (
    <label className="reader-wave">
      <span aria-hidden>{levels.map((level, index) => (
        <i key={index} style={{ height: `${Math.max(0, Math.min(level, 1)) * 100}%` }}
          data-played={index * max < value * levels.length} />
      ))}</span>
      <input type="range" min={0} max={max} disabled={max <= 0} value={value}
        aria-label={label} aria-valuetext={time} onChange={(event) => onChange(event.target.valueAsNumber)} />
      <span aria-hidden>{time}</span>
    </label>
  );
}
