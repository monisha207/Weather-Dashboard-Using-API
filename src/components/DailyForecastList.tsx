import { useState } from 'react';
import { ChevronDown, ChevronUp, Droplets, Sunrise, Sunset, Wind } from 'lucide-react';
import type { DailyPoint, UnitPreferences } from '../types/weather';
import {
  degToCardinal,
  formatDayLabel,
  formatTemp,
  formatTimeOnly,
  formatWind,
  getUvAssessment,
  getWeatherCondition,
} from '../utils/weatherFormatters';
import { WeatherIcon } from './WeatherIcon';

interface DailyForecastListProps {
  daily: DailyPoint[];
  units: UnitPreferences;
}

export function DailyForecastList({ daily, units }: DailyForecastListProps) {
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  if (daily.length === 0) return null;

  const weekMin = Math.min(...daily.map((d) => d.tempMinC));
  const weekMax = Math.max(...daily.map((d) => d.tempMaxC));
  const totalSpan = Math.max(weekMax - weekMin, 1);

  return (
    <section
      id="forecast"
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] px-5 py-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            7-Day Extended Outlook
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Select any day to inspect solar timings, UV peaks, and wind gusts
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
          Range {formatTemp(weekMin, units.temperature, false)} – {formatTemp(weekMax, units.temperature, false)}
        </span>
      </div>

      <div className="divide-y divide-[var(--border-subtle)]">
        {daily.map((day, idx) => {
          const { day: dayLabel, date: dateLabel } = formatDayLabel(day.date, idx);
          const condition = getWeatherCondition(day.weatherCode, true);
          const isExpanded = expandedDate === day.date;
          const uvMeta = getUvAssessment(day.uvIndexMax);

          const leftPct = ((day.tempMinC - weekMin) / totalSpan) * 100;
          const widthPct = Math.max(((day.tempMaxC - day.tempMinC) / totalSpan) * 100, 6);

          return (
            <div key={day.date}>
              <button
                type="button"
                onClick={() => setExpandedDate(isExpanded ? null : day.date)}
                aria-expanded={isExpanded}
                className="grid w-full grid-cols-[90px_1fr_auto] items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[var(--bg-surface-hover)]/50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--accent-primary)] sm:grid-cols-[115px_180px_76px_1fr_24px]"
              >
                <div>
                  <div className="text-sm font-medium text-[var(--text-primary)]">{dayLabel}</div>
                  <div className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                    {dateLabel}
                  </div>
                </div>

                <div className="flex min-w-0 items-center gap-2.5">
                  <WeatherIcon code={day.weatherCode} isDay size={26} className="shrink-0" />
                  <span className="truncate text-sm text-[var(--text-secondary)]">
                    {condition.label}
                  </span>
                </div>

                <div className="hidden items-center gap-1 font-mono text-xs tabular-nums sm:flex">
                  <Droplets
                    className={`h-3.5 w-3.5 ${
                      day.precipitationProbabilityMax >= 25
                        ? 'text-[var(--accent-soft-text)]'
                        : 'text-[var(--text-muted)] opacity-50'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={
                      day.precipitationProbabilityMax >= 25
                        ? 'font-medium text-[var(--accent-soft-text)]'
                        : 'text-[var(--text-muted)]'
                    }
                  >
                    {day.precipitationProbabilityMax}%
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="w-9 text-right font-mono text-sm tabular-nums text-[var(--text-muted)]">
                    {formatTemp(day.tempMinC, units.temperature, false)}
                  </span>
                  <div className="relative hidden h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-surface-muted)] sm:block">
                    <div
                      className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-[var(--accent-primary)] to-amber-500"
                      style={{
                        left: `${leftPct.toFixed(1)}%`,
                        width: `${Math.min(widthPct, 100 - leftPct).toFixed(1)}%`,
                      }}
                    />
                  </div>
                  <span className="w-9 text-right font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                    {formatTemp(day.tempMaxC, units.temperature, false)}
                  </span>
                </div>

                <div className="hidden justify-end text-[var(--text-muted)] sm:flex">
                  {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
              </button>

              {isExpanded && (
                <div className="grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 px-5 py-3.5 text-xs sm:grid-cols-5">
                  <div>
                    <div className="text-[var(--text-muted)]">Feels Like</div>
                    <div className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                      {formatTemp(day.apparentTempMinC, units.temperature, false)} /{' '}
                      {formatTemp(day.apparentTempMaxC, units.temperature, false)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Total Precip</div>
                    <div className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                      {day.precipitationSumMm.toFixed(1)} mm ({day.precipitationProbabilityMax}%)
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Peak Wind / Gusts</div>
                    <div className="mt-0.5 flex items-center gap-1 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                      <Wind className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                      <span>
                        {formatWind(day.windSpeedMaxKmh, units.wind)} ·{' '}
                        {degToCardinal(day.windDirectionDominantDeg)}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Max UV Index</div>
                    <div className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                      {day.uvIndexMax.toFixed(1)} · {uvMeta.label}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Sunrise / Sunset</div>
                    <div className="mt-0.5 flex items-center gap-2 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                      <span className="inline-flex items-center gap-1">
                        <Sunrise className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                        {formatTimeOnly(day.sunrise)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Sunset className="h-3.5 w-3.5 text-orange-500" aria-hidden="true" />
                        {formatTimeOnly(day.sunset)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
