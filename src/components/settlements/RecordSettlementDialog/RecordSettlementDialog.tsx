import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type SyntheticEvent } from 'react'
import type { SettlementTransfer } from '../../../domain/models'

export type { SettlementTransfer } from '../../../domain/models'

import { formatSoles } from '../../../domain/utils/format-soles'

/** Client-side guard; the bucket may enforce its own limit on top of this. */
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024

interface RecordSettlementDialogProps {
  open: boolean
  transfer: SettlementTransfer | null
  saving: boolean
  serverError?: string
  onClose: () => void
  onSave: (imageFile: File | null) => void
}

function OpenRecordSettlementDialog({
  transfer,
  saving,
  serverError,
  onClose,
  onSave,
}: Omit<RecordSettlementDialogProps, 'open'>) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | undefined>()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return

    dialog.showModal()
    return () => dialog.close()
  }, [])

  const previewUrl = useMemo(
    () => (imageFile ? URL.createObjectURL(imageFile) : undefined),
    [imageFile],
  )

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  if (!transfer) return null

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setFileError('El archivo debe ser una imagen.')
      return
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      setFileError('La imagen no debe superar los 5 MB.')
      return
    }

    setFileError(undefined)
    setImageFile(file)
  }

  function handleRemoveFile() {
    setImageFile(null)
    setFileError(undefined)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || fileError) return
    // The image is optional: saving without one records the payment as PAID
    // and a receipt can be attached later from the same dialog.
    onSave(imageFile)
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement, Event>) {
    event.preventDefault()
    if (!saving) onClose()
  }

  const showFileError = Boolean(fileError)

  return (
    <dialog
      aria-labelledby="record-settlement-title"
      className="m-auto max-h-[calc(100svh_-_var(--space-6))] w-[min(100%,40rem)] @container overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-[clamp(var(--space-4),4vw,var(--space-6))] text-[var(--text)] backdrop:bg-[var(--overlay)]"
      onCancel={handleCancel}
      ref={dialogRef}
    >
      <h2 id="record-settlement-title">Registrar pago</h2>
      <form className="mt-[var(--space-4)] flex flex-col gap-[var(--space-3)]" noValidate onSubmit={handleSubmit}>
        <div className="flex flex-col gap-[var(--space-1)] rounded-[var(--radius-sm)] bg-[var(--accent-bg)] p-[var(--space-3)] text-[var(--text-h)]" aria-live="polite">
          <p className="m-0 break-words">
            {transfer.debtorName} paga a {transfer.creditorName}:{' '}
            <strong>{formatSoles(transfer.amountCents)}</strong>
          </p>
          <p className="m-0">
            Estado actual: {transfer.status === 'PAID' ? 'Pagado' : 'Debe'}
          </p>
        </div>

        <label className="flex flex-col gap-[var(--space-1)] font-semibold text-[var(--text-h)]">
          <span>Comprobante (opcional)</span>
          <input
            accept="image/*"
            aria-invalid={showFileError}
            aria-describedby={showFileError ? 'settlement-receipt-error' : undefined}
            className="min-h-11 min-w-0 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] px-[var(--space-3)] py-[var(--space-2)] text-[var(--text-h)]"
            disabled={saving}
            onChange={handleFileChange}
            type="file"
          />
        </label>
        {showFileError && fileError && (
          <p className="m-0 text-[var(--danger)]" id="settlement-receipt-error" role="alert">
            {fileError}
          </p>
        )}

        {previewUrl && imageFile && (
          <div className="flex flex-col gap-[var(--space-2)]">
            <img
              alt={`Comprobante seleccionado: ${imageFile.name}`}
              className="max-h-48 max-w-full w-auto rounded-[var(--radius-sm)] border border-[var(--border)] object-contain"
              src={previewUrl}
            />
            <p className="m-0 flex flex-wrap items-center gap-[var(--space-2)] text-[var(--text-h)]">
              <span className="min-w-0 break-all">{imageFile.name}</span>
              <button
                className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-3)] font-bold text-[var(--text-h)] hover:shadow-[var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={saving}
                onClick={handleRemoveFile}
                type="button"
              >
                Quitar imagen
              </button>
            </p>
          </div>
        )}

        {serverError && (
          <p className="m-0 text-[var(--danger)]" role="alert">
            {serverError}
          </p>
        )}

        <div className="mt-[var(--space-2)] flex flex-wrap justify-end gap-[var(--space-2)] @[40rem]:flex-nowrap">
          <button
            className="min-h-11 flex-[1_1_8rem] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-4)] font-bold text-[var(--text-h)] hover:shadow-[var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60 @[40rem]:flex-[0_1_auto]"
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            Cancelar
          </button>
          <button
            className="min-h-11 flex-[1_1_8rem] rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] px-[var(--space-4)] font-bold text-[var(--text-h)] hover:shadow-[var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60 @[40rem]:flex-[0_1_auto]"
            disabled={saving || Boolean(fileError)}
            type="submit"
          >
            {saving ? 'Guardando…' : 'Guardar pago'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

function RecordSettlementDialog(props: RecordSettlementDialogProps) {
  if (!props.open) return null

  return <OpenRecordSettlementDialog {...props} />
}

export default RecordSettlementDialog