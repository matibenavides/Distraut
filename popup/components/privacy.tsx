import InfoCircleOutlined from "@ant-design/icons/es/icons/InfoCircleOutlined"
import { Button, Tag } from "antd"
import { useRef, type Ref } from "react"

import {
  activateDistraut,
  clearStatistics,
  setStatisticsEnabled
} from "../../lib/storage/privacy"
import type { Save } from "../types"

type PrivacyProps = {
  busy: boolean
  save: Save
}

type DeleteProps = PrivacyProps & { onDeleted: () => void }

export function DeleteStatistics({ busy, save, onDeleted }: DeleteProps) {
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
              if (await save(clearStatistics)) onDeleted()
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
        <h2>Acerca de</h2>
        <Tag className="distraut-tag--primary">
          Versión {chrome.runtime.getManifest().version}
        </Tag>
      </div>
      <p>
        Reduce las distracciones en YouTube y organiza tus sesiones de
        concentración.
      </p>
      <div className="privacy-option">
        <div>
          <strong>Privacidad local</strong>
          <p>Tus datos permanecen en tu navegador.</p>
        </div>
        <a
          className="policy-link"
          href="https://matibenavides.github.io/Distraut/"
          target="_blank"
          rel="noopener noreferrer">
          <strong>Política de privacidad</strong>
          <small>Conoce cómo Distraut usa tus datos.</small>
        </a>
      </div>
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
  hasStatistics,
  aboutLink,
  openAbout,
  busy,
  error,
  save,
  onDeleted,
  close,
  onActivate
}: DeleteProps & {
  enabled: boolean
  hasStatistics: boolean
  aboutLink: Ref<HTMLButtonElement>
  openAbout: () => void
  error: string
  close: (saved: boolean) => void
  onActivate?: () => void
}) {
  return (
    <>
      <div className="row">
        {!onActivate && (
          <button
            type="button"
            className="back"
            disabled={busy}
            onClick={() => close(false)}>
            ‹ Volver
          </button>
        )}
        <button
          type="button"
          ref={aboutLink}
          className="about-link"
          title="Acerca de Distraut y política de privacidad"
          onClick={openAbout}>
          <InfoCircleOutlined aria-hidden="true" />
          Acerca de
        </button>
      </div>
      <div className="statistics-content statistics-privacy">
        <div className="row">
          <h2>Registro de estadísticas</h2>
          <Tag className={enabled ? "distraut-tag--accent" : undefined}>
            {enabled ? "Activado" : "Desactivado"}
          </Tag>
        </div>
        <p>
          Tiempo diario de reproducción y concentración. Recuento semanal de
          videos y Shorts ocultos.
        </p>
        <div className="privacy-option">
          <div>
            <strong>Reproducción</strong>
            <p>
              Cada pestaña suma tiempo, incluso en segundo plano y fuera de tus
              sesiones.
            </p>
          </div>
          <div>
            <strong>Almacenamiento local</strong>
            <p>
              Los totales se conservan hasta 12 meses.
              {enabled && " Desactivar el registro no los borra."}
            </p>
          </div>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
      <div className="row statistics-footer">
        {onActivate && <small>Primero activa Distraut en Sesión.</small>}
        {hasStatistics && (
          <DeleteStatistics busy={busy} save={save} onDeleted={onDeleted} />
        )}
        {onActivate ? (
          <Button onClick={onActivate}>Ir a Sesión</Button>
        ) : (
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              if (await save(() => setStatisticsEnabled(!enabled))) close(true)
            }}>
            {enabled ? "Desactivar estadísticas" : "Activar estadísticas"}
          </button>
        )}
      </div>
    </>
  )
}
