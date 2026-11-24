"use client";

import { useState } from "react";
import { useT } from "@/shared/i18n";
import { Dialog } from "@/shared/ui/primitives/Dialog";
import { Button } from "@/shared/ui/primitives/Button";

const PREVIEWABLE_TYPES = new Set(["pdf", "video", "diagram"]);

export function ResourcePreviewModal({
  title,
  resourceType,
  fileUrl,
}: {
  title: string;
  resourceType: string;
  fileUrl: string | null;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);

  if (!fileUrl || !PREVIEWABLE_TYPES.has(resourceType)) return null;

  return (
    <>
      <Button variant="glass" onClick={() => setOpen(true)}>
        {t("resources.preview")}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        {resourceType === "pdf" && <iframe src={fileUrl} className="h-[70vh] w-full rounded-grove-control" title={title} />}
        {resourceType === "video" && <video src={fileUrl} controls className="w-full rounded-grove-control"><track kind="captions" /></video>}
        {resourceType === "diagram" && <img src={fileUrl} alt={t("resources.previewAlt", { title })} className="w-full rounded-grove-control" />}
      </Dialog>
    </>
  );
}
