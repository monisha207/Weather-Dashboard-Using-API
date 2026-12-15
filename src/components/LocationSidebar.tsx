import { Bookmark, Clock, Plus, Trash2 } from 'lucide-react';
import type { LocationResult, UnitPreferences } from '../types/weather';
import { formatTemp } from '../utils/weatherFormatters';
import { WeatherIcon } from './WeatherIcon';

export interface QuickLocationWeather {
  tempC: number;
  weatherCode: number;
  isDay: boolean;
}

interface LocationSidebarProps {
  activeLocation: LocationResult;
  savedLocations: LocationResult[];
  recentLocations: LocationResult[];
  quickWeatherMap: Record<string, QuickLocationWeather>;
  units: UnitPreferences;
  onSelectLocation: (loc: LocationResult) => void;
  onSaveActive: () => void;
  onRemoveSaved: (id: string) => void;
  onChangeUnits: (next: UnitPreferences) => void;
}

export function LocationSidebar({
  activeLocation,
  savedLocations,
  recentLocations,
  quickWeatherMap,
  units,
  onSelectLocation,
  onSaveActive,
  onRemoveSaved,
  onChangeUnits,
}: LocationSidebarProps) {
  const isActiveSaved = savedLocations.some((item) => item.id === activeLocation.id);

  return (
    <aside className="flex w-full shrink-0 flex-col gap-6 lg:w-[268px]">
      {/* Saved / Pinned Locations */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Bookmark className="h-3.5 w-3.5 text-[var(--accent-soft-text)]" aria-hidden="true" />
            <h2 className="font-display text-xs font-semibold text-[var(--text-primary)]">
              Saved Stations
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              ({savedLocations.length})
            </span>
          </div>

          {!isActiveSaved && (
            <button
              type="button"
              onClick={onSaveActive}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--accent-soft-text)] transition-colors hover:bg-[var(--accent-soft)]"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Add Current</span>
            </button>
          )}
        </div>

        {savedLocations.length === 0 ? (
          <div className="px-4 py-5 text-xs text-[var(--text-muted)]">
            No stations saved yet. Search for any city or click Add Current to pin it here.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {savedLocations.map((loc) => {
              const isActive = loc.id === activeLocation.id;
              const summary = quickWeatherMap[loc.id];
              const regionLabel = [loc.admin1, loc.countryCode || loc.country]
                .filter(Boolean)
                .join(', ');
              return (
                <li key={loc.id} className="group flex items-center">
                  <button
                    type="button"
                    onClick={() => onSelectLocation(loc)}
                    style={isActive ? { backgroundColor: 'var(--accent-soft)' } : undefined}
                    className={`flex min-w-0 flex-1 items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors ${
                      isActive ? '' : 'hover:bg-[var(--bg-surface-hover)]/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`truncate text-sm font-medium ${
                          isActive ? 'text-[var(--accent-soft-text)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {loc.name}
                      </div>
                      <div className="truncate text-[11px] text-[var(--text-muted)]">
                        {regionLabel}
                      </div>
                    </div>

                    {summary ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <WeatherIcon code={summary.weatherCode} isDay={summary.isDay} size={20} />
                        <span className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                          {formatTemp(summary.tempC, units.temperature, false)}
                        </span>
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-[var(--text-muted)]">--</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveSaved(loc.id)}
                    aria-label={`Delete ${loc.name} from saved stations`}
                    className="mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] opacity-75 transition-colors hover:bg-rose-500/15 hover:text-rose-400 hover:opacity-100 focus-visible:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Recent Searches */}
      {recentLocations.length > 0 && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
            <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <h2 className="font-display text-xs font-semibold text-[var(--text-primary)]">
              Recent Searches
            </h2>
          </div>
          <ul className="divide-y divide-[var(--border-subtle)]">
            {recentLocations.map((loc) => (
              <li key={loc.id}>
                <button
                  type="button"
                  onClick={() => onSelectLocation(loc)}
                  className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left text-xs transition-colors hover:bg-[var(--bg-surface-hover)]/60"
                >
                  <span className="truncate font-medium text-[var(--text-secondary)]">
                    {loc.name}
                  </span>
                  <span className="shrink-0 text-[var(--text-muted)]">
                    {loc.countryCode || loc.country || ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Measurement Units */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <h2 className="font-display text-xs font-semibold text-[var(--text-primary)]">
          Measurement Units
        </h2>
        <div className="mt-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-muted)]">Temperature</span>
            <div className="inline-flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5">
              {(['celsius', 'fahrenheit'] as const).map((tUnit) => (
                <button
                  key={tUnit}
                  type="button"
                  onClick={() => onChangeUnits({ ...units, temperature: tUnit })}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                    units.temperature === tUnit
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tUnit === 'celsius' ? '°C' : '°F'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-muted)]">Wind Speed</span>
            <div className="inline-flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5">
              {(['kmh', 'mph'] as const).map((wUnit) => (
                <button
                  key={wUnit}
                  type="button"
                  onClick={() => onChangeUnits({ ...units, wind: wUnit })}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                    units.wind === wUnit
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {wUnit === 'kmh' ? 'km/h' : 'mph'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-muted)]">Pressure</span>
            <div className="inline-flex rounded-lg bg-[var(--bg-surface-muted)] p-0.5">
              {(['hpa', 'inhg'] as const).map((pUnit) => (
                <button
                  key={pUnit}
                  type="button"
                  onClick={() => onChangeUnits({ ...units, pressure: pUnit })}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                    units.pressure === pUnit
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {pUnit === 'hpa' ? 'hPa' : 'inHg'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
