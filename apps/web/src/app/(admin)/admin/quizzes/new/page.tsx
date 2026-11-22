import { QuizBuilder } from "@/features/quizzes/components/QuizBuilder";
import { HelpCircle } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

// No access check needed here — (admin)/layout.tsx already redirects anyone
// who isn't admin/super_admin before this renders (platform-mode plan §5).
export default function NewAdminQuizPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={HelpCircle} title="Create a Quiz" />
      <QuizBuilder />
    </div>
  );
}
