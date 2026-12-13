import { Button, Tag } from "antd"

import { activateDistraut, setStatisticsEnabled } from "../../lib/storage"
import type { Save } from "../types"

type PrivacyProps = {
  busy: boolean
  save: Save
}

export function About({ onBack }: { onBack: () => void }) {
  return (
    <div className="about">
      <button type="button" className="back" autoFocus onClick={onBack}>
        ‹ Volver
      </button>
      <div className="row">
        <h2>Acerca de Distraut</h2>
        <Tag color="purple">Versión {chrome.runtime.getManifest().version}</Tag>
      </div>
      <p>
        Elige qué videos ocultar en YouTube y organiza tus sesiones de
        concentración con descansos.
      </p>
      <section>
        <h2>Privacidad</h2>
        <p>
          Distraut compara los títulos y nombres de canales con tus filtros.
          Cuando pides sugerencias, revisa los videos de la página sin guardar
          tu historial.
        </p>
        <strong>Qué se guarda en este navegador</strong>
        <p>
          Tus filtros, colecciones, ajustes y el estado de tu sesión. Si
          exportas una colección, se descarga un archivo con tus filtros.
        </p>
        <strong>Si activas las estadísticas</strong>
        <p>
          Distraut suma cada día el tiempo de reproducción y de concentración.
          También cuenta por semana los videos y Shorts que oculta. Puedes
          desactivar el registro en Estadísticas.
        </p>
        <p>
          Distraut no envía estos datos a servidores externos ni los comparte
          con terceros.
        </p>
      </section>
    </div>
  )
}

export function Activation({ busy, save }: PrivacyProps) {
  return (
    <div className="activation">
      <p id="activation-info">
        Distraut lee títulos y canales de YouTube en tu navegador para filtrar
        videos y sugerirte reglas.
      </p>
      <Button
        block
        type="primary"
        id="activate-distraut"
        aria-describedby="activation-info"
        disabled={busy}
        onClick={() => save(activateDistraut)}>
        Activar Distraut
      </Button>
    </div>
  )
}

export function StatisticsPrivacy({
  enabled,
  busy,
  error,
  save,
  close,
  onActivate
}: PrivacyProps & {
  enabled: boolean
  error: string
  close: (saved: boolean) => void
  onActivate?: () => void
}) {
  return (
    <div className="statistics-privacy">
      <h2>Conoce tus hábitos</h2>
      <p>
        Consulta cuánto tiempo dedicas a YouTube, cuánto estudias y cuántos
        videos has ocultado.
      </p>
      <div className="privacy-option">
        <strong>Tiempo diario</strong>
        <p>
          Cada pestaña suma tiempo mientras reproduce videos, incluso en segundo
          plano y fuera de tus sesiones. El tiempo de concentración excluye
          pausas y descansos.
        </p>
        <strong>Contenido oculto</strong>
        <p>
          Distraut cuenta los videos y Shorts que oculta cada semana sin guardar
          una lista de lo que ves.
        </p>
      </div>
      <p>
        Los totales se guardan solo en este navegador. Puedes desactivar el
        registro cuando quieras y conservar los datos anteriores.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {onActivate ? (
        <div className="privacy-actions">
          <small>
            Primero activa Distraut en Sesión. Después podrás elegir si quieres
            registrar tus estadísticas.
          </small>
          <Button onClick={onActivate}>Ir a Sesión</Button>
        </div>
      ) : (
        <div className="row privacy-actions">
          <button disabled={busy} onClick={() => close(false)}>
            Volver
          </button>
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              if (await save(() => setStatisticsEnabled(!enabled))) close(true)
            }}>
            {enabled ? "Desactivar estadísticas" : "Activar estadísticas"}
          </button>
        </div>
      )}
    </div>
  )
}
