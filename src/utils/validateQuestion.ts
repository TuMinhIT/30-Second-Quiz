import type { ParsedQuestion, Question, QuestionOption } from '@/types';

const VALID_LABELS: readonly QuestionOption['label'][] = ['A', 'B', 'C', 'D'];

export const isValidAnswerLabel = (
  value: string
): value is QuestionOption['label'] => {
  return (VALID_LABELS as readonly string[]).includes(value);
};

/**
 * Kiểm tra tính hợp lệ của 1 câu hỏi sau khi parse từ file Word.
 * Trả về danh sách lỗi (mảng rỗng nếu hợp lệ).
 */
export const validateQuestion = (q: ParsedQuestion): string[] => {
  const errors: string[] = [];

  if (!q.content || q.content.trim().length < 5) {
    errors.push('Nội dung câu hỏi quá ngắn (tối thiểu 5 ký tự)');
  }

  if (q.options.length < 2) {
    errors.push('Phải có ít nhất 2 đáp án');
  }

  if (!isValidAnswerLabel(q.correctAnswer)) {
    errors.push('Chưa xác định đáp án đúng hợp lệ (A, B, C hoặc D)');
  } else if (!q.options.some((opt) => opt.label === q.correctAnswer)) {
    errors.push(`Không tìm thấy đáp án ${q.correctAnswer} trong danh sách`);
  }

  return errors;
};

/**
 * Chuyển ParsedQuestion hợp lệ sang kiểu Question chuẩn để lưu trữ.
 */
export const toQuestionEntity = (
  q: ParsedQuestion,
  index: number
): Omit<Question, 'id' | 'createdAt'> | null => {
  if (validateQuestion(q).length > 0 || !isValidAnswerLabel(q.correctAnswer)) {
    return null;
  }

  const options: QuestionOption[] = q.options
    .filter((opt): opt is { label: QuestionOption['label']; text: string } =>
      isValidAnswerLabel(opt.label)
    )
    .map((opt) => ({ label: opt.label, text: opt.text.trim() }));

  return {
    content: q.content.trim(),
    options,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation?.trim() || undefined,
    order: index,
  };
};
