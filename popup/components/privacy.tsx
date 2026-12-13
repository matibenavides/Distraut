import { Button, message, Tag } from "antd"
import { useRef } from "react"

import {
  activateDistraut,
  clearStatistics,
  setStatisticsEnabled
} from "../../lib/storage"
import type { Save } from "../types"

type PrivacyProps = {
  busy: boolean
  save: Save
}

export function DeleteStatistics({ busy, save }: PrivacyProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <Button
        type="link"
        size="small"
        className="clear-statistics"
        disabled={busy}
        onClick={() => dialog.current?.showModal()}>
        Eliminar estadísticas
      </Button>
      <dialog
        className="clear-dialog"
        ref={dialog}
        aria-labelledby="clear-title"
        aria-describedby="clear-description">
        <h2 id="clear-title">¿Eliminar todas tus estadísticas?</h2>
        <p id="clear-description">
          Se borrarán tus tiempos y recuentos. Tus filtros, tu sesión y la
          opción de registro se mantendrán. Esta acción no se puede deshacer.
        </p>
        <div className="row privacy-actions">
          <Button onClick={() => dialog.current?.close()}>Cancelar</Button>
          <Button
            danger
            type="primary"
            disabled={busy}
            onClick={async () => {
              dialog.current?.close()
              if (await save(clearStatistics))
                message.success("Estadísticas eliminadas")
            }}>
            Eliminar
          </Button>
        </div>
      </dialog>
    </>
  )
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
          Distraut compara títulos y canales con tus filtros. Si pides
          sugerencias, revisa la página sin guardar tu historial.
        </p>
        <strong>Qué se guarda en este navegador</strong>
        <p>
          Tus filtros, colecciones, ajustes y el estado de tu sesión. Si
          exportas una colección, se descarga un archivo con tus filtros.
        </p>
        <strong>Si activas las estadísticas</strong>
        <p>
          Distraut suma a diario el tiempo de reproducción y concentración.
          Cuenta por semana los videos y Shorts ocultos. Guarda los totales
          cifrados hasta 12 meses. Puedes borrarlos en Estadísticas.
        </p>
        <p>Distraut no envía estos datos a servidores ni a terceros.</p>
        <a
          className="policy-link"
          href="https://matibenavides.github.io/Distraut/"
          target="_blank"
          rel="noopener noreferrer">
          Política de privacidad completa <span aria-hidden="true">↗</span>
        </a>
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
        Los totales se guardan cifrados aquí hasta 12 meses, aunque desactives
        el registro. Puedes borrarlos cuando quieras.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {onActivate ? (
        <div className="privacy-actions">
          <small>
            Para registrar estadísticas, activa primero Distraut en Sesión.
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
