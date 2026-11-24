"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { FORUM_REASON_MIN } from "@packetpulse/types";
import { useAuth } from "@/shared/auth/AuthProvider";
import { useFormatters, useT } from "@/shared/i18n";
import { Button } from "@/shared/ui/primitives/Button";
import { forumErrorMessage, forumsClientApi } from "../api/forums.api";
import type { ForumGuidelinesStatus } from "../api/forums.api";
import { GUIDELINES_STATUS_KEY } from "./NewThreadForm";

// Acceptance (shown once, before the first post) and, for admins, the editor that publishes a
// new version. Both show their errors inline.
export function GuidelinesActions({ status }: { status: ForumGuidelinesStatus | null }) {
  const router = useRouter();
  const t = useT();
  const f = useFormatters();
  const qc = useQueryClient();
  const auth = useAuth();
  const canEdit = auth?.roles.includes("super_admin") || auth?.permissions.includes("admin:manage-settings");
  const [accepted, setAccepted] = useState(status ? !status.mustAccept : false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState("");
  const [reason, setReason] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      await forumsClientApi.acceptGuidelines();
      setAccepted(true);
      qc.invalidateQueries({ queryKey: GUIDELINES_STATUS_KEY });
    } catch (e) {
      setError(forumErrorMessage(e, t("common.somethingWrong")));
    } finally {
      setBusy(false);
    }
  }

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (body.trim().length < 50) return setEditError(t("forums.guidelines.edit.short"));
    if (reason.trim().length < FORUM_REASON_MIN) return setEditError(t("forums.reason.short", { min: FORUM_REASON_MIN }));
    setBusy(true);
    setEditError(null);
    try {
      await forumsClientApi.publishGuidelines({ body: body.trim(), reason: reason.trim() });
      setEditing(false);
      router.refresh();
    } catch (err) {
      setEditError(forumErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {status &&
        (accepted ? (
          <p role="status">✓ {status.acceptedAt ? t("forums.guidelines.acceptedOn", { date: f.date(status.acceptedAt) }) : t("forums.guidelines.accepted")}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <Button onClick={accept} disabled={busy} className="w-fit">
              {busy ? t("common.saving") : t("forums.guidelines.accept")}
            </Button>
            {error && (
              <p role="alert" className="text-sm text-danger">
                ⚠ {error}
              </p>
            )}
          </div>
        ))}

      {canEdit && !editing && (
        <Button variant="outline" onClick={() => setEditing(true)} className="w-fit">
          {t("forums.guidelines.edit.open")}
        </Button>
      )}
      {canEdit && editing && (
        <form onSubmit={publish} noValidate className="flex flex-col gap-2 rounded-grove-card border border-border bg-surface p-3">
          <label htmlFor="guidelines-body" className="text-sm font-medium">
            {t("forums.guidelines.edit.body")}
          </label>
          <textarea id="guidelines-body" rows={10} value={body} onChange={(e) => setBody(e.target.value)} className="rounded-grove-control border border-input bg-background px-3 py-2" />
          <label htmlFor="guidelines-reason" className="text-sm font-medium">
            {t("forums.guidelines.edit.reason")}
          </label>
          <input id="guidelines-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="rounded-grove-control border border-input bg-background px-3 py-2" />
          {editError && (
            <p role="alert" className="text-sm text-danger">
              ⚠ {editError}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? t("forums.guidelines.edit.publishing") : t("forums.guidelines.edit.publish")}
            </Button>
            <Button type="button" variant="outline" onClick={() => setEditing(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
