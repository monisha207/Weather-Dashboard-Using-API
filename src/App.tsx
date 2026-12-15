import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Code2,
  Compass,
  LocateFixed,
  Menu,
  Palette,
  RefreshCw,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import { AirQualityCard } from './components/AirQualityCard';
import { ApiInspectorDrawer } from './components/ApiInspectorDrawer';
import { DailyForecastList } from './components/DailyForecastList';
import { HourlyChart } from './components/HourlyChart';
import { LocationSidebar, type QuickLocationWeather } from './components/LocationSidebar';
import { SearchLocationBar } from './components/SearchLocationBar';
import { SolarPathCard } from './components/SolarPathCard';
import { WeatherIcon } from './components/WeatherIcon';
import {
  fetchQuickLocationSummary,
  fetchWeatherBundle,
  reverseGeocodeCoordinates,
  WeatherApiError,
} from './services/weatherApi';
import type {
  ApiLogEntry,
  LocationResult,
  UnitPreferences,
  WeatherDashboardData,
} from './types/weather';
import {
  degToCardinal,
  formatCityClock,
  formatCoordinates,
  formatPressure,
  formatTemp,
  formatTimeOnly,
  formatVisibility,
  formatWind,
  getUvAssessment,
  getWeatherCondition,
} from './utils/weatherFormatters';

type ThemePreset = 'observatory' | 'forest' | 'alpine' | 'daylight';
type NavSection = 'overview' | 'hourly' | 'forecast' | 'air-quality';

const THEME_PRESETS: { id: ThemePreset; label: string; isDark: boolean; swatch: string }[] = [
  { id: 'observatory', label: 'Observatory', isDark: true, swatch: '#20c9e5' },
  { id: 'forest', label: 'Forest', isDark: true, swatch: '#10b981' },
  { id: 'alpine', label: 'Alpine', isDark: true, swatch: '#3b82f6' },
  { id: 'daylight', label: 'Daylight', isDark: false, swatch: '#0284c7' },
];

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'hourly', label: 'Hourly' },
  { id: 'forecast', label: '7-Day' },
  { id: 'air-quality', label: 'Air Quality' },
];

const DEFAULT_LOCATIONS: LocationResult[] = [
  {
    id: '5391959-37.775--122.419',
    name: 'San Francisco',
    latitude: 37.7749,
    longitude: -122.4194,
    admin1: 'California',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/Los_Angeles',
  },
  {
    id: '1850147-35.690-139.692',
    name: 'Tokyo',
    latitude: 35.6895,
    longitude: 139.6917,
    country: 'Japan',
    countryCode: 'Japan',
    timezone: 'Asia/Tokyo',
  },
  {
    id: '2643743-51.509--0.126',
    name: 'London',
    latitude: 51.5085,
    longitude: -0.1257,
    admin1: 'England',
    country: 'United Kingdom',
    countryCode: 'GB',
    timezone: 'Europe/London',
  },
  {
    id: '5128581-40.714--74.006',
    name: 'New York',
    latitude: 40.7143,
    longitude: -74.006,
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/New_York',
  },
];

const STORAGE_KEYS = {
  SAVED: 'meridian.savedLocations.v2',
  RECENT: 'meridian.recentLocations.v1',
  ACTIVE: 'meridian.activeLocation.v1',
  UNITS: 'meridian.units.v1',
  THEME: 'meridian.themePreset.v2',
};

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemePreset>(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEYS.THEME) as ThemePreset | null;
      if (stored && THEME_PRESETS.some((t) => t.id === stored)) return stored;
      return 'observatory';
    } catch {
      return 'observatory';
    }
  });

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [units, setUnits] = useState<UnitPreferences>(() =>
    loadJsonStorage<UnitPreferences>(STORAGE_KEYS.UNITS, {
      temperature: 'celsius',
      wind: 'kmh',
      pressure: 'hpa',
    })
  );

  const [savedLocations, setSavedLocations] = useState<LocationResult[]>(() =>
    loadJsonStorage<LocationResult[]>(STORAGE_KEYS.SAVED, DEFAULT_LOCATIONS)
  );

  const [recentLocations, setRecentLocations] = useState<LocationResult[]>(() =>
    loadJsonStorage<LocationResult[]>(STORAGE_KEYS.RECENT, [])
  );

  const [activeLocation, setActiveLocation] = useState<LocationResult>(() =>
    loadJsonStorage<LocationResult>(STORAGE_KEYS.ACTIVE, DEFAULT_LOCATIONS[0])
  );

  const [weatherData, setWeatherData] = useState<WeatherDashboardData | null>(null);
  const [quickWeatherMap, setQuickWeatherMap] = useState<Record<string, QuickLocationWeather>>({});
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [errorState, setErrorState] = useState<{ title: string; message: string } | null>(null);
  const [apiLogs, setApiLogs] = useState<ApiLogEntry[]>([]);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  const activeFetchAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const preset = THEME_PRESETS.find((t) => t.id === theme) ?? THEME_PRESETS[0];
    root.setAttribute('data-theme', preset.id);
    if (preset.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(STORAGE_KEYS.THEME, preset.id);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.UNITS, JSON.stringify(units));
    } catch {
      // Ignore storage error
    }
  }, [units]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(savedLocations));
    } catch {
      // Ignore storage error
    }
  }, [savedLocations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.RECENT, JSON.stringify(recentLocations));
    } catch {
      // Ignore storage error
    }
  }, [recentLocations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.ACTIVE, JSON.stringify(activeLocation));
    } catch {
      // Ignore storage error
    }
  }, [activeLocation]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const appendApiLogs = useCallback((incoming: ApiLogEntry[]) => {
    setApiLogs((prev) => [...incoming, ...prev].slice(0, 8));
  }, []);

  const loadWeatherForLocation = useCallback(
    async (loc: LocationResult, mode: 'initial' | 'refresh' = 'initial') => {
      activeFetchAbort.current?.abort();
      const controller = new AbortController();
      activeFetchAbort.current = controller;

      if (mode === 'refresh') {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorState(null);

      try {
        const { data, logs } = await fetchWeatherBundle(loc, controller.signal);
        setWeatherData(data);
        appendApiLogs(logs);
        setQuickWeatherMap((prev) => ({
          ...prev,
          [loc.id]: {
            tempC: data.current.temperatureC,
            weatherCode: data.current.weatherCode,
            isDay: data.current.isDay,
          },
        }));
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof WeatherApiError) {
          const title =
            err.code === 'NETWORK_ERROR'
              ? 'Network Connection Error'
              : err.code === 'HTTP_ERROR'
                ? 'Weather API Unavailable'
                : 'Data Parsing Error';
          setErrorState({ title, message: err.message });
        } else {
          setErrorState({
            title: 'Unexpected Error',
            message: 'Unable to retrieve weather telemetry for this location.',
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [appendApiLogs]
  );

  useEffect(() => {
    loadWeatherForLocation(activeLocation, 'initial');
    return () => activeFetchAbort.current?.abort();
  }, [activeLocation, loadWeatherForLocation]);

  useEffect(() => {
    const controller = new AbortController();
    const missing = savedLocations.filter((loc) => !quickWeatherMap[loc.id]);
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (loc) => {
        const summary = await fetchQuickLocationSummary(loc, controller.signal);
        if (summary && !controller.signal.aborted) {
          setQuickWeatherMap((prev) => ({ ...prev, [loc.id]: summary }));
        }
      })
    );

    return () => controller.abort();
  }, [savedLocations, quickWeatherMap]);

  const handleSelectLocation = useCallback((loc: LocationResult) => {
    setActiveLocation(loc);
    setRecentLocations((prev) => {
      const filtered = prev.filter((item) => item.id !== loc.id);
      return [loc, ...filtered].slice(0, 5);
    });
  }, []);

  const handleToggleSaveLocation = () => {
    setSavedLocations((prev) => {
      const exists = prev.some((item) => item.id === activeLocation.id);
      if (exists) {
        return prev.filter((item) => item.id !== activeLocation.id);
      }
      return [activeLocation, ...prev];
    });
  };

  const handleSaveActive = () => {
    setSavedLocations((prev) => {
      if (prev.some((item) => item.id === activeLocation.id)) return prev;
      return [activeLocation, ...prev];
    });
  };

  const handleRemoveSaved = (id: string) => {
    setSavedLocations((prev) => prev.filter((item) => item.id !== id));
  };

  const handleNavigateSection = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    const el = document.getElementById(section);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleLocateMe = () => {
    if (!('geolocation' in navigator)) {
      setErrorState({
        title: 'Geolocation Unsupported',
        message:
          'Your browser does not support automatic location detection. Search by city name instead.',
      });
      return;
    }

    setIsLocating(true);
    setErrorState(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const resolved = await reverseGeocodeCoordinates(
            pos.coords.latitude,
            pos.coords.longitude
          );
          handleSelectLocation(resolved);
        } catch {
          setErrorState({
            title: 'Location Lookup Failed',
            message: 'Coordinates were detected, but resolving the station failed. Please retry.',
          });
        } finally {
          setIsLocating(false);
        }
      },
      (geoErr) => {
        setIsLocating(false);
        const msg =
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'Location permission was denied. Enable browser location access or search for a city manually.'
            : geoErr.code === geoErr.TIMEOUT
              ? 'Location request timed out. Please try again or search by city.'
              : 'Unable to determine your current coordinates.';
        setErrorState({ title: 'Geolocation Error', message: msg });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  const isSaved = useMemo(
    () => savedLocations.some((item) => item.id === activeLocation.id),
    [savedLocations, activeLocation.id]
  );

  const currentHourPoint = weatherData?.hourly[0];
  const todayDaily = weatherData?.daily[0];
  const conditionMeta = weatherData
    ? getWeatherCondition(weatherData.current.weatherCode, weatherData.current.isDay)
    : null;

  const meteorologicalSummary = useMemo(() => {
    if (!weatherData || !conditionMeta || !todayDaily) return '';
    const peakPrecip = Math.max(
      ...weatherData.hourly.slice(0, 12).map((h) => h.precipitationProbability),
      0
    );
    const windStr = formatWind(weatherData.current.windSpeedKmh, units.wind);
    const cardinal = degToCardinal(weatherData.current.windDirectionDeg);
    return `${conditionMeta.shortNote} with ${windStr} ${cardinal} winds; up to ${peakPrecip}% chance of precipitation over the next 12 hours.`;
  }, [weatherData, conditionMeta, todayDaily, units.wind]);

  const uvCurrent = currentHourPoint?.uvIndex ?? 0;
  const uvMeta = getUvAssessment(uvCurrent);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Top Bar Contract + Mobile Drawer Trigger */}
      <header
        style={{ backgroundColor: 'var(--bg-header)' }}
        className="sticky top-0 z-30 border-b border-[var(--border-subtle)] backdrop-blur-md"
      >
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              handleNavigateSection('overview');
            }}
            className="font-display text-lg font-bold tracking-wider text-[var(--text-primary)] whitespace-nowrap shrink-0"
          >
            MERIDIAN
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Dashboard sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavigateSection(item.id);
                  }}
                  className={`whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-[var(--accent-soft-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (+ mobile menu toggle on small screens) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={isLocating}
              className="inline-flex h-9 items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <LocateFixed
                className={`h-3.5 w-3.5 ${isLocating ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isLocating ? 'Locating...' : 'Locate Me'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Responsive Navigation Menu */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile dashboard sections"
            className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 md:hidden"
          >
            <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
              {NAV_ITEMS.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavigateSection(item.id);
                    }}
                    className={`py-2.5 text-sm font-medium ${
                      isActive ? 'text-[var(--accent-soft-text)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Workspace Search, Theme Selector & Utility Toolbar */}
        <div className="mb-6 flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-5 xl:flex-row xl:items-start xl:justify-between">
          <SearchLocationBar
            onSelectLocation={handleSelectLocation}
            onSearchLog={(log) => appendApiLogs([log])}
          />

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Weather Theme Selector */}
            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex h-10 flex-wrap items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5"
            >
              <Palette
                className="ml-1.5 mr-1 hidden h-3.5 w-3.5 text-[var(--text-muted)] sm:inline-block"
                aria-hidden="true"
              />
              {THEME_PRESETS.map((preset) => {
                const isActive = theme === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setTheme(preset.id)}
                    aria-pressed={isActive}
                    className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: preset.swatch }}
                      aria-hidden="true"
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleLocateMe}
              disabled={isLocating}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              <LocateFixed
                className={`h-3.5 w-3.5 text-[var(--accent-soft-text)] ${
                  isLocating ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span>Locate Me</span>
            </button>

            <button
              type="button"
              onClick={() => loadWeatherForLocation(activeLocation, 'refresh')}
              disabled={isLoading || isRefreshing}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
            >
              <Code2 className="h-3.5 w-3.5 text-[var(--accent-soft-text)]" aria-hidden="true" />
              <span>API JSON</span>
            </button>
          </div>
        </div>

        {/* Error Alert Banner */}
        {errorState && (
          <div
            role="alert"
            className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-rose-300 bg-rose-50 px-5 py-4 sm:flex-row sm:items-center dark:border-rose-900/70 dark:bg-rose-950/40"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-sm font-semibold text-rose-900 dark:text-rose-200">
                  {errorState.title}
                </h2>
                <p className="mt-0.5 text-xs text-rose-800 dark:text-rose-300">
                  {errorState.message}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => loadWeatherForLocation(activeLocation, 'initial')}
                className="h-9 rounded-lg bg-rose-700 px-3.5 text-xs font-medium text-white transition-colors hover:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-500"
              >
                Retry Request
              </button>
              <button
                type="button"
                onClick={() => setErrorState(null)}
                className="h-9 rounded-lg border border-rose-300 bg-white px-3.5 text-xs font-medium text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-200 dark:hover:bg-rose-950"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Sidebar + Primary Dashboard Stage */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <LocationSidebar
            activeLocation={activeLocation}
            savedLocations={savedLocations}
            recentLocations={recentLocations}
            quickWeatherMap={quickWeatherMap}
            units={units}
            onSelectLocation={handleSelectLocation}
            onSaveActive={handleSaveActive}
            onRemoveSaved={handleRemoveSaved}
            onChangeUnits={setUnits}
          />

          <div className="min-w-0 flex-1 space-y-6">
            {isLoading && !weatherData ? (
              <DashboardSkeleton />
            ) : weatherData && conditionMeta ? (
              <>
                {/* Hero Current Observation & 6-Metric Telemetry Strip */}
                <section
                  id="overview"
                  className="hero-atmosphere scroll-mt-20 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                >
                  {/* Top Hero Block */}
                  <div className="flex flex-col justify-between gap-6 p-6 md:flex-row md:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
                        <span className="font-mono tabular-nums">
                          {formatCityClock(weatherData.timezone, nowTick)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatCoordinates(
                            weatherData.location.latitude,
                            weatherData.location.longitude
                          )}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Elev. {weatherData.elevationMeters} m
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-baseline gap-3">
                        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                          {weatherData.location.name}
                        </h1>
                        {(weatherData.location.admin1 || weatherData.location.country) && (
                          <span className="text-sm font-normal text-[var(--text-muted)]">
                            {[weatherData.location.admin1, weatherData.location.country]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        )}
                      </div>

                      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
                        {meteorologicalSummary}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-4">
                        <button
                          type="button"
                          onClick={handleToggleSaveLocation}
                          style={
                            isSaved
                              ? {
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent-soft-text)',
                                }
                              : undefined
                          }
                          className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-xs font-medium transition-colors ${
                            isSaved
                              ? 'border-[var(--accent-primary)]/40'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Saved Station</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Save Station</span>
                            </>
                          )}
                        </button>

                        {todayDaily && (
                          <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                            <span className="inline-flex items-center gap-1">
                              <Sunrise className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                              <span>{formatTimeOnly(todayDaily.sunrise)}</span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Sunset className="h-3.5 w-3.5 text-orange-500" aria-hidden="true" />
                              <span>{formatTimeOnly(todayDaily.sunset)}</span>
                            </span>
                          </div>
                        )}

                        <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                          Updated{' '}
                          {new Date(weatherData.fetchedAtIso).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          ({weatherData.timezoneAbbreviation})
                        </span>
                      </div>
                    </div>

                    {/* Dominant Temperature & Animated Weather Emblem */}
                    <div className="flex items-center gap-5 border-t border-[var(--border-subtle)] pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-8">
                      <WeatherIcon
                        code={weatherData.current.weatherCode}
                        isDay={weatherData.current.isDay}
                        size={72}
                        animate
                        className="shrink-0"
                      />
                      <div>
                        <div className="font-mono text-5xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                          {formatTemp(weatherData.current.temperatureC, units.temperature)}
                        </div>
                        <div className="mt-1 text-sm font-medium text-[var(--text-secondary)]">
                          {conditionMeta.label}
                        </div>
                        <div className="mt-1 flex items-center gap-2 font-mono text-xs tabular-nums text-[var(--text-muted)]">
                          <span>
                            Feels{' '}
                            {formatTemp(
                              weatherData.current.apparentTemperatureC,
                              units.temperature,
                              false
                            )}
                          </span>
                          {todayDaily && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                H {formatTemp(todayDaily.tempMaxC, units.temperature, false)} / L{' '}
                                {formatTemp(todayDaily.tempMinC, units.temperature, false)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 6-Metric Atmospheric Telemetry Strip */}
                  <div className="grid grid-cols-2 divide-x divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] sm:grid-cols-3 xl:grid-cols-6 xl:divide-y-0">
                    <div className="p-4">
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span>Wind & Gusts</span>
                        <Compass
                          className="h-3.5 w-3.5 text-[var(--accent-soft-text)] transition-transform duration-300"
                          style={{
                            transform: `rotate(${weatherData.current.windDirectionDeg}deg)`,
                          }}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatWind(weatherData.current.windSpeedKmh, units.wind)}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                        {degToCardinal(weatherData.current.windDirectionDeg)} · Gusts{' '}
                        {formatWind(weatherData.current.windGustsKmh, units.wind)}
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="text-xs text-[var(--text-muted)]">Humidity</div>
                      <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                        {weatherData.current.humidity}%
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                        Dew point{' '}
                        {currentHourPoint
                          ? formatTemp(currentHourPoint.dewPointC, units.temperature)
                          : '--'}
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="text-xs text-[var(--text-muted)]">Pressure</div>
                      <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatPressure(weatherData.current.pressureMslHpa, units.pressure)}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                        Surface {formatPressure(weatherData.current.surfacePressureHpa, units.pressure)}
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="text-xs text-[var(--text-muted)]">UV Index</div>
                      <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                        {uvCurrent.toFixed(1)}
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                        {uvMeta.label} exposure
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="text-xs text-[var(--text-muted)]">Visibility</div>
                      <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                        {currentHourPoint
                          ? formatVisibility(currentHourPoint.visibilityMeters, units.wind)
                          : '--'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {(currentHourPoint?.visibilityMeters ?? 10000) >= 10000
                          ? 'Clear horizon'
                          : 'Reduced range'}
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="text-xs text-[var(--text-muted)]">Cloud / Precip</div>
                      <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                        {weatherData.current.cloudCover}%
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                        {weatherData.current.precipitationMm.toFixed(1)} mm current
                      </div>
                    </div>
                  </div>
                </section>

                {/* 24-Hour Interactive Chart */}
                <div className="scroll-mt-20">
                  <HourlyChart hourly={weatherData.hourly} units={units} />
                </div>

                {/* 7-Day Forecast */}
                <div className="scroll-mt-20">
                  <DailyForecastList daily={weatherData.daily} units={units} />
                </div>

                {/* Air Quality & Solar Trajectory Split */}
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                  <div className="scroll-mt-20 xl:col-span-2">
                    <AirQualityCard
                      airQuality={weatherData.airQuality}
                      error={weatherData.airQualityError}
                    />
                  </div>
                  {todayDaily && (
                    <SolarPathCard
                      sunriseIso={todayDaily.sunrise}
                      sunsetIso={todayDaily.sunset}
                      currentIso={weatherData.current.time}
                      isDay={weatherData.current.isDay}
                    />
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </main>

      <footer className="mt-12 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-6">
        <div className="mx-auto flex max-w-[1380px] flex-col items-start justify-between gap-3 px-4 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <span>MERIDIAN — Real-time meteorological forecasts & air quality telemetry</span>
          <span>Data sourced live via Open-Meteo REST APIs</span>
        </div>
      </footer>

      <ApiInspectorDrawer
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        logs={apiLogs}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading weather telemetry">
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-3">
            <div className="h-3.5 w-52 rounded bg-[var(--bg-surface-muted)]" />
            <div className="h-8 w-64 rounded bg-[var(--bg-surface-muted)]" />
            <div className="h-4 w-96 max-w-full rounded bg-[var(--bg-surface-muted)]" />
          </div>
          <div className="h-16 w-44 rounded bg-[var(--bg-surface-muted)]" />
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-5 sm:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <div className="h-3 w-16 rounded bg-[var(--bg-surface-muted)]" />
              <div className="h-5 w-20 rounded bg-[var(--bg-surface-muted)]" />
            </div>
          ))}
        </div>
      </div>

      <div className="h-80 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
      <div className="h-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
    </div>
  );
}
