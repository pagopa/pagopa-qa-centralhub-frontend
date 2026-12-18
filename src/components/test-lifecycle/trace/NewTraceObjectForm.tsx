"use client";

import { useState } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { INPUT_CLASS, PRIMARY_BUTTON_CLASS, SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";
import { useCreateTlTestObject } from "@/hooks/useTestLifecycle";
import { apiErrorMessage, validationMessages } from "@/lib/test-lifecycle";
import type { TlTestObject } from "@/types/test-lifecycle";

const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,99}$/;

/** Name of a new, empty traceability object; `onCreated` receives it once saved. */
export function NewTraceObjectForm({
  onCreated,
  onCancel,
}: {
  onCreated: (created: TlTestObject) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState("");
  const create = useCreateTlTestObject();
  const clean = name.trim().replace(/\s+/g, " ");
  const valid = NAME_PATTERN.test(clean);
  const error = create.error
    ? (apiErrorMessage(create.error) ?? (validationMessages(create.error).join(" ") || "Creazione non riuscita."))
    : null;

  const submit = () => {
    if (!valid || create.isPending) return;
    create.mutate({ name: clean }, { onSuccess: (created) => onCreated(created) });
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <input
          className={`${INPUT_CLASS} min-w-[200px] flex-1`}
          aria-label="Nome del nuovo oggetto di tracciabilità"
          placeholder="Es. ODP"
          value={name}
          autoFocus
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button type="button" className={PRIMARY_BUTTON_CLASS} disabled={!valid || create.isPending} onClick={submit}>
          {create.isPending && <Spinner />}
          Crea
        </button>
        {onCancel && (
          <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={onCancel}>
            Annulla
          </button>
        )}
      </div>
      {clean && !valid && (
        <span className="text-[12px] text-danger">
          Lettere, cifre, spazi, punti, trattini e underscore; inizia con una lettera o una cifra.
        </span>
      )}
      {error && (
        <span role="alert" className="text-[12px] text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
