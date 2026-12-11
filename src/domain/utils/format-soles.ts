export function formatSoles(amountCents: number): string {
  const absoluteCents = Math.abs(amountCents)
  const soles = Math.floor(absoluteCents / 100).toLocaleString('es-PE')
  const cents = String(absoluteCents % 100).padStart(2, '0')
  return `S/ ${soles}.${cents}`
}
