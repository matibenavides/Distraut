import MinusOutlined from "@ant-design/icons/es/icons/MinusOutlined"
import PlusOutlined from "@ant-design/icons/es/icons/PlusOutlined"
import { Button } from "antd"

export function DurationPicker({
  id,
  label,
  minutes,
  min,
  max,
  step,
  compact,
  disabled,
  onChange
}: {
  id: string
  label: string
  minutes: number | null
  min: number
  max: number
  step: number
  compact?: boolean
  disabled?: boolean
  onChange: (minutes: number | null) => void
}) {
  function change(delta: number) {
    onChange(
      minutes === null ? min : Math.max(min, Math.min(max, minutes + delta))
    )
  }

  return (
    <div className="duration-picker" data-compact={compact || undefined}>
      <Button
        shape="circle"
        icon={<MinusOutlined aria-hidden="true" />}
        size={compact ? "small" : undefined}
        aria-label={`${label}: restar ${step} min`}
        disabled={disabled || minutes === null || minutes <= min}
        onClick={() => change(-step)}
      />
      <div className="duration-value">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          role="spinbutton"
          aria-label={`${label} en minutos`}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={minutes ?? undefined}
          required
          disabled={disabled}
          value={minutes ?? ""}
          style={{ width: `${String(minutes ?? 0).length + 0.5}ch` }}
          onChange={({ currentTarget: { value } }) => {
            if (/^\d*$/.test(value)) {
              onChange(value === "" ? null : Math.min(max, Number(value)))
            }
          }}
          onBlur={() => {
            if (minutes !== null && minutes < min) onChange(min)
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault()
              change(event.key === "ArrowUp" ? step : -step)
            }
          }}
        />
        <span aria-hidden="true">min</span>
      </div>
      <Button
        shape="circle"
        icon={<PlusOutlined aria-hidden="true" />}
        size={compact ? "small" : undefined}
        aria-label={`${label}: sumar ${step} min`}
        disabled={disabled || (minutes !== null && minutes >= max)}
        onClick={() => change(step)}
      />
    </div>
  )
}
