import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { SettlementStatus, SettlementTransfer } from '../../../domain/models'
import {
  RECEIPT_ALLOWED_MIME_TYPES,
  RECEIPT_MAX_BYTES,
} from '../../../domain/receipt-storage'
import { formatSoles } from '../../../domain/utils/format-soles'

export interface SettlementSaveInput {
  status: SettlementStatus
  file?: File
  removeImage: boolean
}

interface SettlementItemProps {
  transfer: SettlementTransfer
  onSave?: (input: SettlementSaveInput) => Promise<void>
}

function validateSelectedFile(file: File): string | null {
  if (
    !(RECEIPT_ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)
  ) {
    return 'Formato no válido. Usa una imagen JPG, PNG o WebP.'
  }
  if (file.size <= 0 || file.size > RECEIPT_MAX_BYTES) {
    return 'La imagen debe pesar más de 0 bytes y como máximo 5 MB.'
  }
  return null
}

function SettlementItem({ transfer, onSave }: SettlementItemProps) {
  const statusId = useId()
  const fileId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const savedStatus: SettlementStatus = transfer.status ?? 'OWE'
  const [status, setStatus] = useState<SettlementStatus>(savedStatus)
  const [file, setFile] = useState<File | undefined>()
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const previewUrlRef = useRef<string | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
      }
    }
  }, [])

  function selectFile(selected: File | undefined) {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    if (selected) {
      const url = URL.createObjectURL(selected)
      previewUrlRef.current = url
      setPreviewUrl(url)
    } else {
      setPreviewUrl(null)
    }
    setFile(selected)
  }

  function handleFileChange(selected: File | undefined) {
    setError(null)
    setRemoveImage(false)
    selectFile(selected)
  }

  function clearSelectedFile() {
    selectFile(undefined)
    setError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!onSave || saving) return

    if (file) {
      const fileError = validateSelectedFile(file)
      if (fileError) {
        setError(fileError)
        return
      }
    }

    setSaving(true)
    setError(null)
    try {
      await onSave({ status, file, removeImage })
      selectFile(undefined)
      setRemoveImage(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'No se pudo guardar la liquidación. Inténtalo de nuevo.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <li className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-[var(--space-4)] text-[var(--text-h)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
        <span>
          {transfer.debtorName} paga a {transfer.creditorName}
        </span>
        <div className="flex items-center gap-[var(--space-3)]">
          <span
            className={
              savedStatus === 'PAID'
                ? 'rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--accent-bg)] px-[var(--space-2)] py-[var(--space-1)] text-[0.75rem] font-bold uppercase tracking-wide text-[var(--accent)]'
                : 'rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-muted)] px-[var(--space-2)] py-[var(--space-1)] text-[0.75rem] font-bold uppercase tracking-wide text-[var(--text)]'
            }
          >
            {savedStatus}
          </span>
          <strong className="whitespace-nowrap">{formatSoles(transfer.amountCents)}</strong>
        </div>
      </div>

      {transfer.imageUrl && (
        <a
          className="flex w-fit items-center gap-[var(--space-3)] text-[var(--accent)]"
          href={transfer.imageUrl}
          rel="noreferrer"
          target="_blank"
        >
          <img
            alt="Comprobante de la liquidación"
            className="h-16 w-16 rounded-[var(--radius-sm)] border border-[var(--border)] object-cover"
            src={transfer.imageUrl}
          />
          <span className="font-bold underline">Ver comprobante</span>
        </a>
      )}

      {onSave && (
        <form className="flex flex-col gap-[var(--space-3)]" onSubmit={(event) => void handleSubmit(event)}>
          <div className="flex flex-col gap-[var(--space-1)]">
            <label className="font-bold" htmlFor={statusId}>
              Estado
            </label>
            <select
              className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] px-[var(--space-3)]"
              id={statusId}
              onChange={(event) => setStatus(event.target.value as SettlementStatus)}
              value={status}
            >
              <option value="OWE">OWE</option>
              <option value="PAID">PAID</option>
            </select>
          </div>

          <div className="flex flex-col gap-[var(--space-1)]">
            <label className="font-bold" htmlFor={fileId}>
              Comprobante (opcional)
            </label>
            <input
              accept="image/jpeg,image/png,image/webp"
              className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] px-[var(--space-3)] py-[var(--space-2)]"
              id={fileId}
              onChange={(event) => handleFileChange(event.target.files?.[0])}
              ref={fileInputRef}
              type="file"
            />
          </div>

          {previewUrl && (
            <div className="flex flex-wrap items-center gap-[var(--space-3)]">
              <img
                alt="Vista previa del comprobante seleccionado"
                className="h-24 w-24 rounded-[var(--radius-sm)] border border-[var(--border)] object-cover"
                src={previewUrl}
              />
              <button
                className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-4)] font-bold text-[var(--text-h)]"
                onClick={clearSelectedFile}
                type="button"
              >
                Quitar imagen
              </button>
            </div>
          )}

          {transfer.imageUrl && !file && !removeImage && (
            <button
              className="min-h-11 w-fit rounded-[var(--radius-sm)] border border-[var(--danger)] bg-[var(--surface)] px-[var(--space-4)] font-bold text-[var(--danger)]"
              onClick={() => setRemoveImage(true)}
              type="button"
            >
              Quitar comprobante
            </button>
          )}

          {removeImage && (
            <p className="m-0 text-[var(--text)]">
              El comprobante se quitará al guardar.
            </p>
          )}

          {error && (
            <p className="m-0 rounded-[var(--radius-sm)] border border-[var(--danger)] bg-[var(--danger-bg)] p-[var(--space-3)] text-[var(--danger)]" role="alert">
              {error}
            </p>
          )}

          <button
            className="min-h-11 w-fit rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] px-[var(--space-4)] font-bold text-[var(--bg)] hover:shadow-[var(--shadow)] disabled:opacity-60"
            disabled={saving}
            type="submit"
          >
            {saving ? 'Guardando…' : 'Guardar liquidación'}
          </button>
        </form>
      )}
    </li>
  )
}

export default SettlementItem
