import { useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, FileUp, Save, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuthStore } from '@/store/authStore';
import { useQuestionSetStore } from '@/store/questionSetStore';
import type { ParsedQuestion, QuestionOption } from '@/types';
import { parseDocxFile } from '@/utils/docxParser';
import { toQuestionEntity, validateQuestion } from '@/utils/validateQuestion';

const LABELS: readonly QuestionOption['label'][] = ['A', 'B', 'C', 'D'];
type PreviewFilter = 'all' | 'invalid' | 'valid';

export function UploadPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { addSet, loading } = useQuestionSetStore();

  const [setName, setSetName] = useState('');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState<ParsedQuestion[]>([]);
  const [filter, setFilter] = useState<PreviewFilter>('all');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setParsing(true);
    setParseError(null);
    try {
      const result = await parseDocxFile(file);
      setQuestions(result.questions);
      setFilter('all');
      if (!setName) {
        setSetName(file.name.replace(/\.docx$/i, ''));
      }
      if (result.totalParsed === 0) {
        setParseError(
          'Không trích xuất được câu hỏi nào. Hãy kiểm tra lại định dạng file Word.'
        );
      }
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Lỗi khi đọc file .docx'
      );
    } finally {
      setParsing(false);
    }
  };

  const handleUpdateAnswer = (
    id: string,
    correctAnswer: QuestionOption['label']
  ) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, correctAnswer } : q))
    );
  };

  const handleRemoveQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const indexedQuestions = questions.map((q, index) => ({
    q,
    index,
    errors: validateQuestion(q),
  }));

  const validQuestions = questions
    .map((q, idx) => toQuestionEntity(q, idx))
    .filter((q): q is NonNullable<typeof q> => q !== null);

  const invalidCount = questions.length - validQuestions.length;

  const displayedQuestions = indexedQuestions.filter((item) => {
    if (filter === 'invalid') return item.errors.length > 0;
    if (filter === 'valid') return item.errors.length === 0;
    return true;
  });

  const handleSave = async () => {
    if (!user || validQuestions.length === 0 || !setName.trim()) return;
    const setId = await addSet({
      name: setName.trim(),
      description: description.trim(),
      ownerId: user.uid,
      questions: validQuestions,
    });
    navigate(`/sets/${setId}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Upload &amp; Parse file Word (.docx)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Hỗ trợ tự động nhận dạng câu hỏi đánh số, danh sách Word và đáp án in
          đậm hoặc dòng <code>Đáp án: A</code>.
        </p>
      </div>

      <Card className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition-colors hover:border-primary-500 hover:bg-primary-50/40">
          <FileUp className="mb-2 h-8 w-8 text-primary-600" />
          <span className="text-sm font-medium text-slate-700">
            {parsing ? 'Đang đọc file Word...' : 'Chọn file .docx từ máy tính'}
          </span>
          <span className="mt-1 text-xs text-slate-500">
            Chỉ hỗ trợ định dạng .docx
          </span>
          <input
            type="file"
            accept=".docx"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
        </label>

        {parseError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {parseError}
          </div>
        )}

        {questions.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Tên bộ câu hỏi *
              </label>
              <input
                type="text"
                value={setName}
                onChange={(e) => setSetName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
                placeholder="VD: Ôn thi KTV CĐHA 2025"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Mô tả (tùy chọn)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
                placeholder="Ghi chú thêm về bộ đề..."
              />
            </div>
          </div>
        )}
      </Card>

      {questions.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={filter === 'all' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setFilter('all')}
              >
                Tất cả ({questions.length})
              </Button>
              <Button
                variant={filter === 'invalid' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setFilter('invalid')}
              >
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                Chưa có đáp án ({invalidCount})
              </Button>
              <Button
                variant={filter === 'valid' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setFilter('valid')}
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                Đã hợp lệ ({validQuestions.length})
              </Button>
            </div>

            <Button
              loading={loading}
              disabled={validQuestions.length === 0 || !setName.trim()}
              onClick={() => void handleSave()}
            >
              <Save className="h-4 w-4" />
              Lưu {validQuestions.length} câu lên Firebase
            </Button>
          </div>

          {displayedQuestions.length === 0 ? (
            <Card className="py-8 text-center text-sm text-slate-500">
              {filter === 'invalid'
                ? 'Tất cả câu hỏi đều đã có đáp án hợp lệ!'
                : 'Không có câu hỏi nào trong bộ lọc này.'}
            </Card>
          ) : (
            <div className="space-y-3">
              {displayedQuestions.map(({ q, index, errors }) => {
                const isInvalid = errors.length > 0;

                return (
                  <Card
                    key={q.id}
                    className={
                      isInvalid ? 'border-amber-300 bg-amber-50/40' : ''
                    }
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-slate-900">
                        <span className="mr-1.5 text-primary-600">
                          Câu {index + 1}:
                        </span>
                        {q.content}
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveQuestion(q.id)}
                      >
                        <Trash2 className="h-4 w-4 text-slate-400" />
                      </Button>
                    </div>

                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt) => {
                        const isCorrect = q.correctAnswer === opt.label;
                        const label = opt.label as QuestionOption['label'];
                        const canSelect = (LABELS as readonly string[]).includes(
                          opt.label
                        );

                        return (
                          <button
                            key={opt.label}
                            type="button"
                            disabled={!canSelect}
                            onClick={() => handleUpdateAnswer(q.id, label)}
                            className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                              isCorrect
                                ? 'border-green-500 bg-success-50 font-semibold text-green-800'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="mr-1.5 font-bold">{opt.label}.</span>
                            {opt.text}
                          </button>
                        );
                      })}
                    </div>

                    {isInvalid && (
                      <p className="mt-2 text-xs text-amber-700">
                        ⚠ {errors.join(' • ')} (bấm vào đáp án đúng ở trên để chọn)
                      </p>
                    )}
                  </Card>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div className="flex items-center gap-2">
              <Badge variant="success">
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                {validQuestions.length}/{questions.length} câu hợp lệ
              </Badge>
              {invalidCount > 0 && (
                <Badge variant="warning">
                  Còn {invalidCount} câu chưa có đáp án
                </Badge>
              )}
            </div>

            <Button
              loading={loading}
              disabled={validQuestions.length === 0 || !setName.trim()}
              onClick={() => void handleSave()}
            >
              <Save className="h-4 w-4" />
              Lưu {validQuestions.length} câu lên Firebase
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
