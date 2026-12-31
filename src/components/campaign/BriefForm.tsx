"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError, type CampaignDTO } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";

const SAMPLE = {
  eventType: "Webinar",
  program: "Online MBA",
  title: "Online MBA Spring Info Webinar",
  eventDate: new Date(Date.now() + 21 * 86400_000).toISOString().slice(0, 16),
  audience: "Working professionals with 3+ years experience considering graduate business study",
  regGoal: "120",
  paidBudget: "4000",
};

export function BriefForm({
  initial,
  campaignId,
  readOnly = false,
  onCreated,
  onSaved,
  onConflict,
  onForbidden,
}: {
  initial?: CampaignDTO;
  campaignId?: string;
  readOnly?: boolean;
  onCreated?: (campaign: CampaignDTO) => void;
  onSaved?: () => Promise<void> | void;
  onConflict?: () => void;
  onForbidden?: () => void;
}) {
  const [form, setForm] = useState({
    eventType: initial?.eventType ?? "",
    program: initial?.program ?? "",
    title: initial?.title ?? "",
    eventDate: initial ? new Date(initial.eventDate).toISOString().slice(0, 16) : "",
    audience: initial?.audience ?? "",
    regGoal: initial ? String(initial.regGoal) : "",
    paidBudget: initial ? String(initial.paidBudget) : "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setFieldErrors((e) => ({ ...e, [k]: "" }));
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.eventType.trim()) errs.eventType = "Enter an event type.";
    if (!form.program.trim()) errs.program = "Enter a program name.";
    if (!form.title.trim()) errs.title = "Enter a campaign title.";
    const parsedDate = form.eventDate ? new Date(form.eventDate) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
      errs.eventDate = "Choose a valid event date.";
    }
    if (!form.audience.trim()) errs.audience = "Describe the target audience.";
    const regGoal = Number.parseInt(form.regGoal, 10);
    if (!Number.isInteger(regGoal) || regGoal <= 0) {
      errs.regGoal = "Registration goal must be a whole number above 0.";
    }
    const paidBudget = Number(form.paidBudget);
    if (!Number.isFinite(paidBudget) || paidBudget < 0) {
      errs.paidBudget = "Paid budget must be 0 or higher.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    setError(null);
    const payload = {
      eventType: form.eventType.trim(),
      program: form.program.trim(),
      title: form.title.trim(),
      eventDate: parsedDate!.toISOString(),
      audience: form.audience.trim(),
      regGoal,
      paidBudget,
    };
    try {
      if (campaignId) {
        await api.updateCampaign(campaignId, payload);
        await onSaved?.();
      } else {
        const { campaign } = await api.createCampaign(payload);
        onCreated?.(campaign);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        onForbidden?.();
      } else if (err instanceof ApiError && err.status === 409) {
        onConflict?.();
      } else if (err instanceof ApiError && err.errors?.length) {
        setError(err.errors.join(" "));
      } else {
        setError(
          err instanceof Error
            ? err.message
            : campaignId
              ? "Could not save brief."
              : "Could not create campaign."
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-[640px] rounded-[12px] border border-line bg-surface p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-ink">Brief</h2>
        {!readOnly && !campaignId && (
          <Button onClick={() => setForm(SAMPLE)}>Load sample brief</Button>
        )}
      </div>

      <Field id="eventType" label="Event type" error={fieldErrors.eventType}>
        <input
          id="eventType"
          className={inputClass}
          disabled={readOnly}
          value={form.eventType}
          onChange={(e) => set("eventType", e.target.value)}
        />
      </Field>

      <Field id="program" label="Program" error={fieldErrors.program}>
        <input
          id="program"
          className={inputClass}
          disabled={readOnly}
          value={form.program}
          onChange={(e) => set("program", e.target.value)}
        />
      </Field>

      <Field id="title" label="Campaign title" error={fieldErrors.title}>
        <input
          id="title"
          className={inputClass}
          disabled={readOnly}
          value={form.title}
          onChange={(e) => set("title", e.target.value)}
        />
      </Field>

      <Field id="eventDate" label="Event date and time" error={fieldErrors.eventDate}>
        <input
          id="eventDate"
          type="datetime-local"
          className={inputClass}
          disabled={readOnly}
          value={form.eventDate}
          onChange={(e) => set("eventDate", e.target.value)}
        />
      </Field>

      <Field id="audience" label="Target audience" error={fieldErrors.audience}>
        <textarea
          id="audience"
          rows={2}
          className={inputClass}
          disabled={readOnly}
          value={form.audience}
          onChange={(e) => set("audience", e.target.value)}
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field id="regGoal" label="Registration goal" error={fieldErrors.regGoal}>
          <input
            id="regGoal"
            type="number"
            min={1}
            step={1}
            className={`${inputClass} tabular-nums`}
            disabled={readOnly}
            value={form.regGoal}
            onChange={(e) => set("regGoal", e.target.value)}
          />
        </Field>

        <Field id="paidBudget" label="Paid budget (USD)" error={fieldErrors.paidBudget}>
          <input
            id="paidBudget"
            type="number"
            min={0}
            step={50}
            className={`${inputClass} tabular-nums`}
            disabled={readOnly}
            value={form.paidBudget}
            onChange={(e) => set("paidBudget", e.target.value)}
          />
        </Field>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {!readOnly && (
        <div className="pt-2 flex justify-end">
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting
              ? campaignId
                ? "Saving…"
                : "Creating campaign…"
              : campaignId
                ? "Save changes"
                : "Create campaign"}
          </Button>
        </div>
      )}
    </form>
  );
}
