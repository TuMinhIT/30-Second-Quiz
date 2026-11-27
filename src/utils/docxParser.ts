import mammoth from 'mammoth';
import type { ParsedQuestion, ParseResult } from '@/types';

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;
const QUESTION_PREFIX_REGEX = /^(?:câu\s*\d+\s*[.:)]\s*|\d+\s*[.:)]\s+)/i;
const OPTION_PREFIX_REGEX = /^([A-Da-d])\s*[.)]\s*(.+)/;
const ANSWER_LINE_REGEX = /^(?:đáp\s*án|đ\/a|answer)\s*[:\-]?\s*([A-Da-d])/i;
const EXPLANATION_LINE_REGEX = /^(?:giải\s*thích|explanation)\s*[:\-]?\s*(.+)/i;

const stripHtmlText = (el: Element): string => {
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
};

const isOptionHighlighted = (li: Element): boolean => {
  const strongOrBold = li.querySelector('strong, b, u, mark');
  if (!strongOrBold) return false;
  const fullText = stripHtmlText(li);
  const boldText = stripHtmlText(strongOrBold);
  // Đáp án đúng khi phần in đậm chiếm phần lớn nội dung option
  return boldText.length > 0 && boldText.length >= fullText.length * 0.5;
};

/**
 * Parse HTML từ mammoth.convertToHtml() — hỗ trợ định dạng Word có danh sách <ol>/<li>
 * và đáp án đúng được in đậm (<strong>) hoặc gạch chân (<u>).
 */
export const parseQuizHtml = (html: string): ParseResult => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const elements = Array.from(doc.body.children);

  const questions: ParsedQuestion[] = [];
  const errors: { line: number; message: string }[] = [];

  let i = 0;
  let order = 0;

  while (i < elements.length) {
    const el = elements[i];
    const tag = el.tagName.toLowerCase();
    const rawText = stripHtmlText(el);

    if (tag === 'p' && rawText.length > 0) {
      const nextEl = elements[i + 1];
      const nextTag = nextEl?.tagName.toLowerCase();

      // Trường hợp 1: <p>Câu 1: ...</p> theo sau bởi <ol>/<ul>
      if (nextEl && (nextTag === 'ol' || nextTag === 'ul')) {
        const content = rawText.replace(QUESTION_PREFIX_REGEX, '').trim();
        const listItems = Array.from(nextEl.querySelectorAll(':scope > li'));

        const options: { label: string; text: string }[] = [];
        let correctAnswer = '';

        listItems.slice(0, 4).forEach((li, idx) => {
          const label = OPTION_LABELS[idx];
          const text = stripHtmlText(li).replace(OPTION_PREFIX_REGEX, '$2').trim();
          if (text) {
            options.push({ label, text });
            if (!correctAnswer && isOptionHighlighted(li)) {
              correctAnswer = label;
            }
          }
        });

        let explanation = '';
        let step = 2;
        const afterListEl = elements[i + 2];
        if (afterListEl && afterListEl.tagName.toLowerCase() === 'p') {
          const afterText = stripHtmlText(afterListEl);
          const ansMatch = afterText.match(ANSWER_LINE_REGEX);
          const expMatch = afterText.match(EXPLANATION_LINE_REGEX);
          if (ansMatch && !correctAnswer) {
            correctAnswer = ansMatch[1].toUpperCase();
            step = 3;
          } else if (expMatch) {
            explanation = expMatch[1].trim();
            step = 3;
          }
        }

        if (options.length >= 2) {
          if (!correctAnswer) {
            errors.push({
              line: order + 1,
              message: `Câu "${content.slice(0, 40)}..." chưa xác định đáp án đúng`,
            });
          }
          questions.push({
            id: `q_${Date.now()}_${order}`,
            content,
            options,
            correctAnswer,
            explanation: explanation || undefined,
            order: order++,
          });
        }

        i += step;
        continue;
      }
    }

    i += 1;
  }

  return {
    questions,
    errors,
    totalParsed: questions.length,
  };
};

/**
 * Fallback: Parse plain text với định dạng `Câu 1:` + `A./B./C./D.` + `Đáp án: A`.
 */
export const parseQuizText = (text: string): ParseResult => {
  const questions: ParsedQuestion[] = [];
  const errors: { line: number; message: string }[] = [];

  const blocks = text
    .split(/\n{2,}|(?=câu\s*\d+\s*[.:)])/gi)
    .map((b) => b.trim())
    .filter(Boolean);

  let order = 0;

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 3) continue;

    const content = lines[0].replace(QUESTION_PREFIX_REGEX, '').trim();
    if (!content) continue;

    const options: { label: string; text: string }[] = [];
    let correctAnswer = '';
    let explanation = '';

    for (let j = 1; j < lines.length; j++) {
      const line = lines[j];

      const optionMatch = line.match(OPTION_PREFIX_REGEX);
      if (optionMatch) {
        options.push({
          label: optionMatch[1].toUpperCase(),
          text: optionMatch[2].trim(),
        });
        continue;
      }

      const answerMatch = line.match(ANSWER_LINE_REGEX);
      if (answerMatch) {
        correctAnswer = answerMatch[1].toUpperCase();
        continue;
      }

      const explanationMatch = line.match(EXPLANATION_LINE_REGEX);
      if (explanationMatch) {
        explanation = explanationMatch[1].trim();
      }
    }

    if (options.length >= 2) {
      if (!correctAnswer) {
        errors.push({
          line: order + 1,
          message: `Câu "${content.slice(0, 40)}..." chưa có dòng Đáp án`,
        });
      }
      questions.push({
        id: `q_${Date.now()}_${order}`,
        content,
        options,
        correctAnswer,
        explanation: explanation || undefined,
        order: order++,
      });
    }
  }

  return {
    questions,
    errors,
    totalParsed: questions.length,
  };
};

/**
 * Đọc và parse file `.docx` từ người dùng (ưu tiên HTML để nhận diện list & đáp án in đậm).
 */
export const parseDocxFile = async (file: File): Promise<ParseResult> => {
  const arrayBuffer = await file.arrayBuffer();
  const [htmlResult, textResult] = await Promise.all([
    mammoth.convertToHtml({ arrayBuffer }),
    mammoth.extractRawText({ arrayBuffer }),
  ]);

  const htmlParsed = parseQuizHtml(htmlResult.value);
  if (htmlParsed.totalParsed > 0) {
    return htmlParsed;
  }

  return parseQuizText(textResult.value);
};
