import { saveQuestion } from "@/actions/admin/questions";
import { QuestionForm } from "@/components/admin/question-form";

export default function NewQuestionPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">New question</h1>
      <div className="mt-6">
        <QuestionForm question={null} action={saveQuestion} />
      </div>
    </div>
  );
}
