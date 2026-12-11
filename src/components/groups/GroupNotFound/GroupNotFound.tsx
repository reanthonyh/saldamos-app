function GroupNotFound() {
  return (
    <main className="flex min-h-svh items-center justify-center p-[var(--space-4)]">
      <section className="flex w-[min(100%,36rem)] flex-col gap-[var(--space-5)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-[clamp(var(--space-4),5vw,var(--space-7))] text-center">
        <h1>No encontramos este grupo. Revisa el enlace o el código.</h1>
        <a className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] px-[var(--space-4)] font-bold text-[var(--bg)] no-underline hover:shadow-[var(--shadow)]" href="/">Volver a Inicio</a>
      </section>
    </main>
  )
}

export default GroupNotFound
