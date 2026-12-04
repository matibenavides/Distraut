import CaretRightFilled from "@ant-design/icons/es/icons/CaretRightFilled"
import MutedOutlined from "@ant-design/icons/es/icons/MutedOutlined"
import PauseCircleFilled from "@ant-design/icons/es/icons/PauseCircleFilled"
import PauseOutlined from "@ant-design/icons/es/icons/PauseOutlined"
import PlayCircleOutlined from "@ant-design/icons/es/icons/PlayCircleOutlined"
import SoundOutlined from "@ant-design/icons/es/icons/SoundOutlined"
import { Button, Checkbox, Statistic } from "antd"
import { useState } from "react"

import {
  breakMinutes,
  focusPeriods,
  getSessionTiming,
  maximumSessionMinutes,
  minimumBreakSession,
  sessionPhaseLabels
} from "../../../lib/session"
import {
  endStudySession,
  setPauseVideo,
  setSessionSounds,
  setStudySessionPaused,
  startStudySession
} from "../../../lib/storage"
import type { StoredState } from "../../../types/filter"
import type { Save } from "../../types"
import { DurationPicker } from "./duration-picker"

const maxPlanSegments = focusPeriods(maximumSessionMinutes, true).length * 2 - 1

export function StudySession({
  state,
  save,
  now
}: {
  state: StoredState
  save: Save
  now: number
}) {
  const [minutes, setMinutes] = useState<number | null>(30)
  const [includeBreaks, setIncludeBreaks] = useState(true)
  const pauseVideo = state.pauseVideo ?? true
  const sounds = state.sessionSounds ?? true
  const VideoIcon = pauseVideo ? PauseCircleFilled : PlayCircleOutlined
  const SoundIcon = sounds ? SoundOutlined : MutedOutlined
  const timing = getSessionTiming(state.session, now)
  const active = timing && !timing.finished
  const validMinutes =
    minutes !== null &&
    Number.isInteger(minutes) &&
    minutes >= 5 &&
    minutes <= maximumSessionMinutes
  const allowBreaks = validMinutes && minutes >= minimumBreakSession
  const label = timing ? sessionPhaseLabels[timing.phase] : "Prepara tu sesión"
  const plan =
    !active && validMinutes
      ? focusPeriods(minutes, allowBreaks && includeBreaks)
      : []
  const restMinutes = Math.max(0, plan.length - 1) * breakMinutes
  const segments = plan.flatMap((duration, index) =>
    index === 0 ? [duration] : [breakMinutes, duration]
  )
  return (
    <section
      className="session-panel"
      data-phase={timing?.phase}
      aria-labelledby="session-title">
      <div className="session-face">
        <div className="session-heading">
          <h2 id="session-title" aria-live="polite">
            {label}
          </h2>
          <div className="session-option-toggles">
            <Button
              className="session-option-toggle"
              type="text"
              htmlType="button"
              aria-label="Pausar video automáticamente"
              aria-pressed={pauseVideo}
              title={
                pauseVideo
                  ? "Pausa automática activada: detiene el video al descansar o finalizar"
                  : "Pausa automática desactivada: el video sigue reproduciéndose"
              }
              onClick={() => save(() => setPauseVideo(!pauseVideo))}>
              <VideoIcon key={String(pauseVideo)} aria-hidden="true" />
            </Button>
            <Button
              className="session-option-toggle"
              type="text"
              htmlType="button"
              aria-label="Avisos sonoros"
              aria-pressed={sounds}
              title={
                sounds
                  ? "Avisos sonoros activados"
                  : "Avisos sonoros desactivados"
              }
              onClick={() => save(() => setSessionSounds(!sounds))}>
              <SoundIcon key={String(sounds)} aria-hidden="true" />
            </Button>
          </div>
        </div>
        {active ? (
          <>
            <div className="session-readout">
              {!timing.paused ? (
                <Statistic.Timer
                  key={timing.nextBoundary}
                  className="session-clock"
                  type="countdown"
                  value={timing.nextBoundary}
                  format="HH:mm:ss"
                  title={
                    timing.resting
                      ? `Descanso ${timing.period} de ${timing.periodCount - 1}`
                      : `Período ${timing.period} de ${timing.periodCount}`
                  }
                />
              ) : (
                <Statistic
                  className="session-clock"
                  title="Tiempo restante en pausa"
                  value={timing.remaining}
                  formatter={() =>
                    new Date(timing.remaining).toISOString().slice(11, 19)
                  }
                />
              )}
            </div>
            <div className="session-progress-label">
              <span>Sesión completa</span>
              <span>
                {Math.floor(timing.elapsed / 60000)} de{" "}
                {Math.round(timing.duration / 60000)} min
              </span>
            </div>
            <progress
              aria-label="Progreso de la sesión completa"
              max={timing.duration}
              value={timing.elapsed}
            />
          </>
        ) : (
          <form
            id="session-setup"
            onSubmit={(e) => {
              e.preventDefault()
              if (!validMinutes) return
              save(() =>
                startStudySession(minutes, allowBreaks && includeBreaks)
              )
            }}>
            <label htmlFor="session-minutes">Duración total</label>
            <DurationPicker minutes={minutes} onChange={setMinutes} />
            <div className="session-plan" aria-hidden="true">
              {Array.from({ length: maxPlanSegments }, (_, index) => (
                <i
                  key={index}
                  data-visible={Boolean(segments[index]) || undefined}
                  style={{ flexGrow: segments[index] ?? 0 }}
                />
              ))}
            </div>
            <div className="session-plan-key">
              {validMinutes ? (
                <>
                  <span>{minutes - restMinutes} min de concentración</span>
                  {restMinutes > 0 && (
                    <span>{restMinutes} min de descanso</span>
                  )}
                </>
              ) : (
                <small role="status">
                  Elige entre 5 y {maximumSessionMinutes} minutos.
                </small>
              )}
            </div>
          </form>
        )}
      </div>
      <div className="session-controls">
        {active && (
          <div className="session-actions">
            <Button
              type="primary"
              icon={
                timing.paused ? (
                  <CaretRightFilled aria-hidden="true" />
                ) : (
                  <PauseOutlined aria-hidden="true" />
                )
              }
              onClick={() => save(() => setStudySessionPaused(!timing.paused))}>
              {timing.paused ? "Reanudar sesión" : "Pausar sesión"}
            </Button>
            <Button onClick={() => save(endStudySession)}>Finalizar</Button>
          </div>
        )}
        <div className="session-options">
          {!active && (
            <Checkbox
              checked={allowBreaks && includeBreaks}
              disabled={!allowBreaks}
              onChange={(event) => setIncludeBreaks(event.target.checked)}>
              Descansos
            </Checkbox>
          )}
        </div>
        {!active && (
          <Button
            block
            type="primary"
            icon={<CaretRightFilled aria-hidden="true" />}
            htmlType="submit"
            form="session-setup"
            disabled={!validMinutes}>
            Comenzar sesión
          </Button>
        )}
        {!active && (
          <small>Al finalizar la sesión se detiene el filtrado.</small>
        )}
        {timing?.phase === "focus" && !state.enabled && (
          <small>Filtrado desactivado. El reloj sigue contando.</small>
        )}
      </div>
    </section>
  )
}
