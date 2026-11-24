"use client";

import type { UseFormRegisterReturn } from "react-hook-form";
import { useT } from "@/shared/i18n";
import { useBreachCheck } from "./use-breach-check";

/**
 * Adds the "known breach" message to a react-hook-form registration of a NEW password field. Validation
 * still happens when the field is left (mode "onTouched"); after that the server is asked, once, whether the
 * password is in a known breach, and the message appears under the field. Editing the field clears it.
 * Spread the result on PasswordField in place of register(name).
 */
export function useNewPasswordRegistration(
  registration: UseFormRegisterReturn,
  form: { setError: (name: never, error: { type: string; message: string }) => void; clearErrors: (name: never) => void; errorType: () => string | undefined },
) {
  const t = useT();
  const checkBreach = useBreachCheck();
  const name = registration.name as never;
  return {
    ...registration,
    onChange: (e: Parameters<UseFormRegisterReturn["onChange"]>[0]) => {
      if (form.errorType() === "breach") form.clearErrors(name);
      return registration.onChange(e);
    },
    onBlur: async (e: Parameters<UseFormRegisterReturn["onBlur"]>[0]) => {
      const result = await registration.onBlur(e);
      const value = (e.target as HTMLInputElement).value;
      if (await checkBreach(value)) form.setError(name, { type: "breach", message: t("password.error.breached") });
      return result;
    },
  };
}
