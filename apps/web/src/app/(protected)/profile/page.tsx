import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { UserRound } from "lucide-react";
import { getCurrentUser } from "@/shared/auth/session";
import { PageHeader } from "@/shared/components/PageHeader";
import { getT } from "@/shared/i18n/server";
import { FormSection } from "@/shared/ui/cards";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { cn } from "@/shared/utils/cn";
import { EditProfileForm } from "@/features/profile/components/EditProfileForm";
import { ChangePasswordForm } from "@/features/profile/components/ChangePasswordForm";
import { DangerZoneCard, LinkCard } from "@/features/profile/components/DangerZoneCard";
import { RequiredDetailsCard } from "@/features/profile/components/RequiredDetailsCard";
import { CompletenessCard, ReadinessCard } from "@/features/profile/components/ProfileSummaryCards";
import { PROFILE_SECTIONS, parseProfileSection, profileSectionHref } from "@/features/profile/lib/sections";
import { skillsServerApi } from "@/features/skills/api/skills.api";
import { forumsServerApi } from "@/features/forums/api/forums.api";
import { ReputationLine } from "@/features/forums/components/ReputationLine";
import { SkillPicker } from "@/features/skills/components/SkillPicker";
import { onboardingServerApi } from "@/features/onboarding/api/onboarding.api";

export async function generateMetadata() {
  return { title: (await getT())("profile.title") };
}

// SCR-012 Profile (Document 3): "Required details, resume review, career, compensation, consent, privacy, recruiter
// preview, data requests". Career and compensation are fields of Required details (Fresher or Experienced rules);
// resume review, consent, privacy and data requests are linked from the Privacy and data section. The recruiter
// preview is part of M6 and is not built here. One section is shown at a time, each with one primary action.
export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const t = await getT();
  const section = parseProfileSection((await searchParams).section);
  const cookieHeader = (await cookies()).toString();

  // Only what the open section needs is fetched. A refusal hides that part instead of failing the page.
  const needsSummary = section === "overview";
  const reputation = needsSummary ? await forumsServerApi.reputation(user.id, cookieHeader).catch(() => null) : null;
  const overview = needsSummary
    ? await Promise.all([onboardingServerApi.status(cookieHeader), onboardingServerApi.summary(cookieHeader)]).then(
        ([onboarding, summary]) => ({ onboarding, summary }),
        () => null,
      )
    : null;
  const skills = section === "skills" ? await Promise.all([skillsServerApi.taxonomy(), skillsServerApi.mine(cookieHeader)]).catch(() => null) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={UserRound} title={t("profile.title")} description={t("profile.description")} />

      <nav aria-label={t("profile.sections")}>
        <ul className="flex flex-wrap gap-2">
          {PROFILE_SECTIONS.map((s) => (
            <li key={s}>
              <Link
                href={profileSectionHref(s)}
                aria-current={s === section ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-10 items-center rounded-grove-pill border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus focus-visible:ring-offset-2 [@media(pointer:coarse)]:min-h-11",
                  s === section ? "border-primary bg-surface-subtle text-primary-text" : "border-control bg-surface text-text hover:bg-surface-subtle",
                )}
              >
                {s === section && <span aria-hidden="true">● </span>}
                {t(`profile.section.${s}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {section === "overview" &&
        (overview ? (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <CompletenessCard summary={overview.summary} />
              <ReadinessCard summary={overview.summary} />
            </div>
            <RequiredDetailsCard initial={overview.onboarding} />
            {reputation && (
              <section aria-labelledby="reputation-title" className="rounded-grove-card border border-border bg-surface p-4 sm:p-5">
                <h2 id="reputation-title" className="text-card-title">
                  {t("profile.reputation.title")}
                </h2>
                <p className="mt-1 text-small text-text-secondary">{t("profile.reputation.why")}</p>
                <p className="mt-2 font-mono text-metric tabular-nums" data-testid="profile-reputation">
                  {t("profile.reputation.points", { points: reputation.points, level: t(`forums.rep.level.${reputation.level}`) })}
                </p>
                <p className="text-small text-text-secondary">
                  <ReputationLine reputation={reputation} />
                </p>
              </section>
            )}
          </>
        ) : (
          <ErrorState title={t("profile.error.title")} description={t("profile.error.body")} retry={{ label: t("common.tryAgain"), href: "/profile" }} />
        ))}

      {section === "about" && <EditProfileForm user={user} />}

      {section === "skills" &&
        (skills ? (
          <FormSection title={t("profile.skills.title")} why={t("profile.skills.why")} visibility={t("profile.skills.visibility")}>
            <SkillPicker taxonomy={skills[0].skills} initial={skills[1]} />
          </FormSection>
        ) : (
          <ErrorState title={t("profile.skills.error.title")} description={t("profile.skills.error.body")} retry={{ label: t("common.tryAgain"), href: "/profile?section=skills" }} />
        ))}

      {section === "privacy" && (
        <div className="grid gap-6 md:grid-cols-2">
          <LinkCard href="/profile/resume" title={t("profile.resume.title")} description={t("profile.resume.description")} action={t("profile.resume.action")} />
          <LinkCard href="/settings/privacy" title={t("profile.privacy.title")} description={t("profile.privacy.description")} action={t("profile.privacy.action")} />
          <LinkCard href="/settings/notifications" title={t("profile.notifications.title")} description={t("profile.notifications.description")} action={t("profile.notifications.action")} />
          <DangerZoneCard title={t("profile.data.title")} description={t("profile.data.description")} action={t("profile.data.action")} />
        </div>
      )}

      {section === "security" && <ChangePasswordForm />}
    </div>
  );
}
