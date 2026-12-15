import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, MapPin, Search, X } from 'lucide-react';
import { searchLocations, validateSearchQuery, WeatherApiError } from '../services/weatherApi';
import type { ApiLogEntry, LocationResult } from '../types/weather';
import { formatCoordinates } from '../utils/weatherFormatters';

interface SearchLocationBarProps {
  onSelectLocation: (location: LocationResult) => void;
  onSearchLog?: (log: ApiLogEntry) => void;
}

export function SearchLocationBar({ onSelectLocation, onSearchLog }: SearchLocationBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [highlightIndex, setHighlightIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      abortRef.current?.abort();
      setResults([]);
      setIsOpen(false);
      setValidationError(null);
      setIsSearching(false);
      return;
    }

    if (trimmed.length < 2) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    const formatError = validateSearchQuery(trimmed);
    if (formatError) {
      setValidationError(formatError);
      setResults([]);
      setIsOpen(false);
      return;
    }

    setValidationError(null);
    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsSearching(true);

      try {
        const { results: found, log } = await searchLocations(trimmed, controller.signal);
        onSearchLog?.(log);
        setResults(found);
        setHighlightIndex(0);
        setIsOpen(true);
        setValidationError(null);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setResults([]);
        setIsOpen(false);
        if (err instanceof WeatherApiError) {
          setValidationError(err.message);
        } else {
          setValidationError('Unable to complete location search.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [query, onSearchLog]);

  const handleChoose = (loc: LocationResult) => {
    setQuery('');
    setResults([]);
    setIsOpen(false);
    setValidationError(null);
    onSelectLocation(loc);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const issue = validateSearchQuery(query);
    if (issue) {
      setValidationError(issue);
      return;
    }

    if (isOpen && results.length > 0 && highlightIndex >= 0 && highlightIndex < results.length) {
      handleChoose(results[highlightIndex]);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsSearching(true);
    setValidationError(null);

    try {
      const { results: found, log } = await searchLocations(query, controller.signal);
      onSearchLog?.(log);
      if (found.length === 1) {
        handleChoose(found[0]);
      } else {
        setResults(found);
        setHighlightIndex(0);
        setIsOpen(true);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof WeatherApiError) {
        setValidationError(err.message);
      } else {
        setValidationError('Failed to look up that location.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsSearching(false);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      <form onSubmit={handleSubmit} noValidate className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => {
              if (results.length > 0) setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search city, region, or coordinates (e.g. Tokyo or 51.50, -0.12)"
            aria-label="Search weather location"
            aria-invalid={Boolean(validationError)}
            aria-expanded={isOpen}
            aria-autocomplete="list"
            className={`h-10 w-full rounded-lg border bg-[var(--bg-surface)] pr-9 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-2 focus:outline-offset-0 ${
              validationError
                ? 'border-rose-500 focus:outline-rose-500'
                : 'border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-[var(--accent-primary)]/25'
            }`}
          />

          {isSearching ? (
            <Loader2
              className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--accent-primary)]"
              aria-hidden="true"
            />
          ) : (
            query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                  setIsOpen(false);
                  setValidationError(null);
                }}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )
          )}
        </div>

        <button
          type="submit"
          className="h-10 whitespace-nowrap shrink-0 rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-primary-fg)] transition-colors hover:bg-[var(--accent-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          Search
        </button>
      </form>

      {validationError && (
        <div
          role="alert"
          className="mt-2 flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/60 dark:text-rose-200"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

      {isOpen && results.length > 0 && (
        <ul
          role="listbox"
          aria-label="Matching locations"
          className="absolute z-40 mt-1.5 w-full overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl"
        >
          {results.map((item, idx) => {
            const isHighlighted = idx === highlightIndex;
            const subtitle = [item.admin1, item.country].filter(Boolean).join(' · ');
            return (
              <li key={item.id} role="option" aria-selected={isHighlighted}>
                <button
                  type="button"
                  onClick={() => handleChoose(item)}
                  onMouseEnter={() => setHighlightIndex(idx)}
                  style={isHighlighted ? { backgroundColor: 'var(--accent-soft)' } : undefined}
                  className="flex w-full items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-4 py-2.5 text-left transition-colors last:border-b-0 hover:bg-[var(--bg-surface-hover)]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <MapPin className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {item.name}
                      </div>
                      {subtitle && (
                        <div className="truncate text-xs text-[var(--text-muted)]">{subtitle}</div>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                    {formatCoordinates(item.latitude, item.longitude)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
