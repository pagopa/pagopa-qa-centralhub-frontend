import Link from "next/link";
import type { TlImportPreview } from "@/types/test-lifecycle";

/** What creating a feature from a file would import: scenarios, dropped tags, header state. */
export function ImportPreviewBox({ preview }: { preview: TlImportPreview }) {
  const existing = preview.existing_feature;
  return (
    <div className="flex flex-col gap-1.5 rounded-[var(--radius-sm)] border border-border bg-subtle px-3 py-2 text-[13px] text-text">
      {existing ? (
        <p role="alert" className="text-danger">
          Questo file è già la feature{" "}
          <Link href={`/test-lifecycle/${existing.id}`} className="font-mono underline">
            {existing.code}
          </Link>
          .
        </p>
      ) : (
        <>
          <details>
            <summary className="cursor-pointer font-medium">{preview.scenarios.length} scenari</summary>
            <ul className="mt-1 list-disc pl-5 text-text-dim">
              {preview.scenarios.map((title, i) => (
                <li key={`${i}-${title}`}>{title}</li>
              ))}
            </ul>
          </details>
          {preview.ignored_tags.length > 0 && (
            <p className="text-text-muted">
              Tag non importati: {preview.ignored_tags.map((t) => `@${t}`).join(", ")}
            </p>
          )}
          {!preview.has_header && (
            <p className="text-text-muted">
              Il file non ha l&apos;intestazione dell&apos;hub: i tag verranno assegnati all&apos;importazione.
            </p>
          )}
        </>
      )}
    </div>
  );
}
