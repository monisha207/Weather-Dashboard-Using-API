import { Sunrise, Sunset } from 'lucide-react';
import { formatTimeOnly } from '../utils/weatherFormatters';

interface SolarPathCardProps {
  sunriseIso: string;
  sunsetIso: string;
  currentIso: string;
  isDay: boolean;
}

function toMinutesOfDay(isoLocal: string): number {
  const timePart = formatTimeOnly(isoLocal);
  const [h, m] = timePart.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function SolarPathCard({ sunriseIso, sunsetIso, currentIso, isDay }: SolarPathCardProps) {
  const sunriseMin = toMinutesOfDay(sunriseIso);
  const sunsetMin = toMinutesOfDay(sunsetIso);
  const currentMin = toMinutesOfDay(currentIso);

  const daylightTotal = Math.max(sunsetMin - sunriseMin, 1);
  const elapsed = Math.max(0, Math.min(daylightTotal, currentMin - sunriseMin));
  const progress = isDay ? elapsed / daylightTotal : currentMin < sunriseMin ? 0 : 1;

  const daylightHours = Math.floor(daylightTotal / 60);
  const daylightRemMins = daylightTotal % 60;

  const cx = 120;
  const cy = 92;
  const r = 82;
  const angle = Math.PI - progress * Math.PI;
  const sunX = cx + r * Math.cos(angle);
  const sunY = cy - r * Math.sin(angle);

  return (
    <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
          Solar Trajectory
        </h3>
        <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
          {daylightHours}h {daylightRemMins}m daylight
        </span>
      </div>

      <div className="my-3 flex justify-center">
        <svg viewBox="0 0 240 108" className="w-full max-w-[260px]" role="img" aria-label="Solar horizon arc">
          <line
            x1="16"
            y1={cy}
            x2="224"
            y2={cy}
            style={{ stroke: 'var(--border-subtle)' }}
            strokeWidth="1.5"
          />
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            style={{ stroke: 'var(--border-strong)' }}
            strokeWidth="2"
            strokeDasharray="4 4"
          />
          {progress > 0 && (
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${sunX.toFixed(1)} ${sunY.toFixed(1)}`}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}
          {isDay && (
            <g>
              <circle cx={sunX} cy={sunY} r="9" fill="#F59E0B" fillOpacity="0.22" />
              <circle cx={sunX} cy={sunY} r="5" fill="#F59E0B" />
            </g>
          )}
          {!isDay && (
            <circle
              cx={currentMin < sunriseMin ? cx - r : cx + r}
              cy={cy}
              r="4"
              style={{ fill: 'var(--text-muted)' }}
            />
          )}
        </svg>
      </div>

      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
        <div className="flex items-center gap-2">
          <Sunrise className="h-4 w-4 text-amber-500" aria-hidden="true" />
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">Sunrise</div>
            <div className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
              {formatTimeOnly(sunriseIso)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-right">
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">Sunset</div>
            <div className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
              {formatTimeOnly(sunsetIso)}
            </div>
          </div>
          <Sunset className="h-4 w-4 text-orange-500" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
