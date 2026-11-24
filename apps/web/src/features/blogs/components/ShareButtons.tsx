"use client";

import { toast } from "sonner";
import { useT } from "@/shared/i18n";
import { Button, buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";

export function ShareButtons({ title, url }: { title: string; url: string }) {
  const t = useT();
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`;
  const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("blogs.share.copied"));
    } catch {
      toast.error(t("blogs.share.copyFailed"));
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a href={twitterUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "glass", size: "sm" }))}>
        {t("blogs.share.x")}
      </a>
      <a href={linkedinUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "glass", size: "sm" }))}>
        {t("blogs.share.linkedin")}
      </a>
      <Button variant="glass" size="sm" onClick={copyLink}>
        {t("blogs.share.copy")}
      </Button>
    </div>
  );
}
