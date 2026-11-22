import { cookies } from "next/headers";
import { quizzesServerApi } from "@/features/quizzes/api/quizzes.api";
import { QuizAttempt } from "@/features/quizzes/components/QuizAttempt";
import { AttemptHistory } from "@/features/quizzes/components/AttemptHistory";
import { HelpCircle } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default async function QuizDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cookieHeader = (await cookies()).toString();
  const [quiz, mine] = await Promise.all([
    quizzesServerApi.getForTaking(id, cookieHeader),
    quizzesServerApi.myAttempts(id, cookieHeader),
  ]);
  // A running attempt is resumed on load, with its saved answers and the time that is left.
  const initial = mine.status.inProgress ? await quizzesServerApi.getAttempt(id, mine.status.inProgress.id, cookieHeader) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={HelpCircle} title={quiz.title} description={quiz.description} />

      <QuizAttempt quiz={quiz} status={mine.status} initial={initial} />

      <AttemptHistory attempts={mine.attempts} />
    </div>
  );
}
