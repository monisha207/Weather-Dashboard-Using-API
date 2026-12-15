import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { ApiLogEntry } from '../types/weather';

interface ApiInspectorDrawerProps {
  open: boolean;
  onClose: () => void;
  logs: ApiLogEntry[];
}

export function ApiInspectorDrawer({ open, onClose, logs }: ApiInspectorDrawerProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const activeLog = logs[Math.min(selectedIdx, Math.max(logs.length - 1, 0))];
  const formattedJson = activeLog ? JSON.stringify(activeLog.payload, null, 2) : '{}';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="REST API Response Inspector"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              REST API Response Inspector
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Live Fetch API requests and parsed JSON payloads for the active location
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {logs.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-[var(--text-muted)]">
            No API requests recorded yet. Search for a location to inspect live JSON payloads.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-5 py-3">
              <div className="flex flex-wrap gap-1.5">
                {logs.map((entry, idx) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      idx === selectedIdx
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    {entry.endpointName}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy JSON'}</span>
              </button>
            </div>

            {activeLog && (
              <div className="border-b border-[var(--border-subtle)] px-5 py-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums text-[var(--text-secondary)]">
                  <span>
                    HTTP{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {activeLog.status} OK
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeLog.durationMs} ms</span>
                  <span aria-hidden="true">·</span>
                  <span>{new Date(activeLog.timestamp).toLocaleTimeString()}</span>
                </div>
                <div className="mt-1.5 break-all font-mono text-[11px] text-[var(--text-muted)]">
                  GET {activeLog.url}
                </div>
              </div>
            )}

            <pre className="scrollbar-thin flex-1 overflow-auto bg-[#05080f] p-5 font-mono text-xs leading-relaxed text-slate-200">
              <code>{formattedJson}</code>
            </pre>
          </>
        )}
      </div>
    </div>
  );
}
