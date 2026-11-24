import { UNDER_AGE_MESSAGE, WHATSAPP_FORMAT_HINT } from "@packetpulse/types";
import { ApiError } from "@/shared/api/http-client";
import type { Translator } from "@/shared/i18n";

// The API answers in English. The messages the auth screens meet most are known, so they are shown in the member's
// language and written as Document 2 section 11.1 asks (what happened, why, how to fix, no blame). Any other message
// is shown as the server wrote it. The error code, status and fields are kept so the form still places field errors.
const KNOWN: Record<string, Parameters<Translator>[0]> = {
  "Invalid credentials": "auth.server.invalidCredentials",
  "An account with this email already exists": "auth.server.emailTaken",
  "Invalid or expired reset session": "auth.server.resetSession",
  "Current password is incorrect": "auth.server.currentPassword",
};

export function serverMessage(err: unknown, t: Translator): unknown {
  if (!(err instanceof ApiError)) return err;
  const body = err.body as { message?: string } | null;
  const key = body?.message ? KNOWN[body.message] : undefined;
  if (!key) return err;
  return new ApiError(err.status, { ...body, message: t(key) });
}

// Messages from the shared Zod schemas (packages/types) that the Join form can show. Known ones are translated;
// anything else is shown as written.
const SCHEMA_MESSAGES: Record<string, Parameters<Translator>[0]> = {
  [WHATSAPP_FORMAT_HINT]: "auth.register.error.whatsapp",
  [UNDER_AGE_MESSAGE]: "auth.register.error.under18",
  "Enter a real date": "auth.register.error.dateReal",
  "Enter a real date of birth": "auth.register.error.dateReal",
};

export function localiseSchemaMessage(message: string | undefined, t: Translator): string | undefined {
  if (!message) return message;
  const key = SCHEMA_MESSAGES[message];
  return key ? t(key) : message;
}
