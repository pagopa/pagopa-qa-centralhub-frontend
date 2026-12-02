"use client";

import { useState } from "react";
import { INPUT_CLASS, SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";

const INITIATIVE_RE = /^[A-Za-z0-9]+-\d+$/;

/** Asks for the initiative of a document the backend could not place, and retries with it. */
export function InitiativeRetry({
  message,
  busy,
  onSubmit,
}: {
  message: string;
  busy: boolean;
  onSubmit: (initiative: string) => void;
}) {
  const [value, setValue] = useState("");
  const trimmed = value.trim();
  const valid = INITIATIVE_RE.test(trimmed);
  return (
    <div className="flex flex-col gap-2 text-[13px]">
      <p role="alert" className="text-danger">
        {message}
      </p>
      <label className="flex flex-col gap-1 text-xs text-text-dim">
        Iniziativa
        <input
          className={INPUT_CLASS}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Es. PFM-1"
        />
      </label>
      {trimmed && !valid && <span className="text-danger text-[12px]">Formato non valido (es. PFM-1)</span>}
      <div>
        <button
          type="button"
          className={SECONDARY_BUTTON_CLASS}
          disabled={!valid || busy}
          onClick={() => onSubmit(trimmed)}
        >
          Riprova con questa iniziativa
        </button>
      </div>
    </div>
  );
}
