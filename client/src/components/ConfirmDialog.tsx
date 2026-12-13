import { useEffect, useRef } from 'react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Asks "are you sure?" before an action that cannot be undone.
 * It uses the browser's <dialog> element, which already handles focus,
 * the Escape key and blocking the page behind it.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { isOpen, title, message, confirmLabel, cancelLabel, onConfirm, onCancel } = props;
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Keep the real dialog in step with the isOpen prop.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      // Escape fires "cancel"; treat it the same as the cancel button.
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      // A click on the dark area outside the box lands on the dialog element itself.
      onClick={(event) => {
        if (event.target === dialogRef.current) onCancel();
      }}
    >
      <div className="dialog-body">
        <h2>{title}</h2>
        <p className="muted">{message}</p>
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="button danger-solid" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
