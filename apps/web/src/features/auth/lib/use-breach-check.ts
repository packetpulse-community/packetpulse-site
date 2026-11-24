"use client";

import { useCallback, useRef } from "react";
import { passwordLengthState } from "@/shared/components/password-logic";
import { authApi } from "../api/auth.api";

/**
 * Asks our own server whether a new password is in a known breach, for the message shown once the field is left
 * (OPEN-13). The browser never talks to the breach service: the server does, sending only 5 hash characters.
 * It fails soft: a slow, throttled or failed answer means no early message, and the server checks again when
 * the password is set. Passwords that are too short or too long are not sent (the length message covers them),
 * and the last answer is remembered in memory so leaving and re-entering the field asks only once.
 */
export function useBreachCheck() {
  const last = useRef<{ value: string; breached: boolean } | null>(null);
  return useCallback(async (password: string): Promise<boolean> => {
    if (passwordLengthState(password) !== "ok") return false;
    if (last.current?.value === password) return last.current.breached;
    try {
      const { breached } = await authApi.passwordCheck({ password });
      last.current = { value: password, breached };
      return breached;
    } catch {
      return false;
    }
  }, []);
}
