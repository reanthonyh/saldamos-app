function Footer() {
  return (
    <footer className="relative mt-auto @container overflow-hidden border-t border-[var(--border)] bg-[var(--surface)] transition-colors duration-200">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-border)] to-transparent"
      />
      <div className="mx-auto flex w-full max-w-[72rem] flex-col gap-[var(--space-4)] px-[clamp(var(--space-4),5vw,var(--space-7))] py-[var(--space-5)] @[48rem]:flex-row @[48rem]:items-center @[48rem]:justify-between">
        <div className="flex items-center gap-[var(--space-3)]">
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded-full bg-[var(--accent-bg)] font-bold text-[var(--accent)]"
          >
            S
          </span>
          <div>
            <p className="m-0 font-bold text-[var(--text-h)]">Saldamos</p>
            <p className="m-0 text-sm text-[var(--text)]">
              Cuentas claras para compartir gastos.
            </p>
          </div>
        </div>
        <a
          className="inline-flex min-h-11 w-fit items-center rounded-[var(--radius-sm)] px-[var(--space-3)] font-semibold text-[var(--text-h)] no-underline transition-colors hover:bg-[var(--accent-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          href="/"
        >
          Volver al inicio
        </a>
      </div>
    </footer>
  )
}

export default Footer
