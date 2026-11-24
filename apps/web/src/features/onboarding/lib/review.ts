/** Phone numbers are masked by default in summaries (Document 2 section 11.3): only the last 4 digits show. */
export function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length <= 4) return "••••";
  return `•••••• ${digits.slice(-4)}`;
}
