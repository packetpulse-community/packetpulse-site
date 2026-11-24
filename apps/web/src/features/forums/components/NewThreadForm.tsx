"use client";

import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FORUM_DETAIL_MIN,
  FORUM_THREAD_MODES,
  FORUM_TITLE_MIN,
  type ForumThreadMode,
} from "@packetpulse/types";
import { cn } from "@/shared/utils/cn";
import { FormSection } from "@/shared/ui/cards";
import { apiFieldErrors } from "@/shared/api/http-client";
import { useT } from "@/shared/i18n";
import { useLeaveGuard } from "@/shared/hooks/useLeaveGuard";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { useFeatureFlag } from "@/features/feature-flags/hooks/useFeatureFlags";
import { FeatureOffState } from "@/features/feature-flags/components/FeatureOffState";
import { forumErrorMessage, forumsClientApi } from "../api/forums.api";
import type { ForumCategory } from "../api/forums.api";

/** Question titles are 8 to 120 characters (Document 2 section 11.3). */
export const FORUM_TITLE_MAX_CHARS = 120;

export const GUIDELINES_STATUS_KEY = ["forums", "guidelines-status"] as const;

export function NewThreadForm({ categories }: { categories: ForumCategory[] }) {
  const id = useId();
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const { enabled: postingOn } = useFeatureFlag("forums.posting");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [mode, setMode] = useState<ForumThreadMode>("learning");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const guidelines = useQuery({ queryKey: GUIDELINES_STATUS_KEY, queryFn: forumsClientApi.guidelinesStatus, staleTime: 60_000 });
  // While the status is unknown the box is shown (fail safe): the server enforces acceptance anyway.
  const mustAccept = guidelines.data ? guidelines.data.mustAccept : true;

  // DES-012: a changed form warns before the member leaves it. A successful post skips the warning.
  const dirty = title.trim() !== "" || content.trim() !== "";
  const { skipNextGuard } = useLeaveGuard(dirty, t("forums.new.leaveWarning"));

  const mutation = useMutation({
    mutationFn: async () => {
      if (mustAccept) {
        await forumsClientApi.acceptGuidelines();
        qc.invalidateQueries({ queryKey: GUIDELINES_STATUS_KEY });
      }
      return forumsClientApi.createThread({ categoryId, title: title.trim(), content: content.trim(), mode, sensitiveDataConfirmed: true });
    },
    onSuccess: (thread) => {
      skipNextGuard();
      router.push(`/forums/${thread.id}`);
      router.refresh();
    },
    onError: (err) => {
      const fields = apiFieldErrors(err);
      setErrors(fields);
      setFormError(Object.keys(fields).length ? t("forums.new.checkFields") : forumErrorMessage(err, t("forums.new.saveFailed")));
    },
  });

  if (!postingOn) {
    return <FeatureOffState feature={t("forums.feature.posting")} stillWorks={t("forums.feature.postingStill")} backHref="/forums" backLabel={t("forums.backToList")} />;
  }

  function validate() {
    const next: Record<string, string> = {};
    if (title.trim().length < FORUM_TITLE_MIN) next.title = t("forums.new.err.title", { min: FORUM_TITLE_MIN, now: title.trim().length });
    if (content.trim().length < FORUM_DETAIL_MIN) next.content = t("forums.new.err.content", { min: FORUM_DETAIL_MIN, now: content.trim().length });
    if (!confirmed) next.sensitiveDataConfirmed = t("forums.new.err.sensitive");
    if (mustAccept && !agreed) next.guidelines = t("forums.new.err.guidelines");
    return next;
  }

  const err = (k: string) => errors[k];
  const field = (k: string) => ({ "aria-invalid": err(k) ? true : undefined, "aria-describedby": err(k) ? `${id}-${k}-error` : undefined });
  const fieldError = (k: string) =>
    err(k) ? (
      <p id={`${id}-${k}-error`} role="alert" className="text-sm text-danger">
        ⚠ {err(k)}
      </p>
    ) : null;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setFormError(null);
        const next = validate();
        setErrors(next);
        if (Object.keys(next).length === 0) mutation.mutate();
      }}
    >
      <FormSection
        title={t("forums.new.section")}
        why={t("forums.new.why")}
        errors={Object.entries(errors).map(([k, message]) => ({ fieldId: k === "sensitiveDataConfirmed" ? `${id}-sensitive` : k === "guidelines" ? `${id}-guidelines` : `${id}-${k}`, message }))}
        actions={
          <>
            <Link href="/forums" className={buttonVariants({ variant: "outline" })}>
              {t("common.cancel")}
            </Link>
            <button type="submit" disabled={mutation.isPending} className={cn(buttonVariants({ variant: "gradient" }))}>
              {mutation.isPending ? t("forums.new.posting") : t("forums.new.submit")}
            </button>
          </>
        }
      >

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-category`} className="text-sm font-medium">
          {t("forums.new.category")}
        </label>
        <select
          id={`${id}-category`}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="rounded-grove-control border border-input bg-background px-3 py-2"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{t("forums.new.kind")}</legend>
        {FORUM_THREAD_MODES.map((m) => (
          <label key={m} className="flex items-start gap-2 text-sm">
            <input type="radio" name={`${id}-mode`} value={m} checked={mode === m} onChange={() => setMode(m)} className="mt-1" />
            <span>
              <span className="font-medium">{t(`forums.mode.${m}`)}</span> — {t(`forums.mode.${m}.help`)}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-title`} className="text-sm font-medium">
          {t("forums.new.titleLabel")}
        </label>
        <input
          id={`${id}-title`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={FORUM_TITLE_MAX_CHARS}
          placeholder={t("forums.new.titlePlaceholder")}
          className="rounded-grove-control border border-input bg-background px-3 py-2"
          {...field("title")}
          aria-describedby={err("title") ? `${id}-title-error` : `${id}-title-hint`}
        />
        <p id={`${id}-title-hint`} className="text-small text-text-secondary">
          {t("forums.new.titleHint", { min: FORUM_TITLE_MIN, max: FORUM_TITLE_MAX_CHARS, now: title.trim().length })}
        </p>
        {fieldError("title")}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-content`} className="text-sm font-medium">
          {t("forums.new.detailsLabel")}
        </label>
        <textarea
          id={`${id}-content`}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={5}
          placeholder={t("forums.new.detailsPlaceholder")}
          className="rounded-grove-control border border-input bg-background px-3 py-2"
          {...field("content")}
        />
        {fieldError("content")}
      </div>

      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-2 text-sm">
          <input id={`${id}-sensitive`} type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" {...field("sensitiveDataConfirmed")} />
          <span>{t("forums.new.sensitive")}</span>
        </label>
        {fieldError("sensitiveDataConfirmed")}
      </div>

      {mustAccept && (
        <div className="flex flex-col gap-1">
          <label className="flex items-start gap-2 text-sm">
            <input id={`${id}-guidelines`} type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1" {...field("guidelines")} />
            <span>
              {t("forums.new.accept.before")}{" "}
              <Link href="/forums/guidelines" className="underline" target="_blank" rel="noopener">
                {t("forums.new.accept.link")}
              </Link>
              {t("forums.new.accept.after")}
            </span>
          </label>
          {fieldError("guidelines")}
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        {t("forums.new.read.before")}{" "}
        <Link href="/forums/guidelines" className="underline">
          {t("forums.new.accept.link")}
        </Link>
        .
      </p>

      {formError && (
        <p role="alert" className="text-sm text-danger">
          ⚠ {formError}
        </p>
      )}

      </FormSection>
    </form>
  );
}
