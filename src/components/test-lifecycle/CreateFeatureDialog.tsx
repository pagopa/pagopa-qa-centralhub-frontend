"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  INPUT_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
  SELECT_CLASS,
} from "@/components/ui/formStyles";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  useCreateTlFeature,
  useCreateTlFeatureFromFile,
  useTlFreeFeatureNumbers,
  useTlImportPreview,
  useTlScopes,
} from "@/hooks/useTestLifecycle";
import { useUsers } from "@/hooks/useUsers";
import {
  apiErrorCode,
  apiErrorMessage,
  apiErrorReasons,
  defaultTestType,
  TEST_TYPES,
  validationMessages,
} from "@/lib/test-lifecycle";
import type { TlImportFileSource, TlImportPreview, TlTestType } from "@/types/test-lifecycle";
import { FreeNumberChoice, needsNumberChoice } from "./FreeNumberChoice";
import { ImportPreviewBox } from "./ImportPreviewBox";

type Origin = "empty" | "file" | "git";

const ORIGINS: { value: Origin; label: string }[] = [
  { value: "empty", label: "Vuota" },
  { value: "file", label: "Da file" },
  { value: "git", label: "Da Git" },
];

/** Same limit as the backend (characters of the uploaded text). */
const UPLOAD_MAX_CHARS = 1_048_576;

class NotUtf8Error extends Error {}

/**
 * Text of a local file, strictly UTF-8: a Latin-1 file would otherwise be read with "�" in
 * place of accented letters, silently. FileReader works in every browser and in the test DOM.
 */
function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(new TextDecoder("utf-8", { fatal: true }).decode(reader.result as ArrayBuffer));
      } catch {
        reject(new NotUtf8Error());
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

function errorText(err: unknown, fallback: string): string {
  return (
    apiErrorMessage(err) ??
    (apiErrorReasons(err).join(" ") || validationMessages(err).join(" ") || fallback)
  );
}

/** Remounts the form on every open / default-scope change so state is re-seeded from props. */
export function CreateFeatureDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultScopeId?: string;
}) {
  return (
    <CreateFeatureForm key={`${props.open}-${props.defaultScopeId ?? ""}`} {...props} />
  );
}

function CreateFeatureForm({
  open,
  onOpenChange,
  defaultScopeId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultScopeId?: string;
}) {
  const router = useRouter();
  const { data: session, status: sessionStatus } = useSession();
  const { data: scopes } = useTlScopes();
  const { data: users } = useUsers();
  const createFeature = useCreateTlFeature();
  const createFromFile = useCreateTlFeatureFromFile();
  const previewFile = useTlImportPreview();

  const [scopeId, setScopeId] = useState(defaultScopeId ?? "");
  const [title, setTitle] = useState("");
  const [pickedOwner, setPickedOwner] = useState<string | null>(null);
  // null = not chosen yet: follows the folder of the selected scope
  const [pickedType, setPickedType] = useState<TlTestType | "" | null>(null);
  const [origin, setOrigin] = useState<Origin>("empty");
  const [source, setSource] = useState<TlImportFileSource | null>(null);
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState<TlImportPreview | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [targetPath, setTargetPath] = useState("");
  // null = not chosen: asked only when the scope has gaps left by deleted features
  const [pickedNumber, setPickedNumber] = useState<number | null>(null);
  const freeNumbers = useTlFreeFeatureNumbers(scopeId || undefined);

  // Only active users can own a feature (the backend rejects the others).
  const activeUsers = users?.items.filter((u) => u.is_active) ?? [];
  const sessionEmail = session?.user?.email?.toLowerCase() ?? null;
  const currentUserId =
    activeUsers.find((u) => u.email.toLowerCase() === sessionEmail)?.id ?? "";

  // Precompiled with the current user until the user picks another one.
  const ownerId = pickedOwner ?? currentUserId;

  const scopeFolder = scopes?.find((s) => s.id === scopeId)?.repo_folder;
  const testType = pickedType ?? defaultTestType(scopeFolder) ?? "";

  const fromFile = origin !== "empty";
  const pending = createFeature.isPending || createFromFile.isPending;
  const sessionReady = sessionStatus !== "loading" && !!sessionEmail;
  const sourceReady = !fromFile || (!!source && !!preview && !preview.existing_feature);
  const numberReady = !freeNumbers.isLoading && !needsNumberChoice(freeNumbers.data, pickedNumber);
  const canSubmit =
    sessionReady && !!scopeId && !!title.trim() && sourceReady && numberReady && !pending;

  /** Forgets what was read: a new file, link or origin needs a new preview. */
  // Each new file, link or origin starts a new request: a preview of an older one is dropped.
  const request = useRef(0);
  const resetSource = () => {
    request.current += 1;
    setSource(null);
    setPreview(null);
    setFileError(null);
    setTargetPath("");
  };

  const readSource = async (next: TlImportFileSource) => {
    resetSource();
    const ticket = request.current;
    try {
      const result = await previewFile.mutateAsync({ ...next, scope_id: scopeId });
      if (ticket !== request.current) return;
      setSource(next);
      setPreview(result);
      setTitle(result.title);
      if (result.test_type) setPickedType(result.test_type);
      setTargetPath(next.source === "git" ? result.source_path ?? "" : "");
    } catch (err) {
      if (ticket !== request.current) return;
      setFileError(errorText(err, "Il file non è leggibile."));
    }
  };

  const onFile = async (file: File | undefined) => {
    resetSource();
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".feature")) {
      setFileError("Serve un file .feature.");
      return;
    }
    const ticket = request.current;
    let content: string;
    try {
      content = await readText(file);
      if (ticket !== request.current) return; // another file was picked meanwhile
    } catch (err) {
      if (ticket !== request.current) return;
      setFileError(err instanceof NotUtf8Error ? "Il file non è in UTF-8." : "Il file non è leggibile.");
      return;
    }
    if (content.length > UPLOAD_MAX_CHARS) {
      setFileError("Il file supera 1 MB.");
      return;
    }
    await readSource({ source: "upload", filename: file.name, content });
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    const base = {
      scope_id: scopeId,
      title: title.trim(),
      design_owner_id: ownerId || null,
      test_type: testType || null,
      number: pickedNumber,
    };
    // someone else took the chosen number meanwhile: ask again with the current gaps
    const onError = (err: unknown) => {
      if (apiErrorCode(err) !== "number_not_free") return;
      setPickedNumber(null);
      void freeNumbers.refetch();
    };
    const onSuccess = (featureId: string) => {
      setTitle("");
      onOpenChange(false);
      router.push(`/test-lifecycle/${featureId}`);
    };
    if (!fromFile) {
      createFeature.mutate(base, { onSuccess: (feature) => onSuccess(feature.id), onError });
      return;
    }
    if (!source) return;
    const path = targetPath.trim();
    // a Git file keeps its own path unless the person changed it
    const chosen = path && !(source.source === "git" && path === preview?.source_path) ? path : null;
    createFromFile.mutate(
      { ...base, ...source, target_path: chosen },
      { onSuccess: (result) => onSuccess(result.feature.id), onError },
    );
  };

  const submitError = createFeature.error ?? createFromFile.error;
  const submitErrorText = submitError ? errorText(submitError, "Creazione non riuscita.") : null;
  const folder = (scopeFolder ?? "").replace(/\/+$/, "");
  const pathPlaceholder = `${folder ? `${folder}/` : ""}<CODICE>_<Titolo>.feature`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nuova feature</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <SegmentedControl
            label="Origine"
            value={origin}
            options={ORIGINS}
            onChange={(next) => {
              setOrigin(next);
              setUrl("");
              resetSource();
            }}
          />
          <label className="flex flex-col gap-1 text-xs text-text-dim">
            Ambito
            <select
              className={SELECT_CLASS}
              value={scopeId}
              onChange={(e) => {
                setScopeId(e.target.value);
                setPickedNumber(null);
              }}
            >
              <option value="">Seleziona un ambito…</option>
              {scopes?.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
              ))}
            </select>
          </label>
          <FreeNumberChoice
            numbers={freeNumbers.data}
            value={pickedNumber}
            onChange={setPickedNumber}
            digits={3}
            what="feature"
          />
          {origin === "file" && (
            <label className="flex flex-col gap-1 text-xs text-text-dim">
              Feature file
              <input
                type="file"
                accept=".feature"
                className="text-[13px] text-text"
                disabled={!scopeId}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = ""; // picking the same file again must read it again
                  void onFile(file);
                }}
              />
            </label>
          )}
          {origin === "git" && (
            <div className="flex items-end gap-2">
              <label className="flex flex-1 flex-col gap-1 text-xs text-text-dim">
                Link al feature file su GitHub
                <input
                  className={INPUT_CLASS}
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    resetSource();
                  }}
                  placeholder="https://github.com/…/blob/<branch>/…/file.feature"
                />
              </label>
              <button
                type="button"
                className={SECONDARY_BUTTON_CLASS}
                disabled={!scopeId || !url.trim() || previewFile.isPending}
                onClick={() => void readSource({ source: "git", url: url.trim() })}
              >
                Leggi
              </button>
            </div>
          )}
          {fromFile && fileError && (
            <p role="alert" className="text-danger text-[13px]">
              {fileError}
            </p>
          )}
          {fromFile && preview && <ImportPreviewBox preview={preview} />}
          <label className="flex flex-col gap-1 text-xs text-text-dim">
            Titolo
            <input
              className={INPUT_CLASS}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Titolo della feature"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-dim">
            Owner design
            <select
              className={SELECT_CLASS}
              value={ownerId}
              onChange={(e) => setPickedOwner(e.target.value)}
            >
              <option value="">Nessuno</option>
              {activeUsers.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-dim">
            Test type
            <select
              className={SELECT_CLASS}
              value={testType}
              onChange={(e) => setPickedType(e.target.value as TlTestType | "")}
            >
              <option value="">Nessuno</option>
              {TEST_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          {fromFile && (
            <div className="flex flex-col gap-1">
              <label className="flex flex-col gap-1 text-xs text-text-dim">
                Percorso sul repository
                <input
                  className={INPUT_CLASS}
                  value={targetPath}
                  onChange={(e) => setTargetPath(e.target.value)}
                  placeholder={pathPlaceholder}
                />
              </label>
              <span className="text-[11px] text-text-muted">
                Facoltativo: si può cambiare dalla scheda della feature finché non è pubblicata.
              </span>
            </div>
          )}
          {submitErrorText && (
            <p role="alert" className="text-danger text-[13px]">
              {submitErrorText}
            </p>
          )}
        </div>

        <DialogFooter>
          <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
            Annulla
          </button>
          <button type="button" className={PRIMARY_BUTTON_CLASS} disabled={!canSubmit} onClick={handleSubmit}>
            Crea feature
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
