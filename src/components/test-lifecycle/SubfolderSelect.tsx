"use client";

import { SELECT_CLASS } from "@/components/ui/formStyles";
import { useTlScopeFolders } from "@/hooks/useTestLifecycle";

const OUTSIDE = "__outside__";

/** Folder of `path` relative to `root` ("" = the root itself), or null when it is not under it. */
export function folderOf(path: string, root: string): string | null {
  const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
  if (dir === root) return "";
  return dir.startsWith(`${root}/`) ? dir.slice(root.length + 1) : null;
}

/** `path` moved to `folder` under `root`, keeping its file name. */
export function moveToFolder(path: string, root: string, folder: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  return [root, folder, name].filter(Boolean).join("/");
}

/**
 * Subfolder of the scope's root folder for a feature file: the folders that already hold feature
 * files on main. Hidden when the scope has no root or the repository cannot be read.
 */
export function SubfolderSelect({
  scopeId,
  path,
  onChange,
}: {
  scopeId: string;
  /** Current file path (chosen, or the default one). */
  path: string;
  onChange: (path: string) => void;
}) {
  const { data } = useTlScopeFolders(scopeId);
  if (!data?.root || !data.available || !path) return null;
  const root = data.root;
  const current = folderOf(path, root);
  const folders = Array.from(new Set(["", ...data.folders, ...(current !== null ? [current] : [])])).sort((a, b) =>
    a.localeCompare(b),
  );

  return (
    <div className="flex flex-col gap-1 font-mono text-[11px] uppercase text-text-dim">
      <label htmlFor={`tl-subfolder-${scopeId}`}>Sottocartella</label>
      <select
        id={`tl-subfolder-${scopeId}`}
        className={`${SELECT_CLASS} font-mono text-[13px] normal-case`}
        value={current ?? OUTSIDE}
        onChange={(e) => {
          if (e.target.value !== OUTSIDE) onChange(moveToFolder(path, root, e.target.value));
        }}
      >
        {current === null && <option value={OUTSIDE}>Fuori dalla cartella dell&apos;ambito</option>}
        {folders.map((f) => (
          <option key={f || "(root)"} value={f}>
            {f ? `${f}/` : `${root.split("/").pop()}/ (radice dell'ambito)`}
          </option>
        ))}
      </select>
      <span className="normal-case font-sans text-[12px] text-text-muted">
        Per una sottocartella nuova scrivila nel percorso.
      </span>
    </div>
  );
}
