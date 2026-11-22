// Which module a route belongs to (DEC-005, G2). The module colours identify function; the shell,
// neutrals and primary buttons stay the same (Document 2 section 4.2).
//
// Applied best suggestion, awaiting owner review: Community = forums and blogs; Learning = quizzes,
// certificates, resources, recordings, Packet Lab and the other tools; admin and settings stay on the
// neutral brand. Recruitment and Payments are defined in CSS now and used when those modules are built.

export type ModuleId = "community" | "learning" | "recruitment" | "payments";

export const MODULE_IDS: readonly ModuleId[] = ["community", "learning", "recruitment", "payments"];

export const MODULE_LABELS: Record<ModuleId, string> = {
  community: "Community",
  learning: "Learning",
  recruitment: "Recruitment",
  payments: "Payments",
};

const PREFIXES: ReadonlyArray<readonly [string, ModuleId]> = [
  ["/forums", "community"],
  ["/blogs", "community"],
  ["/quizzes", "learning"],
  ["/certificates", "learning"],
  ["/resources", "learning"],
  ["/recordings", "learning"],
  ["/tools", "learning"],
  ["/network-tools", "learning"],
];

/** The module of a path, or undefined for neutral areas (dashboard, profile, settings, admin). */
export function moduleForPath(pathname: string): ModuleId | undefined {
  const path = pathname.split("?")[0] ?? "";
  if (path.startsWith("/admin")) return undefined;
  for (const [prefix, id] of PREFIXES) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return id;
  }
  return undefined;
}
