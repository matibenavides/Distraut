import { getSessionTiming } from "./session"
import { getStoredState, subscribeToStoredState } from "./storage/state"
import { recordStudyTime } from "./storage/statistics"

const alarmName = "distraut-study-time"

async function reconcile() {
  const { privacy, session } = await getStoredState({ omitStatistics: true })
  const timing = getSessionTiming(session)
  if (!privacy?.statisticsId || !timing || timing.paused || timing.finished)
    await chrome.alarms.clear(alarmName)
  else if (!(await chrome.alarms.get(alarmName)))
    await chrome.alarms.create(alarmName, { periodInMinutes: 1 })
}

// Consolida la concentración cada minuto. Con el equipo suspendido la alarma no
// suena, y así settleStudyTime puede descartar ese tiempo.
export function observeStudyTime() {
  let queued = Promise.resolve()
  function run(task: () => Promise<void>) {
    queued = queued
      .then(task)
      .catch((error) =>
        console.error(
          "Distraut: no se pudo guardar el tiempo de concentración.",
          error
        )
      )
  }
  const schedule = () => run(reconcile)
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name !== alarmName) return
    run(recordStudyTime)
    schedule()
  })
  subscribeToStoredState(schedule, schedule, { omitStatistics: true })
  schedule()
}
