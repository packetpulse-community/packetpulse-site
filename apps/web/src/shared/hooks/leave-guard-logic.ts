// DOM-light helpers for useLeaveGuard (unit tested with fakes).

export const DEFAULT_LEAVE_MESSAGE = "You have changes that are not saved. If you leave now, they will be lost.";

export interface ClickLike {
  defaultPrevented: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export interface AnchorLike {
  href: string;
  target?: string;
  hasAttribute(name: string): boolean;
}

/**
 * Is this click a navigation away from the current page that the guard should ask about? A new-tab
 * click (modifier key, target=_blank), a download, an in-page "#hash" link and a link to the same page
 * are not.
 */
export function isLeavingClick(event: ClickLike, anchor: AnchorLike | null, currentUrl: string): boolean {
  if (!anchor || event.defaultPrevented || event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;
  let to: URL;
  let from: URL;
  try {
    to = new URL(anchor.href);
    from = new URL(currentUrl);
  } catch {
    return false;
  }
  if (to.protocol !== "http:" && to.protocol !== "https:") return false;
  if (to.origin === from.origin && to.pathname === from.pathname && to.search === from.search) return false; // same page or a #hash
  return true;
}
