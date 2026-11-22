import { cn } from "@/shared/utils/cn";

// OPEN-02 (approved by the owner 22 Nov 2026) and Document 2 section 3: "until then write the name in Inter semibold.
// The mark is a lime dot with a forest ring." Both are drawn in code from tokens, so they follow light and dark with
// nothing to load or flash. The image logo tile is retired; a commissioned logotype, when it exists, replaces
// this file only and stays separate from the UI font. The favicon is unchanged.
//
// The whole lockup is one image to assistive technology, named "PacketPulse" (the visible text is hidden from it so
// the name is not read twice). `priority` is kept so existing call sites compile; there is nothing to preload.
export function BrandLogo({ className }: { className?: string; priority?: boolean }) {
  return (
    <span role="img" aria-label="PacketPulse" className={cn("inline-flex items-center gap-2 whitespace-nowrap", className)}>
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" data-brand-mark>
        <circle cx="12" cy="12" r="9.5" fill="none" strokeWidth="3" className="stroke-primary-text" />
        <circle cx="12" cy="12" r="5" className="fill-accent" />
      </svg>
      <span aria-hidden="true" className="font-sans text-lg font-semibold tracking-tight text-text">
        PacketPulse
      </span>
    </span>
  );
}
