import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { AirQualityData } from '../types/weather';
import { getAqiAssessment } from '../utils/weatherFormatters';

interface AirQualityCardProps {
  airQuality: AirQualityData | null;
  error?: string;
}

export function AirQualityCard({ airQuality, error }: AirQualityCardProps) {
  const aqiVal = airQuality?.usAqi ?? null;
  const assessment = getAqiAssessment(aqiVal);

  const toneClasses = {
    emerald: 'text-emerald-600 dark:text-emerald-400',
    amber: 'text-amber-600 dark:text-amber-400',
    orange: 'text-orange-600 dark:text-orange-400',
    rose: 'text-rose-600 dark:text-rose-400',
    slate: 'text-[var(--text-muted)]',
  }[assessment.tone];

  const barFillPct = aqiVal !== null ? Math.min(Math.max((aqiVal / 250) * 100, 4), 100) : 0;
  const barColorClass = {
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    orange: 'bg-orange-500',
    rose: 'bg-rose-500',
    slate: 'bg-slate-400',
  }[assessment.tone];

  const StatusIcon =
    assessment.tone === 'emerald'
      ? CheckCircle2
      : assessment.tone === 'amber'
        ? Info
        : assessment.tone === 'orange'
          ? AlertTriangle
          : assessment.tone === 'rose'
            ? ShieldAlert
            : Info;

  const pollutants = [
    { label: 'PM2.5', value: airQuality?.pm25, unit: 'µg/m³' },
    { label: 'PM10', value: airQuality?.pm10, unit: 'µg/m³' },
    { label: 'Ozone (O₃)', value: airQuality?.ozone, unit: 'µg/m³' },
    { label: 'NO₂', value: airQuality?.nitrogenDioxide, unit: 'µg/m³' },
    { label: 'SO₂', value: airQuality?.sulphurDioxide, unit: 'µg/m³' },
    { label: 'CO', value: airQuality?.carbonMonoxide, unit: 'µg/m³' },
  ];

  return (
    <section
      id="air-quality"
      className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
    >
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
            Air Quality Index (US AQI)
          </h3>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${toneClasses}`}>
            <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{assessment.label}</span>
          </span>
        </div>

        {error && !airQuality ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">{error}</p>
        ) : (
          <>
            <div className="mt-3 flex items-baseline gap-3">
              <span className="font-mono text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
                {aqiVal !== null ? Math.round(aqiVal) : '--'}
              </span>
              <span className="text-xs text-[var(--text-muted)]">{assessment.guidance}</span>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
                style={{ width: `${barFillPct}%` }}
              />
            </div>
          </>
        )}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-x-4 gap-y-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-6">
        {pollutants.map((item) => (
          <div key={item.label}>
            <div className="text-[11px] text-[var(--text-muted)]">{item.label}</div>
            <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
              {item.value !== null && item.value !== undefined ? item.value.toFixed(1) : '--'}
            </div>
            <div className="font-mono text-[10px] text-[var(--text-muted)] opacity-75">
              {item.unit}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
