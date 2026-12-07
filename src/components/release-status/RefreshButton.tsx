import { useEffect, type MouseEvent } from "react";
import { RefreshCw } from "lucide-react";
import { ApiError } from "@/lib/api";

export const REFRESH_BUSY_MESSAGE = "Sincronizzazione in corso, riprova tra poco";
const REFRESH_FAILED_MESSAGE = "Aggiornamento non riuscito";
const ERROR_VISIBLE_MS = 5000;

export function refreshErrorMessage(error: unknown): string {
  return error instanceof ApiError && error.status === 409 ? REFRESH_BUSY_MESSAGE : REFRESH_FAILED_MESSAGE;
}

interface RefreshButtonProps {
  label: string;
  onRefresh: () => void;
  pending: boolean;
  disabledReason: string | null;
  error?: string | null;
  /** Called a few seconds after an error is shown, to clear it. */
  onDismissError?: () => void;
}

/** Small ↻ button that refreshes one application or product; never reaches the row behind it. */
export function RefreshButton({ label, onRefresh, pending, disabledReason, error = null, onDismissError }: RefreshButtonProps) {
  useEffect(() => {
    if (!error || !onDismissError) return;
    const timer = setTimeout(onDismissError, ERROR_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [error, onDismissError]);

  const click = (event: MouseEvent) => {
    event.stopPropagation();
    onRefresh();
  };

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={label}
        title={disabledReason ?? label}
        disabled={pending || disabledReason !== null}
        onClick={click}
        className="inline-flex size-6 items-center justify-center rounded-md text-text-dim transition-colors hover:bg-subtle hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} aria-hidden="true" />
      </button>
      {error && (
        <span
          role="status"
          className="absolute right-0 top-full z-20 mt-1 whitespace-nowrap rounded-md border border-danger/30 bg-danger-soft px-2 py-1 text-[11px] text-danger shadow-sm"
        >
          {error}
        </span>
      )}
    </span>
  );
}
