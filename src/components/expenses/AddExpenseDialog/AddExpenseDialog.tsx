import { useEffect, useRef, useState, type FormEvent, type SyntheticEvent } from 'react'
import type { ExpenseParticipant, AddExpenseInput } from '../../../domain/models'

export type { ExpenseParticipant, AddExpenseInput } from '../../../domain/models'

import { formatSoles } from '../../../domain/utils/format-soles'

interface AddExpenseDialogProps {
  open: boolean
  participants: ExpenseParticipant[]
  saving: boolean
  serverError?: string
  onClose: () => void
  onSave: (expense: AddExpenseInput) => void
}

function parseAmountCents(value: string): number | null {
  const normalized = value.trim().replace(',', '.')
  if (!/^\d+(?:\.\d{0,2})?$/.test(normalized)) return null

  const [solesText, centsText = ''] = normalized.split('.')
  const soles = Number(solesText)
  const cents = Number(centsText.padEnd(2, '0'))
  const amountCents = soles * 100 + cents

  return Number.isSafeInteger(amountCents) && amountCents > 0 ? amountCents : null
}

function OpenAddExpenseDialog({
  participants,
  saving,
  serverError,
  onClose,
  onSave,
}: Omit<AddExpenseDialogProps, 'open'>) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [payerId, setPayerId] = useState(participants[0]?.id ?? '')
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    participants.map((participant) => participant.id),
  )
  const [attempted, setAttempted] = useState(false)
  const [touched, setTouched] = useState({ description: false, amount: false, split: false })

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return

    dialog.showModal()
    return () => dialog.close()
  }, [])

  const amountCents = parseAmountCents(amount)
  const selectedParticipants = participants.filter((participant) =>
    selectedIds.includes(participant.id),
  )
  const amountError =
    amountCents === null && (attempted || touched.amount || amount.length > 0)
  const descriptionError =
    !description.trim() && (attempted || touched.description || description.length > 0)
  const splitError =
    selectedParticipants.length === 0 && (attempted || touched.split || selectedIds.length === 0)
  const isValid =
    description.trim().length > 0 && amountCents !== null && selectedParticipants.length > 0

  function toggleParticipant(id: string) {
    setTouched((current) => ({ ...current, split: true }))
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((participantId) => participantId !== id) : [...current, id],
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttempted(true)
    if (!isValid || amountCents === null || saving) return

    onSave({
      description: description.trim(),
      amountCents,
      payerId,
      splitParticipantIds: selectedParticipants.map((participant) => participant.id),
    })
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement, Event>) {
    event.preventDefault()
    if (!saving) onClose()
  }

  const baseShare =
    amountCents !== null && selectedParticipants.length > 0
      ? Math.floor(amountCents / selectedParticipants.length)
      : 0
  const remainder =
    amountCents !== null && selectedParticipants.length > 0
      ? amountCents % selectedParticipants.length
      : 0

  return (
    <dialog
      aria-labelledby="add-expense-title"
      className="m-auto max-h-[calc(100svh_-_var(--space-6))] w-[min(100%,40rem)] @container overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-[clamp(var(--space-4),4vw,var(--space-6))] text-[var(--text)] backdrop:bg-[var(--overlay)]"
      onCancel={handleCancel}
      ref={dialogRef}
    >
        <h2 id="add-expense-title">Agregar gasto</h2>
        <form className="mt-[var(--space-4)] flex flex-col gap-[var(--space-3)]" noValidate onSubmit={handleSubmit}>
          <label className="flex flex-col gap-[var(--space-1)] font-semibold text-[var(--text-h)]">
            <span>Descripción</span>
            <input
              autoComplete="off"
              value={description}
              onBlur={() => setTouched((current) => ({ ...current, description: true }))}
              onChange={(event) => setDescription(event.target.value)}
              className="min-h-11 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] px-[var(--space-3)] py-[var(--space-2)] text-[var(--text-h)]"
              aria-invalid={descriptionError}
              aria-describedby={descriptionError ? 'expense-description-error' : undefined}
            />
          </label>
          {descriptionError && (
            <p className="m-0 text-[var(--danger)]" id="expense-description-error" role="alert">
              Describe el gasto.
            </p>
          )}

          <label className="flex flex-col gap-[var(--space-1)] font-semibold text-[var(--text-h)]">
            <span>Monto (S/)</span>
            <input
              inputMode="decimal"
              value={amount}
              onBlur={() => setTouched((current) => ({ ...current, amount: true }))}
              onChange={(event) => setAmount(event.target.value)}
              className="min-h-11 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] px-[var(--space-3)] py-[var(--space-2)] text-[var(--text-h)]"
              aria-invalid={amountError}
              aria-describedby={amountError ? 'expense-amount-error' : undefined}
            />
          </label>
          {amountError && (
            <p className="m-0 text-[var(--danger)]" id="expense-amount-error" role="alert">
              El monto debe ser mayor que cero.
            </p>
          )}

          <label className="flex flex-col gap-[var(--space-1)] font-semibold text-[var(--text-h)]">
            <span>¿Quién pagó?</span>
            <select className="min-h-11 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] px-[var(--space-3)] py-[var(--space-2)] text-[var(--text-h)]" value={payerId} onChange={(event) => setPayerId(event.target.value)}>
              {participants.map((participant) => (
                <option key={participant.id} value={participant.id}>
                  {participant.name}
                </option>
              ))}
            </select>
          </label>

          <fieldset
            aria-describedby={splitError ? 'expense-split-error' : undefined}
            className="flex min-w-0 flex-wrap gap-x-[var(--space-4)] gap-y-[var(--space-2)] border-0 p-0"
          >
            <legend className="mb-[var(--space-2)] font-bold text-[var(--text-h)]">¿Entre quiénes dividimos?</legend>
            {participants.map((participant) => (
              <label className="inline-flex min-h-11 min-w-0 max-w-full items-center gap-[var(--space-2)]" key={participant.id}>
                <input
                  aria-describedby={splitError ? 'expense-split-error' : undefined}
                  aria-invalid={splitError}
                  checked={selectedIds.includes(participant.id)}
                  onBlur={() => setTouched((current) => ({ ...current, split: true }))}
                  onChange={() => toggleParticipant(participant.id)}
                  className="size-5 accent-[var(--accent)]"
                  type="checkbox"
                />
                <span className="break-words">{participant.name}</span>
              </label>
            ))}
          </fieldset>
          {splitError && (
            <p className="m-0 text-[var(--danger)]" id="expense-split-error" role="alert">
              Selecciona al menos una persona.
            </p>
          )}

          {amountCents !== null && selectedParticipants.length > 0 && (
            <div className="flex flex-col gap-[var(--space-1)] rounded-[var(--radius-sm)] bg-[var(--accent-bg)] p-[var(--space-3)] text-[var(--text-h)]" aria-live="polite">
              {selectedParticipants.map((participant, index) => {
                const share = baseShare + (index < remainder ? 1 : 0)
                return (
                  <p className="m-0 break-words" key={participant.id}>
                    {participant.name}: {formatSoles(share)}
                  </p>
                )
              })}
              {remainder > 0 && (
                <p className="m-0 break-words">
                  {remainder === 1 ? 'El centavo sobrante va a ' : 'Los centavos sobrantes van a '}
                  {selectedParticipants
                    .slice(0, remainder)
                    .map((participant) => participant.name)
                    .join(', ')}
                  .
                </p>
              )}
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
              className="min-h-11 flex-[1_1_8rem] rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] px-[var(--space-4)] font-bold text-[var(--bg)] hover:shadow-[var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60 @[40rem]:flex-[0_1_auto]"
              disabled={saving}
              type="submit"
            >
              {saving ? 'Guardando…' : 'Guardar gasto'}
            </button>
          </div>
        </form>
    </dialog>
  )
}

function AddExpenseDialog(props: AddExpenseDialogProps) {
  if (!props.open) return null

  return <OpenAddExpenseDialog {...props} />
}

export default AddExpenseDialog
