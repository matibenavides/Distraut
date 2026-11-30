import { Button, Checkbox, InputNumber, Statistic } from "antd"
import { useState } from "react"

import {
  breakMinutes,
  getSessionTiming,
  minimumBreakSession,
  sessionPhaseLabels
} from "../../../lib/session"
import {
  endStudySession,
  setSessionSounds,
  setStudySessionPaused,
  startStudySession
} from "../../../lib/storage"
import type { StoredState } from "../../../types/filter"
import type { Save } from "../../types"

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
  const [breaks, setBreaks] = useState(true)
  const timing = getSessionTiming(state.session, now)
  const active = timing && !timing.finished
  const validMinutes =
    minutes !== null &&
    Number.isInteger(minutes) &&
    minutes >= 5 &&
    minutes <= 240
  const allowBreaks = validMinutes && minutes >= minimumBreakSession
  const label = timing ? sessionPhaseLabels[timing.phase] : "Prepara tu sesión"
  return (
    <section
      className="session-panel"
      data-phase={timing?.phase}
      aria-labelledby="session-title">
      <div className="row">
        <h2 id="session-title">Sesión de estudio</h2>
        <span className="session-label" role="status">
          {label}
        </span>
      </div>
      {active ? (
        <>
          <div className="clock-row row">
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
                    : `Período de concentración ${timing.period} de ${timing.periodCount}`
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
          <progress
            aria-label="Progreso de la sesión completa"
            max={timing.duration}
            value={timing.elapsed}
          />
          <div className="row session-actions">
            <Button
              type="primary"
              onClick={() => save(() => setStudySessionPaused(!timing.paused))}>
              {timing.paused ? "Reanudar sesión" : "Pausar sesión"}
            </Button>
            <Button onClick={() => save(endStudySession)}>Finalizar</Button>
          </div>
          {timing.phase === "focus" && !state.enabled && (
            <small>Filtrado desactivado. El reloj sigue contando.</small>
          )}
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save(() => startStudySession(minutes ?? 0, breaks))
          }}>
          <label htmlFor="session-minutes">Duración total de la sesión</label>
          <div className="duration-picker">
            <Button
              style={{ paddingBottom: "4px", fontWeight: "bold" }}
              aria-label="Restar 5 minutos"
              disabled={minutes === null || minutes <= 5}
              onClick={() => setMinutes(Math.max(5, (minutes ?? 30) - 5))}>
              −
            </Button>
            <InputNumber
              id="session-minutes"
              min={5}
              max={240}
              step={5}
              precision={0}
              controls={false}
              value={minutes}
              onChange={(value) =>
                setMinutes(value === null ? null : Number(value))
              }
              suffix="min"
              aria-label="Duración total de la sesión en minutos"
            />
            <Button
              style={{ paddingBottom: "4px", fontWeight: "bold" }}
              aria-label="Sumar 5 minutos"
              disabled={minutes !== null && minutes >= 240}
              onClick={() => setMinutes(Math.min(240, (minutes ?? 30) + 5))}>
              +
            </Button>
          </div>
          <Checkbox
            checked={allowBreaks && breaks}
            disabled={!allowBreaks}
            onChange={(e) => setBreaks(e.target.checked)}>
            Incluir descansos de {breakMinutes} min
          </Checkbox>
          {!validMinutes && (
            <small role="status">Elige entre 5 y 240 minutos.</small>
          )}
          <Button
            block
            type="primary"
            htmlType="submit"
            disabled={!validMinutes}>
            Comenzar sesión
          </Button>
        </form>
      )}
      <Checkbox
        checked={state.sessionSounds ?? true}
        onChange={(event) => {
          const enabled = event.target.checked
          void save(() => setSessionSounds(enabled))
        }}>
        Avisos sonoros de descanso y fin de sesión
      </Checkbox>
      {!active && <small>Al finalizar la sesión se detiene el filtrado.</small>}
    </section>
  )
}
