"use client";

import type { AuditLogDTO } from "@/lib/api/client";
import { auditAssetId, formatDate, formatTimestamp, humanizeAuditAction } from "@/lib/ui/format";

export function AuditPanel({
  logs,
  existingAssetIds,
  onJumpToAsset,
}: {
  logs: AuditLogDTO[];
  existingAssetIds: Set<string>;
  onJumpToAsset: (assetId: string) => void;
}) {
  if (logs.length === 0) {
    return <p className="p-4 text-xs text-ink-muted">No audit entries yet.</p>;
  }

  const grouped = logs.reduce<Record<string, AuditLogDTO[]>>((acc, log) => {
    const day = formatDate(log.timestamp);
    (acc[day] ??= []).push(log);
    return acc;
  }, {});

  return (
    <div className="p-4 space-y-5">
      {Object.entries(grouped).map(([day, items]) => (
        <section key={day} className="space-y-2">
          <h3 className="font-mono text-xs font-medium text-ink-muted">{day}</h3>
          <ol className="space-y-2.5">
            {items.map((log) => {
              const targetId = auditAssetId(log);
              const linked = targetId !== null && existingAssetIds.has(targetId);
              return (
                <li
                  key={log.id}
                  className="rounded-[8px] border border-line bg-page p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-ink-muted">
                    <span>{formatTimestamp(log.timestamp)}</span>
                    <span>{log.role}</span>
                  </div>
                  <p className="text-ink font-medium">{humanizeAuditAction(log.action)}</p>
                  {targetId &&
                    (linked ? (
                      <button
                        type="button"
                        onClick={() => onJumpToAsset(targetId)}
                        className="text-accent underline"
                      >
                        View asset
                      </button>
                    ) : (
                      <span className="text-ink-muted">Replaced asset</span>
                    ))}
                  {log.details && (
                    <details className="pt-1">
                      <summary className="cursor-pointer text-ink-muted">Payload</summary>
                      <pre className="mt-1 overflow-x-auto rounded bg-surface p-2 font-mono text-[11px] text-ink-secondary">
                        {JSON.stringify(log.details, null, 2)}
                      </pre>
                    </details>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
