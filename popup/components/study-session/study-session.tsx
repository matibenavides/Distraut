import CaretRightFilled from "@ant-design/icons/es/icons/CaretRightFilled"
import ClockCircleOutlined from "@ant-design/icons/es/icons/ClockCircleOutlined"
import DownOutlined from "@ant-design/icons/es/icons/DownOutlined"
import MutedOutlined from "@ant-design/icons/es/icons/MutedOutlined"
import PauseOutlined from "@ant-design/icons/es/icons/PauseOutlined"
import SoundOutlined from "@ant-design/icons/es/icons/SoundOutlined"
import { Button, Checkbox, Statistic } from "antd"
import { useEffect, useRef, useState } from "react"

import {
  breakMinutes,
  fitPace,
  focusPeriods,
  getSessionTiming,
  isSessionLength,
  isSessionPace,
  maximumSessionMinutes,
  minimumBreakSession,
  minimumFocusMinutes,
  minimumPaceSession,
  minimumRestMinutes,
  minimumSessionMinutes,
  sessionPhaseLabels
} from "../../../lib/session"
import {
  setPauseVideo,
  setSessionSounds
} from "../../../lib/storage/preferences"
import {
  endStudySession,
  setStudySessionPaused,
  startStudySession
} from "../../../lib/storage/session"
import type { StoredState } from "../../../types/filter"
import type { Save } from "../../types"
import { DurationPicker } from "./duration-picker"

const maxPlanSegments =
  focusPeriods(maximumSessionMinutes, true, {
    focus: minimumFocusMinutes,
    rest: minimumRestMinutes
  }).length *
    2 -
  1
const densePlanSegments = 20

function formatClock(ms: number): string {
  const clock = new Date(ms).toISOString().slice(11, 19)
  return clock.startsWith("00:") ? clock.slice(3) : clock
}

export function StudySession({
  state,
  save,
  now
}: {
  state: StoredState
  save: Save
  now: number
}) {
  const [open, setOpen] = useState(false)
  const saved = state.pomodoro
  const [minutes, setMinutes] = useState<number | null>(saved?.minutes ?? 30)
  const [custom, setCustom] = useState(!!saved)
  const [focus, setFocus] = useState<number | null>(saved?.focus ?? null)
  const [rest, setRest] = useState<number | null>(saved?.rest ?? null)
  const [includeBreaks, setIncludeBreaks] = useState(true)
  const pauseVideo = state.pauseVideo ?? true
  const sounds = state.sessionSounds ?? true
  const SoundIcon = sounds ? SoundOutlined : MutedOutlined
  const timing = getSessionTiming(state.session, now)
  const active = !!state.privacy && timing && !timing.finished
  const validMinutes = isSessionLength(minutes)
  const allowBreaks = validMinutes && minutes >= minimumBreakSession
  const limits = fitPace(minutes, focus, rest)
  const tooShort = validMinutes && !limits.fits
  const chosenPace = { focus: limits.focus, rest: limits.rest }
  const pace = custom && isSessionPace(chosenPace) ? chosenPace : undefined
  const validPlan = validMinutes && (!custom || !!pace)
  const withBreaks = custom || (allowBreaks && includeBreaks)
  const running = !!active
  const wasRunning = useRef(running)
  const bar = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // Al comenzar o finalizar desaparece el control que tenía el foco.
    if (
      wasRunning.current !== running &&
      document.activeElement === document.body
    )
      bar.current?.focus()
    wasRunning.current = running
  }, [running])
  const phaseLabel =
    state.privacy && timing ? sessionPhaseLabels[timing.phase] : undefined
  const plan =
    !active && validPlan ? focusPeriods(minutes, withBreaks, pace) : []
  const breakCount = Math.max(0, plan.length - 1)
  const breakLength = pace?.rest ?? breakMinutes
  const segments = plan.flatMap((duration, index) =>
    index === 0 ? [duration] : [breakLength, duration]
  )
  const lastPeriod = plan[plan.length - 1]
  const planNote = !validMinutes
    ? `Elige una duración de ${minimumSessionMinutes} a ${maximumSessionMinutes} min.`
    : !custom
      ? ""
      : !limits.fits
        ? `Para incluir un descanso, elige al menos ${minimumPaceSession} min.`
        : !pace
          ? `Concentración de ${minimumFocusMinutes} a ${limits.maxFocus} min y descanso de ${minimumRestMinutes} a ${limits.maxRest} min.`
          : pace.focus === limits.maxFocus
            ? `Máximo para ${minutes} min: el último bloque queda en ${lastPeriod} min.`
            : lastPeriod !== pace.focus
              ? `El último bloque dura ${lastPeriod} min para completar los ${minutes}.`
              : ""

  function chooseMode(next: boolean) {
    setCustom(next)
    if (!next || focus !== null || rest !== null) return
    // Parte del reparto automático; si no tiene descansos, propone uno.
    const automatic = focusPeriods(limits.fits && minutes ? minutes : 30, true)
    setFocus(
      automatic.length > 1
        ? automatic[0]
        : Math.max(
            minimumFocusMinutes,
            Math.floor((automatic[0] - breakMinutes) / 2)
          )
    )
    setRest(breakMinutes)
  }
  return (
    <section
      className="session-panel"
      data-phase={timing?.phase}
      aria-label="Pomodoro">
      <span className="visually-hidden" aria-live="polite">
        {phaseLabel}
      </span>
      <div className="session-heading">
        <h2>
          <button
            ref={bar}
            type="button"
            className="session-bar"
            aria-expanded={open}
            aria-controls="session-details"
            onClick={() => setOpen(!open)}>
            <ClockCircleOutlined aria-hidden="true" />
            <span className="session-bar-label">
              {phaseLabel ?? "Pomodoro"}
              {active && !open && (
                <small>
                  {timing.resting
                    ? `Descanso ${timing.period} de ${timing.periodCount - 1}`
                    : `Período ${timing.period} de ${timing.periodCount}`}
                </small>
              )}
            </span>
            {!open && active && (
              <span className="session-bar-clock">
                {formatClock(timing.remaining)}
              </span>
            )}
            {!open && !timing && validMinutes && (
              <span className="session-bar-minutes">{minutes} min</span>
            )}
            <DownOutlined className="session-bar-arrow" aria-hidden="true" />
          </button>
        </h2>
        {open && (
          <Button
            className="option-toggle"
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
        )}
      </div>
      {active && !open && (
        <progress
          className="session-bar-progress"
          aria-label="Progreso de la sesión completa"
          max={timing.duration}
          value={timing.elapsed}
        />
      )}
      <div id="session-details" hidden={!open}>
        <div className="session-face">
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
                if (!state.privacy || !validPlan) return
                save(() => startStudySession(minutes, withBreaks, pace))
              }}>
              <label htmlFor="session-minutes">Duración total</label>
              <DurationPicker
                id="session-minutes"
                label="Duración total"
                minutes={minutes}
                min={minimumSessionMinutes}
                max={maximumSessionMinutes}
                step={5}
                onChange={setMinutes}
              />
              {custom && (
                <div className="session-pace">
                  <div>
                    <label htmlFor="session-focus">Concentración</label>
                    <DurationPicker
                      compact
                      id="session-focus"
                      label="Concentración"
                      minutes={tooShort ? minutes : limits.focus}
                      min={minimumFocusMinutes}
                      max={limits.maxFocus}
                      step={5}
                      disabled={!limits.fits}
                      onChange={(value) => {
                        setFocus(value)
                        setRest(limits.rest)
                      }}
                    />
                  </div>
                  <div>
                    <label htmlFor="session-rest">Descanso</label>
                    <DurationPicker
                      compact
                      id="session-rest"
                      label="Descanso"
                      minutes={tooShort ? 0 : limits.rest}
                      min={minimumRestMinutes}
                      max={limits.maxRest}
                      step={1}
                      disabled={!limits.fits}
                      onChange={(value) => {
                        setRest(value)
                        setFocus(limits.focus)
                      }}
                    />
                  </div>
                </div>
              )}
              <div
                className="session-plan"
                data-dense={segments.length > densePlanSegments || undefined}
                aria-hidden="true">
                {Array.from({ length: maxPlanSegments }, (_, index) => (
                  <i
                    key={index}
                    data-visible={Boolean(segments[index]) || undefined}
                    style={{ flexGrow: segments[index] ?? 0 }}
                  />
                ))}
              </div>
              <div className="session-plan-key">
                {validPlan && (
                  <span>
                    {minutes - breakCount * breakLength} min de concentración
                  </span>
                )}
                {breakCount > 0 && (
                  <span>
                    {breakCount} {breakCount === 1 ? "descanso" : "descansos"}{" "}
                    de {breakLength} min
                  </span>
                )}
              </div>
              <small className="session-plan-note" role="status">
                {planNote}
              </small>
              <Button
                className="session-adjust"
                type="link"
                size="small"
                htmlType="button"
                onClick={() => chooseMode(!custom)}>
                {custom ? "Volver al automático" : "Ajustar tiempos"}
              </Button>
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
                onClick={() =>
                  save(() => setStudySessionPaused(!timing.paused))
                }>
                {timing.paused ? "Reanudar sesión" : "Pausar sesión"}
              </Button>
              <Button onClick={() => save(endStudySession)}>Finalizar</Button>
            </div>
          )}
          {!active && (
            <div className="session-options">
              {!custom && (
                <Checkbox
                  checked={allowBreaks && includeBreaks}
                  disabled={!allowBreaks}
                  onChange={(event) => setIncludeBreaks(event.target.checked)}>
                  Descansos
                </Checkbox>
              )}
              <Checkbox
                checked={pauseVideo}
                title="También pausa el video al comenzar un descanso"
                onChange={(event) =>
                  save(() => setPauseVideo(event.target.checked))
                }>
                Pausar video al terminar
              </Checkbox>
            </div>
          )}
          {state.privacy && !active && (
            <Button
              block
              type="primary"
              icon={<CaretRightFilled aria-hidden="true" />}
              htmlType="submit"
              form="session-setup"
              disabled={!validPlan}>
              Comenzar sesión
            </Button>
          )}
          {state.privacy && !active && (
            <small>Al finalizar la sesión se detiene el filtrado.</small>
          )}
          {state.privacy && timing?.phase === "focus" && !state.enabled && (
            <small>Filtrado desactivado. El reloj sigue contando.</small>
          )}
        </div>
      </div>
    </section>
  )
}
