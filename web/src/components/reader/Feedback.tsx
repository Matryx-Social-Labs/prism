"use client";

import type { ComponentProps, RefObject } from "react";
import { Close, Lock } from "../icons";
import { ReaderSheet } from "../story/Sheet";
import { ReaderButton } from "./Actions";

type Action = Pick<ComponentProps<typeof ReaderButton>, "label" | "state" | "pendingLabel" | "disabled" | "icon"> & {
  onClick: () => void;
};

/** Place above the existing content. Supply real saved time or restriction details in message. */
export function ReaderFeedback({ kind, message, action }: {
  kind: "empty" | "offline" | "error" | "restricted";
  message: string;
  action?: Action;
}) {
  return (
    <div className="reader-feedback" data-kind={kind}>
      {kind === "restricted" && <Lock size={20} />}
      <p role={kind === "error" ? "alert" : "status"}>{message}</p>
      {action && <ReaderButton {...action} />}
    </div>
  );
}

/** Leave mounted below the list. Only the message is live, never the controls.
 * Undo has no timer. The owner retains removed items after notice dismissal.
 */
export function ReaderNotice({ message, undo, onDismiss }: {
  message?: string;
  undo?: Omit<Action, "label">;
  onDismiss?: () => void;
}) {
  return (
    <div className="reader-notice" data-visible={!!message}>
      <p role="status">{message}</p>
      {message && undo && <ReaderButton {...undo} variant="text" label="Undo" />}
      {message && onDismiss && <button className="reader-icon-button" type="button" onClick={onDismiss} aria-label="Dismiss">
        <Close size={20} />
      </button>}
    </div>
  );
}

/** Confirmation only requests the mutation. The owner handles success, retry and recovery. */
export function ConfirmRemoval({ titles, title, onConfirm, onClose, returnTo, fallback }: {
  titles: readonly string[];
  title: string;
  onConfirm: () => void;
  onClose: () => void;
  returnTo: RefObject<HTMLElement | null>;
  fallback?: RefObject<HTMLElement | null>;
}) {
  return (
    <ReaderSheet title={`${title} (${titles.length})`} onClose={onClose} returnTo={returnTo} fallback={fallback}
      footer={<>
        <ReaderButton label="Cancel" variant="text" onClick={onClose} />
        <ReaderButton label="Remove" variant="remove" onClick={onConfirm} disabled={!titles.length} />
      </>}>
      <ul>{titles.map((text, index) => <li key={index}><bdi>{text}</bdi></li>)}</ul>
    </ReaderSheet>
  );
}
