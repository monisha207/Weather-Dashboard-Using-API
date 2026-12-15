import { useState, useMemo } from 'react';
import type { HourlyPoint, UnitPreferences } from '../types/weather';
import {
  convertTemp,
  convertWind,
  degToCardinal,
  formatTemp,
  formatWind,
  getWeatherCondition,
} from '../utils/weatherFormatters';
import { WeatherIcon } from './WeatherIcon';

type ChartMetric = 'temperature' | 'precipitation' | 'wind' | 'uv';

interface HourlyChartProps {
  hourly: HourlyPoint[];
  units: UnitPreferences;
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function HourlyChart({ hourly, units }: HourlyChartProps) {
  const [metric, setMetric] = useState<ChartMetric>('temperature');
  const [activeIndex, setActiveIndex] = useState<number>(0);

  const chartPoints = useMemo(() => hourly.slice(0, 25), [hourly]);
  const safeIndex = Math.min(activeIndex, Math.max(chartPoints.length - 1, 0));
  const activePoint = chartPoints[safeIndex];

  const svgWidth = 860;
  const svgHeight = 220;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 32;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const { coords, secondaryCoords, yTicks, minVal, maxVal } = useMemo(() => {
    if (chartPoints.length === 0) {
      return { coords: [], secondaryCoords: [], yTicks: [], minVal: 0, maxVal: 10 };
    }

    const values = chartPoints.map((pt) => {
      if (metric === 'temperature') return convertTemp(pt.temperatureC, units.temperature);
      if (metric === 'precipitation') return pt.precipitationProbability;
      if (metric === 'wind') return convertWind(pt.windSpeedKmh, units.wind);
      return pt.uvIndex;
    });

    const secondaryValues =
      metric === 'temperature'
        ? chartPoints.map((pt) => convertTemp(pt.apparentTemperatureC, units.temperature))
        : [];

    const allVals = [...values, ...secondaryValues];
    let rawMin = Math.min(...allVals);
    let rawMax = Math.max(...allVals);

    if (metric === 'precipitation') {
      rawMin = 0;
      rawMax = Math.max(100, rawMax);
    } else if (metric === 'uv') {
      rawMin = 0;
      rawMax = Math.max(8, Math.ceil(rawMax + 1));
    } else if (metric === 'wind') {
      rawMin = 0;
      rawMax = Math.max(15, Math.ceil(rawMax * 1.15));
    } else {
      const span = Math.max(rawMax - rawMin, 4);
      rawMin = Math.floor(rawMin - span * 0.15);
      rawMax = Math.ceil(rawMax + span * 0.15);
    }

    const range = Math.max(rawMax - rawMin, 1);

    const toXY = (val: number, i: number) => ({
      x: padLeft + (i / Math.max(chartPoints.length - 1, 1)) * plotW,
      y: padTop + plotH - ((val - rawMin) / range) * plotH,
    });

    const pts = values.map(toXY);
    const secPts = secondaryValues.map(toXY);

    const ticks = [0, 0.33, 0.66, 1].map((frac) => {
      const val = rawMin + frac * range;
      return {
        val,
        y: padTop + plotH - frac * plotH,
      };
    });

    return { coords: pts, secondaryCoords: secPts, yTicks: ticks, minVal: rawMin, maxVal: rawMax };
  }, [chartPoints, metric, units.temperature, units.wind, plotW, plotH]);

  const primaryPath = useMemo(() => buildSmoothPath(coords), [coords]);
  const secondaryPath = useMemo(() => buildSmoothPath(secondaryCoords), [secondaryCoords]);
  const areaPath = useMemo(() => {
    if (coords.length === 0) return '';
    const last = coords[coords.length - 1];
    const first = coords[0];
    return `${primaryPath} L ${last.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${first.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
  }, [primaryPath, coords, plotH]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (chartPoints.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * svgWidth;
    const clamped = Math.max(padLeft, Math.min(padLeft + plotW, relX));
    const ratio = (clamped - padLeft) / plotW;
    const idx = Math.round(ratio * (chartPoints.length - 1));
    setActiveIndex(idx);
  };

  if (chartPoints.length === 0 || !activePoint) {
    return null;
  }

  const activeCoord = coords[safeIndex];
  const activeCondition = getWeatherCondition(activePoint.weatherCode, activePoint.isDay);

  return (
    <section
      id="hourly"
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      {/* Header + Segmented Metric Switcher */}
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            24-Hour Atmospheric Telemetry
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Hover or tap along the curve to inspect hourly readings
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Hourly chart metric"
          className="inline-flex items-center gap-1 self-start rounded-lg bg-[var(--bg-surface-muted)] p-1"
        >
          {(
            [
              { id: 'temperature', label: 'Temperature' },
              { id: 'precipitation', label: 'Precip %' },
              { id: 'wind', label: 'Wind' },
              { id: 'uv', label: 'UV Index' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={metric === tab.id}
              onClick={() => setMetric(tab.id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                metric === tab.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Crosshair Readout Strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 px-5 py-2.5 text-xs">
        <div className="flex items-center gap-2.5">
          <WeatherIcon code={activePoint.weatherCode} isDay={activePoint.isDay} size={22} />
          <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
            {safeIndex === 0 ? `Now (${activePoint.hourLabel})` : activePoint.hourLabel}
          </span>
          <span className="text-[var(--text-muted)]" aria-hidden="true">
            ·
          </span>
          <span className="text-[var(--text-secondary)]">{activeCondition.label}</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono tabular-nums text-[var(--text-secondary)]">
          <span>
            Temp{' '}
            <strong className="font-semibold text-[var(--text-primary)]">
              {formatTemp(activePoint.temperatureC, units.temperature)}
            </strong>
          </span>
          <span>
            Feels{' '}
            <strong className="font-semibold text-[var(--text-primary)]">
              {formatTemp(activePoint.apparentTemperatureC, units.temperature)}
            </strong>
          </span>
          <span>
            Precip{' '}
            <strong className="font-semibold text-[var(--accent-soft-text)]">
              {activePoint.precipitationProbability}%
            </strong>
            {activePoint.precipitationMm > 0 ? ` (${activePoint.precipitationMm.toFixed(1)} mm)` : ''}
          </span>
          <span>
            Wind{' '}
            <strong className="font-semibold text-[var(--text-primary)]">
              {formatWind(activePoint.windSpeedKmh, units.wind)}{' '}
              {degToCardinal(activePoint.windDirectionDeg)}
            </strong>
          </span>
          <span>
            UV <strong className="font-semibold text-[var(--text-primary)]">{activePoint.uvIndex.toFixed(1)}</strong>
          </span>
        </div>
      </div>

      {/* SVG Visualization */}
      <div className="px-3 pt-3 pb-2">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-52 w-full cursor-crosshair select-none overflow-visible"
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerMove}
          role="img"
          aria-label={`24-hour ${metric} chart`}
        >
          <defs>
            <linearGradient id="accentAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: 'var(--chart-stroke)', stopOpacity: 0.24 }} />
              <stop offset="100%" style={{ stopColor: 'var(--chart-stroke)', stopOpacity: 0 }} />
            </linearGradient>
            <linearGradient id="uvAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Labels */}
          {yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={svgWidth - padRight}
                y2={tick.y}
                style={{ stroke: 'var(--border-subtle)' }}
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                style={{ fill: 'var(--text-muted)' }}
                className="font-mono text-[11px] tabular-nums"
              >
                {metric === 'temperature'
                  ? `${Math.round(tick.val)}°`
                  : metric === 'precipitation'
                    ? `${Math.round(tick.val)}%`
                    : Math.round(tick.val)}
              </text>
            </g>
          ))}

          {/* Precipitation Bars vs Curve */}
          {metric === 'precipitation' ? (
            <g>
              {chartPoints.map((pt, i) => {
                const barW = Math.max(plotW / chartPoints.length - 6, 8);
                const x = coords[i].x - barW / 2;
                const barH = padTop + plotH - coords[i].y;
                const isActive = i === safeIndex;
                return (
                  <rect
                    key={pt.time}
                    x={x}
                    y={coords[i].y}
                    width={barW}
                    height={Math.max(barH, 2)}
                    rx={3}
                    style={{
                      fill: isActive ? 'var(--chart-bar-active)' : 'var(--chart-bar)',
                    }}
                  />
                );
              })}
            </g>
          ) : (
            <g>
              <path
                d={areaPath}
                fill={metric === 'uv' ? 'url(#uvAreaGrad)' : 'url(#accentAreaGrad)'}
              />
              {metric === 'temperature' && secondaryPath && (
                <path
                  d={secondaryPath}
                  fill="none"
                  style={{ stroke: 'var(--chart-secondary)' }}
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
              )}
              <path
                d={primaryPath}
                fill="none"
                style={{
                  stroke: metric === 'uv' ? '#F59E0B' : 'var(--chart-stroke)',
                }}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* X-Axis Time Labels every 3 hours */}
          {chartPoints.map((pt, i) => {
            if (i % 3 !== 0 && i !== chartPoints.length - 1) return null;
            return (
              <text
                key={pt.time}
                x={coords[i].x}
                y={svgHeight - 8}
                textAnchor="middle"
                style={{ fill: i === safeIndex ? 'var(--text-primary)' : 'var(--text-muted)' }}
                className={`font-mono text-[11px] tabular-nums ${i === safeIndex ? 'font-semibold' : ''}`}
              >
                {i === 0 ? 'Now' : pt.hourLabel}
              </text>
            );
          })}

          {/* Active Crosshair Line & Marker */}
          {activeCoord && (
            <g>
              <line
                x1={activeCoord.x}
                y1={padTop}
                x2={activeCoord.x}
                y2={padTop + plotH}
                style={{ stroke: 'var(--border-strong)' }}
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r="5"
                style={{
                  fill: 'var(--bg-surface)',
                  stroke: metric === 'uv' ? '#F59E0B' : 'var(--chart-stroke)',
                }}
                strokeWidth="2.5"
              />
            </g>
          )}

          {/* Legend inside Temperature view */}
          {metric === 'temperature' && (
            <g transform={`translate(${svgWidth - padRight - 210}, 10)`}>
              <line x1="0" y1="6" x2="16" y2="6" style={{ stroke: 'var(--chart-stroke)' }} strokeWidth="2.5" />
              <text x="22" y="10" style={{ fill: 'var(--text-muted)' }} className="text-[11px]">
                Actual
              </text>
              <line
                x1="72"
                y1="6"
                x2="88"
                y2="6"
                style={{ stroke: 'var(--chart-secondary)' }}
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <text x="94" y="10" style={{ fill: 'var(--text-muted)' }} className="text-[11px]">
                Feels like ({Math.round(minVal)}°–{Math.round(maxVal)}°)
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Horizontal Hourly Cards Strip */}
      <div className="scrollbar-thin flex divide-x divide-[var(--border-subtle)] overflow-x-auto border-t border-[var(--border-subtle)]">
        {chartPoints.slice(0, 24).map((pt, idx) => {
          const isSelected = idx === safeIndex;
          return (
            <button
              key={pt.time}
              type="button"
              onClick={() => setActiveIndex(idx)}
              style={isSelected ? { backgroundColor: 'var(--accent-soft)' } : undefined}
              className={`flex min-w-[92px] flex-1 flex-col items-center gap-1.5 px-2.5 py-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--accent-primary)] ${
                isSelected ? '' : 'hover:bg-[var(--bg-surface-hover)]/60'
              }`}
            >
              <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                {idx === 0 ? 'Now' : pt.hourLabel}
              </span>
              <WeatherIcon code={pt.weatherCode} isDay={pt.isDay} size={24} />
              <span className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                {formatTemp(pt.temperatureC, units.temperature, false)}
              </span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  pt.precipitationProbability >= 20
                    ? 'font-medium text-[var(--accent-soft-text)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {pt.precipitationProbability}% rain
              </span>
              <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                {formatWind(pt.windSpeedKmh, units.wind)} {degToCardinal(pt.windDirectionDeg)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
