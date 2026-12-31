"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError, type CampaignDTO, type ChatProposal } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";

interface ChatItem {
  id: string;
  sender: "user" | "assistant";
  text: string;
  note?: string;
  proposal?: ChatProposal;
  state?: "pending" | "done" | "dismissed";
  error?: string;
}

export function ChatPanel({
  campaign,
  onExecuted,
  onForbidden,
  onConflict,
}: {
  campaign?: CampaignDTO;
  onExecuted: (res?: Record<string, unknown>) => Promise<void> | void;
  onForbidden?: () => void;
  onConflict?: () => void;
}) {
  const [items, setItems] = useState<ChatItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [executingId, setExecutingId] = useState<string | null>(null);

  async function onSend(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setItems((cur) => [...cur, { id: crypto.randomUUID(), sender: "user", text }]);
    setSending(true);
    try {
      const assets = (campaign?.assets ?? []).map((a) => ({
        id: a.id,
        type: a.type,
        channel: a.channelOption?.channel,
        content: a.content,
      }));
      const history = items
        .slice(-6)
        .map((m) => ({ role: m.sender, content: m.text }));

      const res = await api.sendChat({
        message: text,
        campaignId: campaign?.id,
        context: assets.length ? { assets } : undefined,
        history: history.length ? history : undefined,
      });
      setItems((cur) => [
        ...cur,
        {
          id: crypto.randomUUID(),
          sender: "assistant",
          text: res.reply,
          note: res.fallbackNote,
          proposal: res.proposal,
          state: res.proposal ? "pending" : undefined,
        },
      ]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) onForbidden?.();
      setItems((cur) => [
        ...cur,
        {
          id: crypto.randomUUID(),
          sender: "assistant",
          text: err instanceof Error ? err.message : "Could not process message.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function confirm(item: ChatItem) {
    if (!item.proposal) return;
    setExecutingId(item.id);
    try {
      const res = await api.executeProposal(item.proposal);
      setItems((cur) =>
        cur.map((x) => (x.id === item.id ? { ...x, state: "done", error: undefined } : x))
      );
      await onExecuted(res);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) onForbidden?.();
      else if (err instanceof ApiError && err.status === 409) onConflict?.();
      setItems((cur) =>
        cur.map((x) =>
          x.id === item.id
            ? { ...x, error: err instanceof Error ? err.message : "Action failed." }
            : x
        )
      );
    } finally {
      setExecutingId(null);
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {items.length === 0 && (
          <p className="text-xs text-ink-muted">
            Ask to draft a brief, approve a plan, edit copy, or launch. Chat proposes only and never mutates without confirmation.
          </p>
        )}
        {items.map((item) => (
          <div
            key={item.id}
            className={`rounded-[8px] p-3 text-xs space-y-2 ${
              item.sender === "user"
                ? "bg-selected text-ink ml-6"
                : "border border-line bg-page text-ink mr-4"
            }`}
          >
            <p className="whitespace-pre-wrap">{item.text}</p>
            {item.note && <p className="text-ink-muted">{item.note}</p>}

            {item.proposal && (
              <div className="rounded-[8px] border border-dashed border-control bg-surface p-2.5 space-y-2">
                <div className="font-medium text-ink">{item.proposal.label}</div>
                <p className="text-ink-secondary">{item.proposal.summary}</p>
                {item.proposal.diff?.map((d) => (
                  <div key={d.field} className="font-mono text-[11px] space-y-0.5">
                    <div className="text-danger">- {d.before}</div>
                    <div className="text-success">+ {d.after}</div>
                  </div>
                ))}
                {item.error && <p className="text-danger">{item.error}</p>}
                {item.state === "pending" && (
                  <div className="flex gap-2 pt-1">
                    <Button
                      variant="primary"
                      disabled={executingId === item.id}
                      onClick={() => confirm(item)}
                    >
                      {executingId === item.id ? "Applying…" : "Confirm"}
                    </Button>
                    <Button
                      onClick={() =>
                        setItems((cur) =>
                          cur.map((x) => (x.id === item.id ? { ...x, state: "dismissed" } : x))
                        )
                      }
                    >
                      Dismiss
                    </Button>
                  </div>
                )}
                {item.state === "done" && <p className="text-success">Applied.</p>}
                {item.state === "dismissed" && <p className="text-ink-muted">Dismissed.</p>}
              </div>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={onSend} className="border-t border-line p-3 flex gap-2">
        <input
          aria-label="Chat message"
          placeholder="Plan a webinar for Online MBA on Jan 14 with $4,000"
          className={inputClass}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <Button type="submit" variant="primary" disabled={sending}>
          Send
        </Button>
      </form>
    </div>
  );
}
