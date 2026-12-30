"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { ReaderIcon } from "../icons";
import { Checkbox, TextField } from "../ui";
import { ReaderSheet } from "../story/Sheet";
import { ReaderButton } from "./Actions";
import { useDisclosure } from "./useDisclosure";

type Option = { value: string; label: string; disabled?: boolean };
type ChoiceProps = {
  label: string;
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
};

/** Use native radio groups for both the full rows and the sliding selector. */
export function SingleChoice({ label, options, value, onChange, segmented, name }: Omit<ChoiceProps, "options"> & {
  segmented?: boolean;
  name?: string;
  options: readonly (Option & { icon?: "general" | "markets" | "cybersecurity" })[];
}) {
  const group = useId();
  const index = options.findIndex((option) => option.value === value);
  return (
    <div role="radiogroup" aria-label={label} className={segmented ? "reader-segment" : "reader-rows"}>
      {segmented && index !== -1 && <span className="reader-pill" aria-hidden
        style={{ width: `${100 / options.length}%`, insetInlineStart: `${100 * index / options.length}%` }} />}
      {options.map((option) => (
        <label key={option.value} className="reader-choice" data-lens={option.icon}>
          <input type="radio" name={name ?? group} checked={value === option.value} disabled={option.disabled}
            value={option.value} onChange={() => onChange(option.value)} />
          {option.icon && <ReaderIcon name={option.icon} />}
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}

/** The selected count always reflects applied values. The draft lives only in the open sheet. */
export function ReaderFilters({ label, options, value, onApply }: {
  label: string; options: readonly Option[]; value: readonly string[]; onApply: (values: readonly string[]) => void;
}) {
  const [draft, setDraft] = useState<readonly string[] | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <ReaderButton ref={trigger} variant="secondary" icon="filters" label={`${label} (${value.length})`}
        aria-haspopup="dialog" onClick={() => setDraft(value)} />
      {draft && <ReaderSheet title={label} onClose={() => setDraft(null)} returnTo={trigger}
        footer={<>
          <ReaderButton variant="text" label="Reset" onClick={() => setDraft(value.filter((v) => options.some((o) => o.disabled && o.value === v)))} />
          <ReaderButton label="Apply" onClick={() => { setDraft(null); onApply(draft); }} />
        </>}>
        {options.map((option) => (
          <Checkbox key={option.value} checked={draft.includes(option.value)} disabled={option.disabled}
            onChange={(next) => setDraft(next ? [...draft, option.value] : draft.filter((v) => v !== option.value))}>
            {option.label}
          </Checkbox>
        ))}
      </ReaderSheet>}
    </>
  );
}

/** Local options only. A suggestion never commits until explicit selection. */
export function ReaderCombobox({ label, options, value, onChange, chip, emptyLabel }: ChoiceProps & {
  chip?: boolean; emptyLabel: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const { root, open, setOpen } = useDisclosure();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const selected = options.find((option) => option.value === value);
  const matches = options.filter((option) => !option.disabled && option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).slice(0, 4);
  const highlighted = open && matches[active];
  useLayoutEffect(() => {
    if (open && active >= 0) document.getElementById(id + "-" + active)?.scrollIntoView?.({ block: "nearest" });
  }, [active, id, open]);
  function commit(next: string) {
    setQuery("");
    setActive(-1);
    input.current?.focus();
    setOpen(false);
    onChange(next);
  }
  return (
    <div ref={root} className="reader-combo">
      {chip && selected && <ReaderButton variant="chip" label={selected.label} aria-label={`Clear ${selected.label}`}
        aria-pressed onClick={() => commit("")} />}
      <TextField label={label} id={id} role="combobox" ref={input}
        autoComplete="off" aria-autocomplete="list" aria-expanded={open}
        aria-controls={open ? id + "-list" : undefined}
        aria-activedescendant={highlighted ? id + "-" + active : undefined}
        value={open || chip ? query : selected?.label ?? ""}
        onFocus={() => { setActive(-1); setOpen(true); }}
        onClick={() => setOpen(true)}
        onBlur={() => { setActive(-1); setQuery(""); }}
        onChange={(text) => { setQuery(text); setActive(-1); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          const n = matches.length;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            if (n) setActive(event.key === "ArrowDown" ? (active + 1) % n : active <= 0 ? n - 1 : active - 1);
          } else if (event.key === "Enter" && highlighted) {
            event.preventDefault();
            commit(highlighted.value);
          } else if (event.key === "Escape" && open) {
            event.preventDefault();
            setOpen(false);
            setActive(-1);
            setQuery("");
          }
        }} />
      {open && <>
        <div className="reader-options" role="listbox" id={id + "-list"} aria-label={label}>
          {matches.map((option, i) => <div role="option" key={option.value} id={id + "-" + i} aria-selected={active === i}
            onMouseDown={(e) => e.preventDefault()} onClick={() => commit(option.value)}>{option.label}</div>)}
        </div>
        {!matches.length && <p role="status">{emptyLabel}</p>}
      </>}
    </div>
  );
}
