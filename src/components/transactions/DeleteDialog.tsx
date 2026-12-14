import { money } from '../../lib/format'
import type { SavedTransaction } from '../../lib/finance'

interface DeleteDialogProps {
  transaction: SavedTransaction
  deleting: boolean
  onCancel: () => void
  onConfirm: () => void
}

export default function DeleteDialog({
  transaction,
  deleting,
  onCancel,
  onConfirm,
}: DeleteDialogProps) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-5"
      onClick={() => {
        if (!deleting) onCancel()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-description"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm rounded-3xl border border-line bg-panel p-6"
      >
        <h2 id="delete-title" className="text-lg font-semibold text-ink">
          Delete transaction?
        </h2>
        <p id="delete-description" className="mt-2 text-sm text-muted">
          This will be permanently removed from your records.
        </p>

        <div className="mt-4 rounded-xl border border-line bg-surface p-4">
          <div className="break-words text-sm font-medium text-ink">
            {transaction.title}
          </div>
          <div
            className={`mt-1 text-xl font-bold ${
              transaction.type === 'income' ? 'text-positive' : 'text-negative'
            }`}
          >
            {transaction.type === 'income' ? '+' : '−'}
            {money(transaction.amount)}
          </div>
          <div className="mt-1 text-xs text-muted">{transaction.category}</div>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="h-12 flex-1 rounded-xl border border-line text-sm font-semibold text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="h-12 flex-1 rounded-xl bg-negative text-sm font-bold text-surface disabled:opacity-60"
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}
