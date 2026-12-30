import ClockCircleOutlined from "@ant-design/icons/es/icons/ClockCircleOutlined"
import PlaySquareOutlined from "@ant-design/icons/es/icons/PlaySquareOutlined"
import StopOutlined from "@ant-design/icons/es/icons/StopOutlined"
import { Button, Tag } from "antd"
import { useRef, type ReactNode } from "react"

import {
  activateDistraut,
  clearStatistics,
  setStatisticsEnabled
} from "../../lib/storage/privacy"
import type { Save } from "../types"

const policyUrl = "https://matibenavides.github.io/Distraut/privacidad.html"

const dataNotice =
  "Distraut lee los títulos y canales de YouTube para filtrar videos y sugerirte filtros. Los datos quedan en tu navegador y no se comparten de ningún modo."

const features = [
  {
    Icon: ClockCircleOutlined,
    title: "Pomodoro a tu medida",
    text: "Elige cuánto concentrarte y descansar. Los filtros se pausan en cada descanso."
  },
  {
    Icon: StopOutlined,
    title: "Filtros por palabra o canal",
    text: "Oculta los videos que no quieres ver, con o sin pomodoro."
  },
  {
    Icon: PlaySquareOutlined,
    title: "Shorts y sugeridos",
    text: "Ocúltalos cuando quieras."
  }
]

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
          <strong>Tus datos</strong>
          <p>{dataNotice}</p>
        </div>
        <a
          className="policy-link"
          href={policyUrl}
          target="_blank"
          rel="noopener noreferrer">
          <strong>Política de privacidad</strong>
          <small>Conoce cómo Distraut usa tus datos.</small>
        </a>
      </div>
    </div>
  )
}

export function Welcome({
  busy,
  save,
  error,
  themeToggle
}: PrivacyProps & { error: string; themeToggle: ReactNode }) {
  return (
    <div className="welcome">
      <div className="row">
        <h1>Distraut</h1>
        {themeToggle}
      </div>
      <h2>Concéntrate sin distracciones en YouTube</h2>
      <ul>
        {features.map(({ Icon, title, text }) => (
          <li key={title}>
            <Icon aria-hidden="true" />
            <div>
              <strong>{title}</strong>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ul>
      <p id="data-notice" className="data-notice">
        {dataNotice}
      </p>
      <p id="reload-notice">
        Si ya tienes YouTube abierto, recarga la página después de aceptar.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <Button
        block
        type="primary"
        aria-describedby="data-notice reload-notice"
        disabled={busy}
        onClick={() => save(activateDistraut)}>
        Aceptar y empezar
      </Button>
      <a
        className="policy-link"
        href={policyUrl}
        target="_blank"
        rel="noopener noreferrer">
        Política de privacidad
      </a>
    </div>
  )
}

export function StatisticsPrivacy({
  enabled,
  hasStatistics,
  busy,
  error,
  save,
  onDeleted,
  close
}: DeleteProps & {
  enabled: boolean
  hasStatistics: boolean
  error: string
  close: (saved: boolean) => void
}) {
  return (
    <>
      <button
        type="button"
        className="back"
        disabled={busy}
        onClick={() => close(false)}>
        ‹ Volver
      </button>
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
        {hasStatistics && (
          <DeleteStatistics busy={busy} save={save} onDeleted={onDeleted} />
        )}
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            if (await save(() => setStatisticsEnabled(!enabled))) close(true)
          }}>
          {enabled ? "Desactivar estadísticas" : "Activar estadísticas"}
        </button>
      </div>
    </>
  )
}
