import { savePrivacyChoice } from "../../lib/storage"
import type { Save } from "../types"

type PrivacyProps = {
  busy: boolean
  error: string
  save: Save
}

function DataDetails() {
  return (
    <details className="data-details">
      <summary>Más sobre privacidad</summary>
      <p>
        Los títulos y canales se comparan con tus filtros. Si pides sugerencias,
        Distraut usa los identificadores de los videos para evitar duplicados.
        Solo se guardan las reglas que elijas.
      </p>
      <p>
        Tus colecciones, preferencias y el estado de la sesión quedan en este
        navegador. Si exportas una colección, se descarga un archivo con sus
        filtros.
      </p>
    </details>
  )
}

export function Privacy({ busy, error, save }: PrivacyProps) {
  return (
    <main className="popup privacy-intro">
      <h1>Distraut</h1>
      <p>
        Para filtrar videos y sugerirte reglas, Distraut lee títulos y nombres
        de canales en YouTube. Guarda tus filtros, ajustes y sesión en este
        navegador, sin enviar datos a terceros.
      </p>
      <DataDetails />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="row privacy-actions">
        <button disabled={busy} onClick={() => window.close()}>
          Ahora no
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={() => save(() => savePrivacyChoice(false))}>
          Aceptar y continuar
        </button>
      </div>
    </main>
  )
}

export function StatisticsPrivacy({
  enabled,
  busy,
  error,
  save,
  close
}: PrivacyProps & { enabled: boolean; close: (saved: boolean) => void }) {
  return (
    <div className="statistics-privacy">
      <h2>Estadísticas locales</h2>
      <p>
        Consulta cuánto tiempo pasas en YouTube y cuánto dedicas a concentrarte.
      </p>
      <div className="privacy-option">
        <strong>Tiempo diario</strong>
        <p>
          Suma la reproducción de cada pestaña, incluso en segundo plano y fuera
          de las sesiones. La concentración excluye pausas y descansos.
        </p>
        <strong>Contenido ocultado</strong>
        <p>
          Cuenta videos y Shorts por semana. Usa sus identificadores en memoria
          para evitar duplicados.
        </p>
      </div>
      <p>
        Solo se guardan los totales en este navegador. Al desactivar el registro
        conservas los datos anteriores.
      </p>
      <DataDetails />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="row privacy-actions">
        <button disabled={busy} onClick={() => close(false)}>
          {enabled ? "Volver" : "Ahora no"}
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            if (await save(() => savePrivacyChoice(!enabled))) close(true)
          }}>
          {enabled ? "Desactivar estadísticas" : "Activar estadísticas"}
        </button>
      </div>
    </div>
  )
}
