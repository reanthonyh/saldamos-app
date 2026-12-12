import { useLayoutEffect, useState } from 'react'

type Theme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'saldamos-theme'

function getInitialTheme(): Theme {
  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)
  if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function Navbar() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  return (
    <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--surface)]/95 shadow-[var(--shadow)] backdrop-blur transition-colors duration-200">
      <nav
        aria-label="Navegación principal"
        className="mx-auto flex min-h-18 w-full max-w-[72rem] items-center justify-between gap-[var(--space-4)] px-[clamp(var(--space-4),5vw,var(--space-7))]"
      >
        <a
          aria-label="Saldamos, ir al inicio"
          className="group inline-flex min-h-11 items-center gap-[var(--space-3)] rounded-[var(--radius-sm)] font-bold text-[var(--text-h)] no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          href="/"
        >
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-[var(--radius-md)] bg-[var(--accent)] text-lg text-[var(--bg)] shadow-[var(--shadow)] transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-105"
          >
            S
          </span>
          <span className="flex flex-col">
            <span className="text-xl leading-tight">Saldamos</span>
            <span className="hidden text-xs font-medium text-[var(--text)] sm:inline">
              Gastos compartidos, cuentas claras
            </span>
          </span>
        </a>
        <div className="flex items-center gap-[var(--space-2)]">
          <a
            className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] px-[var(--space-4)] font-semibold text-[var(--text-h)] no-underline transition-colors hover:bg-[var(--accent-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            href="/"
          >
            Inicio
          </a>
          <button
            aria-label={`Cambiar a tema ${theme === 'dark' ? 'claro' : 'oscuro'}`}
            aria-pressed={theme === 'dark'}
            className="inline-flex min-h-11 items-center gap-[var(--space-2)] rounded-full border border-[var(--border)] bg-[var(--surface)] px-[var(--space-3)] font-semibold text-[var(--text-h)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
            type="button"
          >
            <svg
              aria-hidden="true"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
              viewBox="0 0 24 24"
            >
              {theme === 'dark' ? (
                <>
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
                </>
              ) : (
                <path d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5 8.5 8.5 0 1 0 20.5 15.2Z" />
              )}
            </svg>
            <span className="hidden sm:inline">
              Tema {theme === 'dark' ? 'oscuro' : 'claro'}
            </span>
          </button>
        </div>
      </nav>
    </header>
  )
}

export default Navbar
