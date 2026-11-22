import { cookies } from "next/headers";
import { skillsServerApi } from "@/features/skills/api/skills.api";
import { TaxonomyAdmin } from "@/features/skills/components/TaxonomyAdmin";
import { Tag } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default async function AdminTaxonomyPage() {
  const cookieHeader = (await cookies()).toString();
  const [taxonomy, suggestions] = await Promise.all([
    skillsServerApi.adminList(cookieHeader),
    skillsServerApi.suggestions("pending", cookieHeader),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Tag} title="Skill taxonomy" description={<>The Major, Minor and Micro skills members pick from. Review what members suggest, add aliases, and retire skills nobody uses.</>} />
      <TaxonomyAdmin taxonomy={taxonomy} suggestions={suggestions} />
    </div>
  );
}
