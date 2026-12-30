"use client";

import { useId, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import type { ReaderIconName } from "@prism/icons/reader";
import { ArrowRight, Check, ReaderIcon } from "../icons";
import { useDisclosure } from "./useDisclosure";

type ActionProps = Omit<ComponentProps<"button">, "children" | "className">;
type ButtonProps = ActionProps & {
  label: string;
  variant?: "primary" | "secondary" | "remove" | "chip" | "text";
  icon?: ReaderIconName;
  state?: "ready" | "pending" | "retry";
  pendingLabel?: string;
  retryLabel?: string;
  /** Other confirmed labels occupying the same slot, e.g. Save and Saved. */
  reserve?: string;
  checked?: boolean;
};

export function ReaderButton({
  label, variant = "primary", icon, checked, reserve, state = "ready",
  pendingLabel, retryLabel = "Retry", type = "button", onClick, ...props
}: ButtonProps) {
  const busy = state === "pending";
  const leading = icon ?? (variant === "secondary" ? "outlet" : undefined);
  const text = busy ? pendingLabel ?? "Loading" : state === "retry" ? retryLabel : label;
  return (
    <button {...props} type={type} className={`reader-action reader-${variant}`}
      aria-busy={busy || undefined} aria-disabled={busy || props["aria-disabled"]}
      onClick={(event) => {
        if (busy || props["aria-disabled"] === true || props["aria-disabled"] === "true") event.preventDefault();
        else onClick?.(event);
      }}>
      {checked ? <Check size={20} /> : leading && <ReaderIcon name={leading} />}
      <span className="reader-label">
        <span>{text}</span>
        {reserve && <span aria-hidden>{reserve}</span>}
        {state !== "ready" && <span aria-hidden>{label}</span>}
        {pendingLabel && <span aria-hidden>{pendingLabel}</span>}
      </span>
      {variant === "primary" && !leading && !checked && <ArrowRight size={20} className="reader-forward" />}
    </button>
  );
}

/** Server-confirmed value. The owner controls retries and announces the result. */
export function ReaderToggle({ action, selected, onChange, state, disabled }: {
  action: "follow" | "save" | "remove";
  selected: boolean;
  onChange: (next: boolean) => void;
  state?: ButtonProps["state"];
  disabled?: boolean;
}) {
  const [off, on] = { follow: ["Follow", "Following"], save: ["Save", "Saved"], remove: ["Remove", "Undo"] }[action];
  return <ReaderButton variant={action === "follow" ? "primary" : action === "save" ? "secondary" : selected ? "text" : "remove"}
    label={selected ? on : off} reserve={selected ? off : on}
    icon={action === "remove" ? undefined : action} checked={selected && action !== "remove"}
    aria-pressed={action === "remove" ? undefined : selected} state={state} pendingLabel="Updating"
    disabled={disabled} onClick={() => onChange(!selected)} />;
}

export function SourceLink({ href, children }: { href: string; children: ReactNode }) {
  return <a className="reader-source" href={href}><span>{children}</span><ReaderIcon name="open-original" /></a>;
}

export function IconButton({ icon, label, type = "button", ...props }: ActionProps & { icon: ReaderIconName; label: string }) {
  return <button {...props} type={type} className="reader-icon-button" aria-label={label} data-icon={icon}>
    <ReaderIcon name={icon} />
  </button>;
}

/** Only backgrounds travel. Neither target moves under the pointer. */
export function SplitActions({ saved, onSave, onShare }: { saved: boolean; onSave: () => void; onShare: () => void }) {
  const { root, trigger, open, setOpen } = useDisclosure();
  const moreId = useId();
  const keyboard = useRef(false);
  const save = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (open && keyboard.current) save.current?.focus();
  }, [open]);
  // Some browsers don't focus a tapped button. Identify the actual opener
  // without collapsing the group or moving to More for an ordinary toggle.
  function activate(button: HTMLButtonElement, action: () => void) {
    button.focus({ preventScroll: true });
    action();
  }
  return (
    <div className="reader-split" ref={root} data-open={open}>
      <IconButton ref={save} hidden={!open} label="Save" icon="save" aria-pressed={saved}
        data-reader-return={moreId} onClick={(e) => activate(e.currentTarget, onSave)} />
      <IconButton ref={trigger} id={moreId} label="More" icon="more" aria-expanded={open} onClick={(e) => {
        keyboard.current = e.detail === 0;
        setOpen(!open);
      }} />
      <IconButton hidden={!open} label="Share" icon="share"
        data-reader-return={moreId} onClick={(e) => activate(e.currentTarget, onShare)} />
    </div>
  );
}

type MenuItem = { label: string; icon: ReaderIconName } & ({ href: string } | { onSelect: () => void });

/** Supply only available destinations. A real URL remains a link. */
export function ActionMenu({ icon, label, items }: { icon: "share" | "more"; label: string; items: readonly MenuItem[] }) {
  const { root, trigger, open, setOpen, dismiss } = useDisclosure();
  const id = useId();
  const [index, setIndex] = useState(0);
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (open) menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]')[index]?.focus();
  }, [index, open]);
  function show(position: number) {
    setIndex(position);
    setOpen(true);
  }
  return (
    <div ref={root} className="reader-popup">
      <IconButton ref={trigger} icon={icon} label={label} disabled={!items.length} aria-haspopup="menu"
        aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => open ? dismiss() : show(0)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            show(event.key === "ArrowDown" ? 0 : items.length - 1);
          }
        }} />
      {open && <div ref={menu} role="menu" aria-label={label} id={id} className="reader-options" onKeyDown={(event) => {
        const count = items.length;
        switch (event.key) {
          case "ArrowDown": setIndex((index + 1) % count); break;
          case "ArrowUp": setIndex((index + count - 1) % count); break;
          case "Home": setIndex(0); break;
          case "End": setIndex(count - 1); break;
          default: return;
        }
        event.preventDefault();
      }}>
        {items.map((item) => {
          const props = {
            role: "menuitem", tabIndex: -1,
            onClick: () => {
              dismiss();
              if ("onSelect" in item) item.onSelect();
            },
          };
          const content = <><ReaderIcon name={item.icon} /><span>{item.label}</span></>;
          return "href" in item
            ? <a key={item.label} {...props} href={item.href}>{content}</a>
            : <button key={item.label} type="button" {...props}>{content}</button>;
        })}
      </div>}
    </div>
  );
}

export function HintButton({ label, icon }: { label: string; icon: ReaderIconName }) {
  const { root, open, setOpen, trigger } = useDisclosure();
  const id = useId();
  return (
    <div ref={root} className="reader-popup" onPointerEnter={(e) => { if (e.pointerType === "mouse") setOpen(true); }}
      onPointerLeave={() => { if (trigger.current !== document.activeElement) setOpen(false); }}>
      <IconButton ref={trigger} label={label} icon={icon} aria-describedby={id}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} />
      <span id={id} className="reader-hint" role="tooltip" hidden={!open}>{label}</span>
    </div>
  );
}
