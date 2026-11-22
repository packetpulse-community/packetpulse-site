// Dates and times (Doc 2 s11.3): "17 Oct 2026, 3:30 pm IST". A fixed zone keeps the server render and the
// browser render identical, so the page never flashes a different time after hydration.
const FORMAT = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kolkata",
});

export function formatIst(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${FORMAT.format(d).replace(/\bam\b/i, "am").replace(/\bpm\b/i, "pm")} IST`;
}
