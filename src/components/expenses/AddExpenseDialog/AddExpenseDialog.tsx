import { useEffect, useRef, useState, type FormEvent, type SyntheticEvent } from 'react'
import './AddExpenseDialog.css'

export interface ExpenseParticipant {
  id: string
  name: string
}

export interface AddExpenseInput {
  description: string
  amountCents: number
  payerId: string
  splitParticipantIds: string[]
}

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

function formatSoles(amountCents: number) {
  const soles = Math.floor(amountCents / 100).toLocaleString('es-PE')
  const cents = String(amountCents % 100).padStart(2, '0')
  return `S/ ${soles}.${cents}`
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
      className="add-expense-dialog"
      onCancel={handleCancel}
      ref={dialogRef}
    >
        <h2 id="add-expense-title">Agregar gasto</h2>
        <form className="add-expense-dialog__form" noValidate onSubmit={handleSubmit}>
          <label className="add-expense-dialog__field">
            <span>Descripción</span>
            <input
              autoComplete="off"
              value={description}
              onBlur={() => setTouched((current) => ({ ...current, description: true }))}
              onChange={(event) => setDescription(event.target.value)}
              aria-invalid={descriptionError}
              aria-describedby={descriptionError ? 'expense-description-error' : undefined}
            />
          </label>
          {descriptionError && (
            <p className="add-expense-dialog__error" id="expense-description-error" role="alert">
              Describe el gasto.
            </p>
          )}

          <label className="add-expense-dialog__field">
            <span>Monto (S/)</span>
            <input
              inputMode="decimal"
              value={amount}
              onBlur={() => setTouched((current) => ({ ...current, amount: true }))}
              onChange={(event) => setAmount(event.target.value)}
              aria-invalid={amountError}
              aria-describedby={amountError ? 'expense-amount-error' : undefined}
            />
          </label>
          {amountError && (
            <p className="add-expense-dialog__error" id="expense-amount-error" role="alert">
              El monto debe ser mayor que cero.
            </p>
          )}

          <label className="add-expense-dialog__field">
            <span>¿Quién pagó?</span>
            <select value={payerId} onChange={(event) => setPayerId(event.target.value)}>
              {participants.map((participant) => (
                <option key={participant.id} value={participant.id}>
                  {participant.name}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="add-expense-dialog__split">
            <legend>¿Entre quiénes dividimos?</legend>
            {participants.map((participant) => (
              <label className="add-expense-dialog__checkbox" key={participant.id}>
                <input
                  checked={selectedIds.includes(participant.id)}
                  onBlur={() => setTouched((current) => ({ ...current, split: true }))}
                  onChange={() => toggleParticipant(participant.id)}
                  type="checkbox"
                />
                <span>{participant.name}</span>
              </label>
            ))}
          </fieldset>
          {splitError && (
            <p className="add-expense-dialog__error" role="alert">
              Selecciona al menos una persona.
            </p>
          )}

          {amountCents !== null && selectedParticipants.length > 0 && (
            <div className="add-expense-dialog__preview" aria-live="polite">
              {selectedParticipants.map((participant, index) => {
                const share = baseShare + (index < remainder ? 1 : 0)
                return (
                  <p key={participant.id}>
                    {participant.name}: {formatSoles(share)}
                  </p>
                )
              })}
              {remainder > 0 && (
                <p>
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
            <p className="add-expense-dialog__error" role="alert">
              {serverError}
            </p>
          )}

          <div className="add-expense-dialog__actions">
            <button
              className="add-expense-dialog__cancel"
              disabled={saving}
              onClick={onClose}
              type="button"
            >
              Cancelar
            </button>
            <button
              className="add-expense-dialog__save"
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
