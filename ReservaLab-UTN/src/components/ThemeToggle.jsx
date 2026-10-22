import { useEffect, useState } from 'react'

function obtenerTemaInicial() {
  const temaGuardado = localStorage.getItem('qualitylab-tema')
  if (temaGuardado === 'dark' || temaGuardado === 'light') return temaGuardado

  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

function ThemeToggle({ className = '' }) {
  const [tema, setTema] = useState(obtenerTemaInicial)
  const esOscuro = tema === 'dark'

  useEffect(() => {
    document.documentElement.dataset.theme = tema
    document.documentElement.style.colorScheme = tema
    localStorage.setItem('qualitylab-tema', tema)
  }, [tema])

  return (
    <button
      type="button"
      className={`theme-toggle ${className}`.trim()}
      onClick={() => setTema(esOscuro ? 'light' : 'dark')}
      aria-label={esOscuro ? 'Activar modo claro' : 'Activar modo oscuro'}
      aria-pressed={esOscuro}
      title={esOscuro ? 'Activar modo claro' : 'Activar modo oscuro'}
    >
      {esOscuro ? <IconoSol /> : <IconoLuna />}
      <span className="theme-toggle-label">
        {esOscuro ? 'Modo claro' : 'Modo oscuro'}
      </span>
    </button>
  )
}

function IconoLuna() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" />
    </svg>
  )
}

function IconoSol() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41" />
    </svg>
  )
}

export default ThemeToggle
