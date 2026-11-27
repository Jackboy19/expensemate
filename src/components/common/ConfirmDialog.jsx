import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  details = [],
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  confirmInputExpected = '',
  confirmInputValue = '',
  onConfirmInputChange = null,
}) {
  const requiresTypedConfirmation = Boolean(confirmInputExpected);
  const canConfirm = !requiresTypedConfirmation || confirmInputValue.trim() === confirmInputExpected;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              variant === 'danger' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-2 text-sm text-slate-600">
            <p className="leading-relaxed text-slate-700">{message}</p>
            {details.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">
                {details.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {requiresTypedConfirmation && (
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Type <span className="font-bold text-slate-900">{confirmInputExpected}</span> to confirm:
            </label>
            <input
              type="text"
              value={confirmInputValue}
              onChange={(e) => onConfirmInputChange?.(e.target.value)}
              placeholder={confirmInputExpected}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
            disabled={!canConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
