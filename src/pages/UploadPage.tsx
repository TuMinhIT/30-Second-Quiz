import { useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileUp,
  Pencil,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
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

interface UploadEditDraft {
  content: string;
  options: Record<QuestionOption['label'], string>;
  correctAnswer: string;
  explanation: string;
}

const toUploadDraft = (q: ParsedQuestion): UploadEditDraft => {
  const optionsMap: Record<QuestionOption['label'], string> = {
    A: '',
    B: '',
    C: '',
    D: '',
  };
  for (const opt of q.options) {
    if ((LABELS as readonly string[]).includes(opt.label)) {
      optionsMap[opt.label as QuestionOption['label']] = opt.text;
    }
  }
  return {
    content: q.content,
    options: optionsMap,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation ?? '',
  };
};

export function UploadPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { addSet, loading } = useQuestionSetStore();

  const [setName, setSetName] = useState('');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState<ParsedQuestion[]>([]);
  const [filter, setFilter] = useState<PreviewFilter>('all');
  const [keyword, setKeyword] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<UploadEditDraft | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setParsing(true);
    setParseError(null);
    setEditingId(null);
    setEditDraft(null);
    try {
      const result = await parseDocxFile(file);
      setQuestions(result.questions);
      setFilter('all');
      setKeyword('');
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

  const handleStartEdit = (q: ParsedQuestion) => {
    setEditingId(q.id);
    setEditDraft(toUploadDraft(q));
  };

  const handleSaveEdit = (id: string) => {
    if (!editDraft) return;
    const nextOptions = LABELS.map((label) => ({
      label,
      text: editDraft.options[label].trim(),
    })).filter((opt) => opt.text.length > 0);

    setQuestions((prev) =>
      prev.map((q) =>
        q.id === id
          ? {
              ...q,
              content: editDraft.content.trim(),
              options: nextOptions,
              correctAnswer: editDraft.correctAnswer,
              explanation: editDraft.explanation.trim() || undefined,
            }
          : q
      )
    );
    setEditingId(null);
    setEditDraft(null);
  };

  const handleRemoveQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setEditDraft(null);
    }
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

  const kw = keyword.trim().toLowerCase();
  const displayedQuestions = indexedQuestions.filter(({ q, index, errors }) => {
    if (filter === 'invalid' && errors.length === 0) return false;
    if (filter === 'valid' && errors.length > 0) return false;
    if (!kw) return true;

    const matchNumber =
      `câu ${index + 1}`.includes(kw) || String(index + 1) === kw;
    const matchContent = q.content.toLowerCase().includes(kw);
    const matchOptions = q.options.some((opt) =>
      opt.text.toLowerCase().includes(kw)
    );
    return matchNumber || matchContent || matchOptions;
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
          Tự động nhận dạng câu hỏi in đậm/màu sắc/đánh số và đáp án đúng in
          đậm, khác màu, gạch chân, highlight hoặc dòng <code>Đáp án: A</code>.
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

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm nhanh câu hỏi hoặc đáp án trước khi lưu..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
            />
            {keyword && (
              <button
                type="button"
                onClick={() => setKeyword('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {displayedQuestions.length === 0 ? (
            <Card className="py-8 text-center text-sm text-slate-500">
              {filter === 'invalid' && !kw
                ? 'Tất cả câu hỏi đều đã có đáp án hợp lệ!'
                : 'Không có câu hỏi nào khớp với bộ lọc hiện tại.'}
            </Card>
          ) : (
            <div className="space-y-3">
              {displayedQuestions.map(({ q, index, errors }) => {
                const isInvalid = errors.length > 0;
                const isEditing = editingId === q.id && editDraft !== null;

                return (
                  <Card
                    key={q.id}
                    className={
                      isInvalid ? 'border-amber-300 bg-amber-50/40' : ''
                    }
                  >
                    {isEditing && editDraft ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Badge variant="primary">
                            Sửa Câu {index + 1}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditDraft(null);
                            }}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <textarea
                          rows={2}
                          value={editDraft.content}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev ? { ...prev, content: e.target.value } : null
                            )
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
                        />

                        <div className="grid gap-2 sm:grid-cols-2">
                          {LABELS.map((label) => {
                            const isCorrect =
                              editDraft.correctAnswer === label;
                            return (
                              <div
                                key={label}
                                className="flex items-center gap-2"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditDraft((prev) =>
                                      prev
                                        ? { ...prev, correctAnswer: label }
                                        : null
                                    )
                                  }
                                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${
                                    isCorrect
                                      ? 'border-green-600 bg-green-600 text-white'
                                      : 'border-slate-300 bg-white text-slate-600'
                                  }`}
                                >
                                  {label}
                                </button>
                                <input
                                  type="text"
                                  value={editDraft.options[label]}
                                  onChange={(e) =>
                                    setEditDraft((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            options: {
                                              ...prev.options,
                                              [label]: e.target.value,
                                            },
                                          }
                                        : null
                                    )
                                  }
                                  placeholder={`Đáp án ${label}...`}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-primary-500 focus:outline-none"
                                />
                              </div>
                            );
                          })}
                        </div>

                        <input
                          type="text"
                          value={editDraft.explanation}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev
                                ? { ...prev, explanation: e.target.value }
                                : null
                            )
                          }
                          placeholder="Giải thích (tùy chọn)..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-primary-500 focus:outline-none"
                        />

                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingId(null);
                              setEditDraft(null);
                            }}
                          >
                            Hủy
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleSaveEdit(q.id)}
                          >
                            <Check className="h-4 w-4" />
                            Xong
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-semibold text-slate-900">
                            <span className="mr-1.5 text-primary-600">
                              Câu {index + 1}:
                            </span>
                            {q.content}
                          </p>
                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleStartEdit(q)}
                              title="Sửa câu hỏi & đáp án"
                            >
                              <Pencil className="h-4 w-4 text-slate-500" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveQuestion(q.id)}
                              title="Xóa câu hỏi"
                            >
                              <Trash2 className="h-4 w-4 text-slate-400" />
                            </Button>
                          </div>
                        </div>

                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt) => {
                            const isCorrect = q.correctAnswer === opt.label;
                            const label = opt.label as QuestionOption['label'];
                            const canSelect = (
                              LABELS as readonly string[]
                            ).includes(opt.label);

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
                                <span className="mr-1.5 font-bold">
                                  {opt.label}.
                                </span>
                                {opt.text}
                              </button>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <p className="mt-2 rounded bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                            <strong>Giải thích:</strong> {q.explanation}
                          </p>
                        )}

                        {isInvalid && (
                          <p className="mt-2 text-xs text-amber-700">
                            ⚠ {errors.join(' • ')} (bấm vào đáp án đúng ở trên
                            để chọn)
                          </p>
                        )}
                      </>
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
