import { useMemo, useState, type ChangeEvent } from 'react';
import {
  Check,
  FileUp,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useQuestionSetStore } from '@/store/questionSetStore';
import type { ParsedQuestion, Question, QuestionOption } from '@/types';
import { parseDocxFile } from '@/utils/docxParser';
import { toQuestionEntity } from '@/utils/validateQuestion';

const LABELS: readonly QuestionOption['label'][] = ['A', 'B', 'C', 'D'];
const PAGE_SIZE = 30;

interface QuestionBankEditorProps {
  setId: string;
  questions: Question[];
  canEdit: boolean;
}

interface EditDraft {
  content: string;
  options: Record<QuestionOption['label'], string>;
  correctAnswer: QuestionOption['label'];
  explanation: string;
}

const createEmptyDraft = (): EditDraft => ({
  content: '',
  options: { A: '', B: '', C: '', D: '' },
  correctAnswer: 'A',
  explanation: '',
});

const questionToDraft = (q: Question): EditDraft => {
  const optionsMap: Record<QuestionOption['label'], string> = {
    A: '',
    B: '',
    C: '',
    D: '',
  };
  for (const opt of q.options) {
    optionsMap[opt.label] = opt.text;
  }
  return {
    content: q.content,
    options: optionsMap,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation ?? '',
  };
};

const draftToOptions = (
  optionsMap: Record<QuestionOption['label'], string>
): QuestionOption[] => {
  return LABELS.map((label) => ({
    label,
    text: optionsMap[label].trim(),
  })).filter((opt) => opt.text.length > 0);
};

export function QuestionBankEditor({
  setId,
  questions,
  canEdit,
}: QuestionBankEditorProps) {
  const { updateQuestion, deleteQuestion, appendQuestions } =
    useQuestionSetStore();

  const [keyword, setKeyword] = useState('');
  const [answerFilter, setAnswerFilter] = useState<
    'ALL' | QuestionOption['label']
  >('ALL');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft>(createEmptyDraft);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newDraft, setNewDraft] = useState<EditDraft>(createEmptyDraft);
  const [addingManual, setAddingManual] = useState(false);

  const [importedQuestions, setImportedQuestions] = useState<ParsedQuestion[]>(
    []
  );
  const [importingFile, setImportingFile] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const indexedQuestions = useMemo(
    () => questions.map((q, index) => ({ q, index })),
    [questions]
  );

  const filteredQuestions = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return indexedQuestions.filter(({ q, index }) => {
      if (answerFilter !== 'ALL' && q.correctAnswer !== answerFilter) {
        return false;
      }
      if (!kw) return true;

      const numLabel = `câu ${index + 1}`;
      const matchNumber = numLabel.includes(kw) || String(index + 1) === kw;
      const matchContent = q.content.toLowerCase().includes(kw);
      const matchOptions = q.options.some((o) =>
        o.text.toLowerCase().includes(kw)
      );
      const matchExplanation = (q.explanation ?? '').toLowerCase().includes(kw);

      return matchNumber || matchContent || matchOptions || matchExplanation;
    });
  }, [indexedQuestions, keyword, answerFilter]);

  const displayedQuestions = filteredQuestions.slice(0, visibleLimit);

  const handleQuickChangeAnswer = async (
    q: Question,
    newAnswer: QuestionOption['label']
  ) => {
    if (!canEdit || q.correctAnswer === newAnswer || savingId) return;
    if (!q.options.some((o) => o.label === newAnswer)) return;

    setSavingId(q.id);
    setActionMessage(null);
    try {
      await updateQuestion(setId, q.id, { correctAnswer: newAnswer });
      setActionMessage(`Đã cập nhật đáp án câu "${q.content.slice(0, 35)}..."`);
    } finally {
      setSavingId(null);
    }
  };

  const handleStartEdit = (q: Question) => {
    setEditingId(q.id);
    setEditDraft(questionToDraft(q));
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = async (questionId: string) => {
    const options = draftToOptions(editDraft.options);
    if (editDraft.content.trim().length < 5 || options.length < 2) return;
    if (!options.some((o) => o.label === editDraft.correctAnswer)) return;

    setSavingId(questionId);
    setActionMessage(null);
    try {
      await updateQuestion(setId, questionId, {
        content: editDraft.content.trim(),
        options,
        correctAnswer: editDraft.correctAnswer,
        explanation: editDraft.explanation.trim(),
      });
      setEditingId(null);
      setActionMessage('Đã lưu chỉnh sửa câu hỏi lên Firebase.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (questionId: string) => {
    setSavingId(questionId);
    setActionMessage(null);
    try {
      await deleteQuestion(setId, questionId);
      setConfirmDeleteId(null);
      setActionMessage('Đã xóa câu hỏi khỏi bộ đề.');
    } finally {
      setSavingId(null);
    }
  };

  const handleAddManual = async () => {
    const options = draftToOptions(newDraft.options);
    if (newDraft.content.trim().length < 5 || options.length < 2) return;
    if (!options.some((o) => o.label === newDraft.correctAnswer)) return;

    setAddingManual(true);
    setActionMessage(null);
    try {
      await appendQuestions(setId, [
        {
          content: newDraft.content.trim(),
          options,
          correctAnswer: newDraft.correctAnswer,
          explanation: newDraft.explanation.trim() || undefined,
          order: questions.length,
        },
      ]);
      setNewDraft(createEmptyDraft());
      setShowAddForm(false);
      setActionMessage('Đã thêm câu hỏi mới vào bộ đề.');
    } finally {
      setAddingManual(false);
    }
  };

  const handleImportDocx = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setImportingFile(true);
    setImportError(null);
    try {
      const result = await parseDocxFile(file);
      if (result.totalParsed === 0) {
        setImportError(
          'Không trích xuất được câu hỏi nào từ file Word vừa chọn.'
        );
      }
      setImportedQuestions(result.questions);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Lỗi khi đọc file .docx'
      );
    } finally {
      setImportingFile(false);
    }
  };

  const validImportedEntities = useMemo(() => {
    return importedQuestions
      .map((q, idx) => toQuestionEntity(q, questions.length + idx))
      .filter((q): q is NonNullable<typeof q> => q !== null);
  }, [importedQuestions, questions.length]);

  const handleConfirmImport = async () => {
    if (validImportedEntities.length === 0) return;
    await appendQuestions(setId, validImportedEntities);
    setActionMessage(
      `Đã thêm ${validImportedEntities.length} câu hỏi từ file Word vào bộ đề.`
    );
    setImportedQuestions([]);
  };

  const renderDraftForm = (
    draft: EditDraft,
    setDraft: (updater: (prev: EditDraft) => EditDraft) => void
  ) => (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">
          Nội dung câu hỏi *
        </label>
        <textarea
          rows={2}
          value={draft.content}
          onChange={(e) =>
            setDraft((prev) => ({ ...prev, content: e.target.value }))
          }
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
          placeholder="Nhập nội dung câu hỏi..."
        />
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {LABELS.map((label) => {
          const isCorrect = draft.correctAnswer === label;
          return (
            <div key={label} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, correctAnswer: label }))
                }
                title={`Chọn ${label} là đáp án đúng`}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-bold transition-colors ${
                  isCorrect
                    ? 'border-green-600 bg-green-600 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
              <input
                type="text"
                value={draft.options[label]}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    options: { ...prev.options, [label]: e.target.value },
                  }))
                }
                placeholder={`Đáp án ${label}...`}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-primary-500 focus:outline-none"
              />
            </div>
          );
        })}
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">
          Giải thích (tùy chọn)
        </label>
        <input
          type="text"
          value={draft.explanation}
          onChange={(e) =>
            setDraft((prev) => ({ ...prev, explanation: e.target.value }))
          }
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-primary-500 focus:outline-none"
          placeholder="Lý do đây là đáp án đúng..."
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder="Tìm theo nội dung câu hỏi, đáp án hoặc số câu (VD: Câu 15)..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
            />
            {keyword && (
              <button
                type="button"
                onClick={() => setKeyword('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                title="Xóa từ khóa"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAddForm((prev) => !prev)}
              >
                <Plus className="h-4 w-4" />
                Thêm câu hỏi
              </Button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50">
                <FileUp className="h-4 w-4 text-primary-600" />
                {importingFile ? 'Đang đọc...' : 'Thêm từ .docx'}
                <input
                  type="file"
                  accept=".docx"
                  className="hidden"
                  onChange={(e) => void handleImportDocx(e)}
                />
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', ...LABELS] as const).map((item) => (
              <Button
                key={item}
                variant={answerFilter === item ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setAnswerFilter(item);
                  setVisibleLimit(PAGE_SIZE);
                }}
              >
                {item === 'ALL' ? 'Tất cả' : `Đáp án ${item}`}
              </Button>
            ))}
          </div>

          <span className="text-xs text-slate-500">
            Tìm thấy <strong>{filteredQuestions.length}</strong> /{' '}
            {questions.length} câu
          </span>
        </div>

        {!canEdit && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Bộ đề này thuộc tài khoản khác nên bạn chỉ có thể tìm kiếm và xem,
            không thể chỉnh sửa.
          </p>
        )}

        {actionMessage && (
          <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">
            {actionMessage}
          </div>
        )}

        {importError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {importError}
          </div>
        )}
      </Card>

      {showAddForm && canEdit && (
        <Card className="space-y-3 border-primary-200 bg-primary-50/30 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Thêm câu hỏi mới thủ công
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAddForm(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          {renderDraftForm(newDraft, setNewDraft)}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAddForm(false)}
            >
              Hủy
            </Button>
            <Button
              size="sm"
              loading={addingManual}
              disabled={
                newDraft.content.trim().length < 5 ||
                draftToOptions(newDraft.options).length < 2 ||
                !newDraft.options[newDraft.correctAnswer].trim()
              }
              onClick={() => void handleAddManual()}
            >
              <Save className="h-4 w-4" />
              Lưu câu hỏi mới
            </Button>
          </div>
        </Card>
      )}

      {importedQuestions.length > 0 && canEdit && (
        <Card className="space-y-3 border-primary-200 bg-primary-50/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                File Word vừa đọc được {importedQuestions.length} câu hỏi
              </h3>
              <p className="text-xs text-slate-600">
                Có {validImportedEntities.length} câu hợp lệ sẵn sàng gộp thêm
                vào bộ đề này.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setImportedQuestions([])}
              >
                Hủy
              </Button>
              <Button
                size="sm"
                disabled={validImportedEntities.length === 0}
                onClick={() => void handleConfirmImport()}
              >
                <Plus className="h-4 w-4" />
                Thêm {validImportedEntities.length} câu vào bộ đề
              </Button>
            </div>
          </div>
        </Card>
      )}

      {displayedQuestions.length === 0 ? (
        <Card className="py-10 text-center text-sm text-slate-500">
          Không tìm thấy câu hỏi nào khớp với bộ lọc hiện tại.
        </Card>
      ) : (
        <div className="space-y-3">
          {displayedQuestions.map(({ q, index }) => {
            const isEditing = editingId === q.id;
            const isSaving = savingId === q.id;
            const isConfirmingDelete = confirmDeleteId === q.id;

            return (
              <Card key={q.id} className="space-y-3 p-4">
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge variant="primary">Đang sửa Câu {index + 1}</Badge>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="text-slate-400 hover:text-slate-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {renderDraftForm(editDraft, setEditDraft)}
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingId(null)}
                      >
                        Hủy
                      </Button>
                      <Button
                        size="sm"
                        loading={isSaving}
                        disabled={
                          editDraft.content.trim().length < 5 ||
                          draftToOptions(editDraft.options).length < 2 ||
                          !editDraft.options[editDraft.correctAnswer].trim()
                        }
                        onClick={() => void handleSaveEdit(q.id)}
                      >
                        <Check className="h-4 w-4" />
                        Lưu thay đổi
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

                      {canEdit && (
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleStartEdit(q)}
                            title="Chỉnh sửa nội dung & đáp án"
                          >
                            <Pencil className="h-4 w-4 text-slate-500" />
                          </Button>
                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1">
                              <Button
                                variant="danger"
                                size="sm"
                                loading={isSaving}
                                onClick={() => void handleDelete(q.id)}
                              >
                                Xóa
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Hủy
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeleteId(q.id)}
                              title="Xóa câu hỏi"
                            >
                              <Trash2 className="h-4 w-4 text-slate-400 hover:text-danger-600" />
                            </Button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt) => {
                        const isCorrect = q.correctAnswer === opt.label;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            disabled={!canEdit || isSaving}
                            onClick={() =>
                              void handleQuickChangeAnswer(q, opt.label)
                            }
                            className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                              isCorrect
                                ? 'border-green-500 bg-success-50 font-semibold text-green-800'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            } ${!canEdit ? 'cursor-default' : ''}`}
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
                      <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                        <strong>Giải thích:</strong> {q.explanation}
                      </p>
                    )}

                    {canEdit && (
                      <p className="text-[11px] text-slate-400">
                        Bấm trực tiếp vào đáp án A/B/C/D để đổi nhanh đáp án
                        đúng, hoặc bấm biểu tượng bút chì để sửa nội dung.
                      </p>
                    )}
                  </>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {filteredQuestions.length > visibleLimit && (
        <div className="flex justify-center pt-2">
          <Button
            variant="outline"
            onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
          >
            Xem thêm (đang hiện {displayedQuestions.length}/
            {filteredQuestions.length} câu)
          </Button>
        </div>
      )}
    </div>
  );
}
