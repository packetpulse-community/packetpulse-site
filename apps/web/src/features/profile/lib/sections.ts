// The profile page (SCR-012) is one page with sections, shown one at a time so each has one primary action
// (DES-008) and a long page never becomes a scroll of eight forms. The section lives in the URL (?section=), so
// it can be linked, kept on Back and read by a screen reader as a page change.
export const PROFILE_SECTIONS = ["overview", "about", "skills", "privacy", "security"] as const;
export type ProfileSection = (typeof PROFILE_SECTIONS)[number];

export function parseProfileSection(raw: string | undefined): ProfileSection {
  return PROFILE_SECTIONS.find((s) => s === raw) ?? "overview";
}

export const profileSectionHref = (section: ProfileSection) => (section === "overview" ? "/profile" : `/profile?section=${section}`);
