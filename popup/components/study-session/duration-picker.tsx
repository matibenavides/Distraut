import MinusOutlined from "@ant-design/icons/es/icons/MinusOutlined"
import PlusOutlined from "@ant-design/icons/es/icons/PlusOutlined"
import { Button } from "antd"

import {
  maximumSessionMinutes,
  minimumSessionMinutes
} from "../../../lib/session"

export function DurationPicker({
  minutes,
  onChange
}: {
  minutes: number | null
  onChange: (minutes: number | null) => void
}) {
  function step(delta: number) {
    onChange(
      Math.max(
        minimumSessionMinutes,
        Math.min(maximumSessionMinutes, (minutes ?? 30) + delta)
      )
    )
  }

  return (
    <div className="duration-picker">
      <Button
        shape="circle"
        icon={<MinusOutlined aria-hidden="true" />}
        aria-label="Restar 5 minutos"
        disabled={minutes === null || minutes <= minimumSessionMinutes}
        onClick={() => step(-5)}
      />
      <div className="duration-value">
        <input
          id="session-minutes"
          type="text"
          inputMode="numeric"
          role="spinbutton"
          aria-label="Duración total de la sesión en minutos"
          aria-valuemin={minimumSessionMinutes}
          aria-valuemax={maximumSessionMinutes}
          aria-valuenow={minutes ?? undefined}
          required
          value={minutes ?? ""}
          style={{ width: `${String(minutes ?? 0).length + 0.5}ch` }}
          onChange={({ currentTarget: { value } }) => {
            if (/^\d*$/.test(value)) {
              onChange(
                value === ""
                  ? null
                  : Math.min(maximumSessionMinutes, Number(value))
              )
            }
          }}
          onBlur={() => {
            if (minutes !== null && minutes < minimumSessionMinutes)
              onChange(minimumSessionMinutes)
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault()
              step(event.key === "ArrowUp" ? 5 : -5)
            }
          }}
        />
        <span aria-hidden="true">min</span>
      </div>
      <Button
        shape="circle"
        icon={<PlusOutlined aria-hidden="true" />}
        aria-label="Sumar 5 minutos"
        disabled={minutes === maximumSessionMinutes}
        onClick={() => step(5)}
      />
    </div>
  )
}
