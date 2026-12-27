import { useInteractionMarkers } from "../../analytics/interaction-markers.js";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useI18n } from "@plasius/translations";
import {
  createSharedComponentTranslationResolver,
  sharedComponentTranslationKeys,
} from "../../i18n.js";
import styles from "./ConfirmationDialog.module.css";

export type ConfirmationDialogTone = "default" | "danger";

type ConfirmationStep = "review" | "challenge";

export interface ConfirmationDialogProps {
  open: boolean;
  title: string;
  description?: string;
  summaryTitle?: string;
  summaryItems?: string[];
  challengeLabel?: string;
  challengeValue?: string;
  challengePlaceholder?: string;
  confirmLabel: string;
  confirmBusyLabel?: string;
  cancelLabel?: string;
  continueLabel?: string;
  busy?: boolean;
  tone?: ConfirmationDialogTone;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export function ConfirmationDialog({
  open,
  title,
  description,
  summaryTitle,
  summaryItems = [],
  challengeLabel,
  challengeValue,
  challengePlaceholder,
  confirmLabel,
  confirmBusyLabel,
  cancelLabel,
  continueLabel,
  busy = false,
  tone = "default",
  onCancel,
  onConfirm,
}: ConfirmationDialogProps) {
  const markers = useInteractionMarkers();
  const { t } = useI18n();
  const translate = createSharedComponentTranslationResolver(t);
  const [step, setStep] = useState<ConfirmationStep>("review");
  const [typedValue, setTypedValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const titleId = useId();
  const descriptionId = useId();
  const shouldChallenge = typeof challengeValue === "string" && challengeValue.length > 0;
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setStep("review");
    setTypedValue("");
    setSubmitting(false);
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const opener = document.activeElement;
    const region = opener?.parentElement?.closest<HTMLElement>("[tabindex]");
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected && !opener.matches(":disabled")) {
        opener.focus();
      } else {
        region?.focus();
      }
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const target = busy || submitting ? dialogRef : cancelButtonRef;
      target.current?.focus();
    }
  }, [busy, open, step, submitting]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeydown = (event: KeyboardEvent) => {
      const dialog = dialogRef.current;
      if (event.key === "Tab" && dialog) {
        // As in ReviewSheet, wrap only at the boundaries of the current step.
        const controls = dialog.querySelectorAll<HTMLElement>("button:enabled, input:enabled");
        const first = controls[0] ?? dialog;
        const last = controls[controls.length - 1] ?? dialog;
        const active = document.activeElement;
        if (active === (event.shiftKey ? first : last) || active === dialog || !dialog.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
        return;
      }

      if (event.key !== "Escape") {
        return;
      }

      if (submitting || busy) {
        return;
      }

      onCancel();
    };

    window.addEventListener("keydown", handleKeydown);
    return () => {
      window.removeEventListener("keydown", handleKeydown);
    };
  }, [busy, onCancel, open, submitting]);

  const confirmDisabled = useMemo(() => {
    if (submitting || busy) {
      return true;
    }
    if (!shouldChallenge) {
      return false;
    }
    return typedValue !== challengeValue;
  }, [busy, challengeValue, shouldChallenge, submitting, typedValue]);

  const handleConfirm = useCallback(async () => {
    if (confirmDisabled) {
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm();
    } finally {
      setSubmitting(false);
    }
  }, [confirmDisabled, onConfirm]);

  if (!open) {
    return null;
  }

  const isDanger = tone === "danger";
  const summaryTitleText =
    summaryTitle ?? translate(sharedComponentTranslationKeys.confirmationDialog.summaryTitle);
  const challengeLabelText =
    challengeLabel ?? translate(sharedComponentTranslationKeys.confirmationDialog.challengeLabel);
  const challengePlaceholderText =
    challengePlaceholder
    ?? translate(sharedComponentTranslationKeys.confirmationDialog.challengePlaceholder);
  const confirmBusyLabelText =
    confirmBusyLabel
    ?? translate(sharedComponentTranslationKeys.confirmationDialog.confirmBusy);
  const cancelLabelText =
    cancelLabel ?? translate(sharedComponentTranslationKeys.confirmationDialog.cancel);
  const continueLabelText =
    continueLabel ?? translate(sharedComponentTranslationKeys.confirmationDialog.continue);

  return (
    <div className={styles.overlay}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>

        {description ? (
          <p id={descriptionId} className={styles.description}>
            {description}
          </p>
        ) : null}

        {step === "review" ? (
          <section className={styles.summary} aria-label={summaryTitleText}>
            <h3 className={styles.summaryTitle}>{summaryTitleText}</h3>
            {summaryItems.length > 0 ? (
              <ul className={styles.summaryList}>
                {summaryItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className={styles.summaryEmpty}>
                {translate(sharedComponentTranslationKeys.confirmationDialog.summaryEmpty)}
              </p>
            )}
          </section>
        ) : (
          <section
            className={styles.challenge}
            aria-label={translate(
              sharedComponentTranslationKeys.confirmationDialog.challengeSectionLabel,
            )}
          >
            <label className={styles.challengeLabel}>
              {challengeLabelText}
              <input
                className={styles.challengeInput}
                type="text"
                value={typedValue}
                onChange={(event) => setTypedValue(event.target.value)}
                placeholder={challengePlaceholderText}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            {shouldChallenge ? (
              <p className={styles.challengeHint}>
                {translate(
                  sharedComponentTranslationKeys.confirmationDialog.challengeHint,
                )}{" "}
                <code>{challengeValue}</code>
              </p>
            ) : null}
          </section>
        )}

        <div className={styles.actions}>
          <button
            ref={cancelButtonRef}
            type="button"
            className={styles.button}
            {...(submitting || busy ? undefined : markers?.cancel)}
            onClick={onCancel}
            disabled={submitting || busy}
          >
            {cancelLabelText}
          </button>

          {step === "review" && shouldChallenge ? (
            <button
              type="button"
              className={`${styles.button} ${styles.primaryButton}`}
              {...(submitting || busy ? undefined : markers?.activate)}
              onClick={() => setStep("challenge")}
              disabled={submitting || busy}
            >
              {continueLabelText}
            </button>
          ) : (
            <button
              type="button"
              className={`${styles.button} ${isDanger ? styles.dangerButton : styles.primaryButton}`}
              onClick={() => {
                void handleConfirm();
              }}
              disabled={confirmDisabled}
              {...(confirmDisabled ? undefined : markers?.activate)}
            >
              {submitting || busy ? confirmBusyLabelText : confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ConfirmationDialog;
