import { redirect } from "next/navigation";
import { getCurrentUser } from "@/shared/auth/session";
import { QuizBuilder } from "@/features/quizzes/components/QuizBuilder";
import { HelpCircle } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default async function NewQuizPage() {
  const user = await getCurrentUser();
  const isSuperAdmin = user?.roles.includes("super_admin") ?? false;
  const canAuthor = isSuperAdmin || (user?.permissions.includes("quizzes:author") ?? false);
  if (!canAuthor) redirect("/quizzes");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={HelpCircle} title="Create a Quiz" />
      <QuizBuilder />
    </div>
  );
}
