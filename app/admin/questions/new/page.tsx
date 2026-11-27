import { saveQuestion } from "@/actions/admin/questions";
import { QuestionForm } from "@/components/admin/question-form";
import { conceptOptions } from "@/lib/concepts/content";

export default function NewQuestionPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">New question</h1>
      <div className="mt-6">
        <QuestionForm question={null} concepts={conceptOptions()} action={saveQuestion} />
      </div>
    </div>
  );
}
