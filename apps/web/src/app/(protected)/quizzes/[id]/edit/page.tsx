import { cookies } from "next/headers";
import { quizzesServerApi } from "@/features/quizzes/api/quizzes.api";
import { QuizMetaEditForm } from "@/features/quizzes/components/QuizMetaEditForm";
import { HelpCircle } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

// Metadata (title/description/category/passing score/time limit/publish state) is
// editable via QuizMetaEditForm (PUT /quizzes/:id). Question/option editing isn't
// exposed here — questions are shown read-only below the form.
export default async function EditQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cookieHeader = (await cookies()).toString();
  const quiz = await quizzesServerApi.getForAuthoring(id, cookieHeader);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={HelpCircle} title={quiz.title} description="Edit this quiz's details." />

      <QuizMetaEditForm quiz={quiz} />

      <p className="text-sm text-text-secondary">Questions (read-only)</p>

      {quiz.questions.map((question, qIndex) => (
        <div key={question.id} className="rounded-grove-card border border-border bg-surface text-text flex flex-col gap-2 p-4">
          <p className="font-medium">
            {qIndex + 1}. {question.questionText}
          </p>
          <ul className="flex flex-col gap-1 pl-4 text-sm text-text-secondary">
            {question.options.map((option) => (
              <li key={option.id}>
                {option.isCorrect ? "✅" : "◻️"} {option.optionText}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
