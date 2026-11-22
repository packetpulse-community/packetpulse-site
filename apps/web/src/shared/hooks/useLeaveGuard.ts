"use client";

import { useEffect, useRef } from "react";
import { DEFAULT_LEAVE_MESSAGE, isLeavingClick } from "./leave-guard-logic";

// Unsaved work warning (DES-012, Document 2 section 10: "warn before losing changes"). While `when` is
// true:
//  - closing or reloading the tab shows the browser's own leave prompt (beforeunload), and
//  - clicking a link that leaves the page asks first, so in-app navigation is covered too (the Next.js app
//    router has no route-change event to cancel).
// The browser Back button is not intercepted: browsers do not allow a reliable prompt for it, so forms that
// matter should also offer "Save and continue later". Call `skipNextGuard()` right before you navigate
// yourself after a successful save.
export function useLeaveGuard(when: boolean, message: string = DEFAULT_LEAVE_MESSAGE): { skipNextGuard: () => void } {
  const skip = useRef(false);

  useEffect(() => {
    if (!when) return;

    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (skip.current) return;
      e.preventDefault();
      e.returnValue = ""; // required by some browsers; the text itself is not shown
    }

    function onClick(e: MouseEvent) {
      if (skip.current) return;
      const anchor = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!isLeavingClick(e, anchor, window.location.href)) return;
      if (!window.confirm(message)) {
        e.preventDefault();
        e.stopPropagation();
      }
    }

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [when, message]);

  return {
    skipNextGuard: () => {
      skip.current = true;
    },
  };
}
