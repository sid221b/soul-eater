"use client";

import { useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import styles from "./neon-dodge.module.css";

interface ModalProps {
  title: string;
  children: ReactNode;
  wide?: boolean;
  /** Called for Escape. Without it, Escape does nothing and the dialog stays open. */
  onEscape?: () => void;
  /** Return true if the key was used, so the game behind the dialog does not see it too. */
  onKey?: (code: string) => boolean;
}

/** A native modal dialog, which gives a focus trap, inert background and focus return. */
export function Modal({ title, children, wide = false, onEscape, onKey }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Escape") {
      // Handled here so the browser does not close the dialog and the game does not see the key.
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) onEscape?.();
      return;
    }
    if (!event.repeat && onKey?.(event.code)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  return (
    <dialog
      ref={ref}
      className={wide ? `${styles.dialog} ${styles.dialogWide}` : styles.dialog}
      aria-labelledby={titleId}
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <h2 id={titleId} className={styles.dialogTitle}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
