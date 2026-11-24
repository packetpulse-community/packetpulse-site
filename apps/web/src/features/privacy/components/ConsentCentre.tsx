"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { MyConsentItem, MyConsentView } from "@packetpulse/types";
import { privacyApi, privacyKeys } from "../api/privacy.api";
import { statusText, historyText, formatConsentTime } from "../lib/consent-logic";
import { ApiError } from "@/shared/api/http-client";
import { useLocale, useT } from "@/shared/i18n";
import { Button } from "@/shared/ui/primitives/Button";
import { FormSection } from "@/shared/ui/cards";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { Skeleton, SkeletonScreen } from "@/shared/ui/primitives/Skeleton";
import { StatusChip, type StatusTone } from "@/shared/ui/primitives/StatusChip";

function apiMessage(err: unknown, fallback: string) {
  return err instanceof ApiError ? ((err.body as { message?: string } | null)?.message ?? fallback) : fallback;
}

const chip = (i: MyConsentItem, t: ReturnType<typeof useT>): { tone: StatusTone; text: string } => {
  if (i.needsAction) return { tone: "warning", text: t("privacy.chip.review") };
  if (i.status === "granted") return { tone: "success", text: i.outdated ? t("privacy.chip.acceptedNewer") : t("privacy.chip.accepted") };
  if (i.status === "withdrawn") return { tone: "neutral", text: t("privacy.chip.withdrawn") };
  return { tone: "neutral", text: t("privacy.chip.notGiven") };
};

// SCR-038 (consent part): the consent centre and its history (API-008). Every grant and withdrawal
// is its own dated record; nothing here edits an earlier one.
export function ConsentCentre() {
  const t = useT();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: privacyKeys.consents, queryFn: privacyApi.myConsents });

  if (isPending) {
    return (
      <SkeletonScreen label={t("privacy.consents.loading")} className="flex flex-col gap-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </SkeletonScreen>
    );
  }
  if (isError) {
    return (
      <ErrorState
        title={t("privacy.consents.error.title")}
        description={t("privacy.consents.error.body")}
        retry={{ label: t("common.tryAgain"), onClick: () => void refetch() }}
      />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <ConsentList view={data} />
      <ConsentHistory view={data} />
    </div>
  );
}

export function ConsentList({ view, title, description, id = "consent" }: { view: MyConsentView; title?: string; description?: string; id?: string }) {
  const t = useT();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<string | null>(null);

  const change = useMutation({
    mutationFn: (v: { item: MyConsentItem; action: "granted" | "withdrawn" }) =>
      privacyApi.updateConsents({
        source: v.item.needsAction || v.item.outdated ? "recapture" : "consent_centre",
        changes: [{ purpose: v.item.purpose, action: v.action, policyVersion: v.item.policy.version }],
      }),
    onMutate: (v) => {
      setPending(v.item.purpose);
      setErrors((e) => ({ ...e, [v.item.purpose]: "" }));
    },
    onSuccess: (updated, v) => {
      queryClient.setQueryData(privacyKeys.consents, updated);
      toast.success(v.action === "granted" ? t("privacy.consents.recordedAccept", { label: v.item.label }) : t("privacy.consents.recordedWithdraw", { label: v.item.label }));
    },
    onError: (err, v) => {
      setErrors((e) => ({ ...e, [v.item.purpose]: apiMessage(err, t("privacy.consents.saveFailed")) }));
      // A 409 means a newer version was published while this page was open.
      if (err instanceof ApiError && err.status === 409) void queryClient.invalidateQueries({ queryKey: privacyKeys.consents });
    },
    onSettled: () => setPending(null),
  });

  return (
    <div id={id}>
      <FormSection title={title ?? t("privacy.consents.title")} why={description ?? t("privacy.consents.why")}>
        <ul className="flex flex-col divide-y divide-border">
          {view.items.map((item) => {
            const c = chip(item, t);
            const busy = pending === item.purpose;
            const errId = `consent-err-${item.purpose}`;
            return (
              <li key={item.purpose} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-medium [overflow-wrap:anywhere]">{item.label}</h3>
                  <StatusChip tone={c.tone}>{c.text}</StatusChip>
                </div>
                <p className="text-sm text-text-secondary">{item.description}</p>
                <p className="text-sm">
                  <span className="font-medium">{t("privacy.consents.version", { version: item.policy.version })}</span> {item.policy.summary}{" "}
                  {item.policy.documentPath && (
                    <Link href={item.policy.documentPath} className="underline">
                      {t("privacy.consents.readFull")}<span className="sr-only"> ({item.label})</span>
                    </Link>
                  )}
                </p>
                <p className="text-xs text-text-secondary">{statusText(item, t)}</p>
                <div className="flex flex-wrap items-center gap-3">
                  {(item.needsAction || item.outdated || (item.status !== "granted" && item.withdrawable)) && (
                    <Button
                      size="sm"
                      variant={item.needsAction ? "default" : "secondary"}
                      loading={busy && change.variables?.action === "granted"}
                      onClick={() => change.mutate({ item, action: "granted" })}
                      aria-describedby={errors[item.purpose] ? errId : undefined}
                    >
                      {item.status === "granted" || item.needsAction ? t("privacy.consents.acceptVersion", { version: item.policy.version }) : t("privacy.consents.give")}
                      <span className="sr-only"> {t("privacy.consents.for", { label: item.label })}</span>
                    </Button>
                  )}
                  {item.withdrawable && item.status === "granted" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busy && change.variables?.action === "withdrawn"}
                      onClick={() => change.mutate({ item, action: "withdrawn" })}
                      aria-describedby={errors[item.purpose] ? errId : undefined}
                    >
                      {t("privacy.consents.withdraw")}<span className="sr-only"> {t("privacy.consents.withdrawFor", { label: item.label })}</span>
                    </Button>
                  )}
                  {!item.withdrawable && (
                    <span className="text-xs text-text-secondary">
                      {t("privacy.consents.needed")} <Link href="/settings/data-rights" className="underline">{t("privacy.consents.deleteLink")}</Link>.
                    </span>
                  )}
                </div>
                {errors[item.purpose] && (
                  <p id={errId} role="alert" className="text-sm text-danger">
                    {errors[item.purpose]}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </FormSection>
    </div>
  );
}

// Consent history: a table above 768 px, stacked cards below it (Document 3 section 3); the date comes first.
function ConsentHistory({ view }: { view: MyConsentView }) {
  const t = useT();
  const locale = useLocale();
  return (
    <div id="consent-history">
      <FormSection title={t("privacy.history.title")} why={t("privacy.history.why")}>
        {view.history.length === 0 ? (
          <EmptyState
            title={t("privacy.history.empty.title")}
            description={t("privacy.history.empty.body")}
            action={{ label: t("privacy.history.empty.action"), href: "#consent" }}
            as="h3"
          />
        ) : (
          <>
            <ul aria-label={t("privacy.history.caption")} className="flex flex-col gap-3 md:hidden">
              {view.history.map((h) => (
                <li key={h.id} className="rounded-grove-control border border-border p-3 text-sm">
                  <time dateTime={h.createdAt} className="block font-medium">
                    {formatConsentTime(h.createdAt, locale)}
                  </time>
                  <span className="block [overflow-wrap:anywhere]">{h.label}</span>
                  <span className="block text-text-secondary">{historyText(h, t)}</span>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{t("privacy.history.caption")}</caption>
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="py-2 pe-4 font-medium">{t("privacy.history.when")}</th>
                    <th scope="col" className="py-2 pe-4 font-medium">{t("privacy.history.what")}</th>
                    <th scope="col" className="py-2 font-medium">{t("privacy.history.happened")}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.history.map((h) => (
                    <tr key={h.id} className="border-b border-border/60 align-top">
                      <td className="whitespace-nowrap py-2 pe-4">
                        <time dateTime={h.createdAt}>{formatConsentTime(h.createdAt, locale)}</time>
                      </td>
                      <th scope="row" className="py-2 pe-4 font-normal">{h.label}</th>
                      <td className="py-2">{historyText(h, t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </FormSection>
    </div>
  );
}
