import JSZip from 'jszip';
import mammoth from 'mammoth';
import type { ParsedQuestion, ParseResult } from '@/types';

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;
const QUESTION_PREFIX_REGEX = /^(?:câu\s*\d+\s*[.:)]\s*|\d+\s*[.:)]\s+)/i;
const OPTION_PREFIX_REGEX = /^([A-Da-d])\s*[.)]\s*(.+)/;
const ANSWER_LINE_REGEX = /^(?:đáp\s*án|đ\/a|answer)\s*[:\-]?\s*([A-Da-d])/i;
const EXPLANATION_LINE_REGEX = /^(?:giải\s*thích|explanation)\s*[:\-]?\s*(.+)/i;

interface ParagraphInfo {
  text: string;
  isListItem: boolean;
  isMarked: boolean;
}

const isNonBlackHexColor = (hex: string): boolean => {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;

  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  const maxChannel = Math.max(r, g, b);
  const minChannel = Math.min(r, g, b);
  const saturationDiff = maxChannel - minChannel;

  // Bỏ qua màu đen / xám rất tối (#000000, #242424, #333333...)
  return saturationDiff > 20 || maxChannel > 70;
};

const isRunMarked = (rPr: Element | undefined): boolean => {
  if (!rPr) return false;

  const boldEl = rPr.getElementsByTagName('w:b')[0];
  if (boldEl) {
    const val = boldEl.getAttribute('w:val');
    if (val !== '0' && val !== 'false') return true;
  }

  const underlineEl = rPr.getElementsByTagName('w:u')[0];
  if (underlineEl) {
    const val = underlineEl.getAttribute('w:val');
    if (val && val !== 'none') return true;
  }

  const highlightEl = rPr.getElementsByTagName('w:highlight')[0];
  if (highlightEl) {
    const val = highlightEl.getAttribute('w:val');
    if (val && val !== 'none') return true;
  }

  const shdEl = rPr.getElementsByTagName('w:shd')[0];
  if (shdEl) {
    const fill = shdEl.getAttribute('w:fill')?.toLowerCase();
    if (fill && fill !== 'auto' && fill !== 'ffffff') return true;
  }

  const colorEl = rPr.getElementsByTagName('w:color')[0];
  if (colorEl) {
    const val = colorEl.getAttribute('w:val');
    if (val && val.toLowerCase() !== 'auto' && isNonBlackHexColor(val)) {
      return true;
    }
  }

  return false;
};

const extractParagraphsFromXml = (xml: string): ParagraphInfo[] => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'text/xml');
  const pElements = Array.from(doc.getElementsByTagName('w:p'));

  const result: ParagraphInfo[] = [];

  for (const p of pElements) {
    const runs = Array.from(p.getElementsByTagName('w:r'));
    let fullText = '';
    let markedLength = 0;

    for (const r of runs) {
      const textNodes = Array.from(r.getElementsByTagName('w:t'));
      const runText = textNodes.map((t) => t.textContent ?? '').join('');
      if (!runText) continue;

      fullText += runText;
      const rPr = r.getElementsByTagName('w:rPr')[0];
      if (isRunMarked(rPr)) {
        markedLength += runText.trim().length;
      }
    }

    const normalizedText = fullText.replace(/\s+/g, ' ').trim();
    if (!normalizedText) continue;

    const pPr = p.getElementsByTagName('w:pPr')[0];
    const isListItem = Boolean(pPr?.getElementsByTagName('w:numPr')[0]);
    const isMarked =
      markedLength > 0 && markedLength >= normalizedText.length * 0.4;

    result.push({
      text: normalizedText,
      isListItem,
      isMarked,
    });
  }

  return result;
};

/**
 * Parse trực tiếp từ `word/document.xml` để nhận diện chính xác:
 * - Danh sách đánh số Word (<w:numPr>) hoặc A./B./C./D.
 * - Đáp án tô đậm, gạch chân, highlight, hoặc chữ khác màu đen.
 */
export const parseWordXml = (xml: string): ParseResult => {
  const paragraphs = extractParagraphsFromXml(xml);
  const questions: ParsedQuestion[] = [];
  const errors: { line: number; message: string }[] = [];

  let i = 0;
  let order = 0;

  while (i < paragraphs.length) {
    const current = paragraphs[i];
    const looksLikeQuestion =
      !current.isListItem &&
      (QUESTION_PREFIX_REGEX.test(current.text) ||
        Boolean(paragraphs[i + 1]?.isListItem) ||
        OPTION_PREFIX_REGEX.test(paragraphs[i + 1]?.text ?? ''));

    if (!looksLikeQuestion) {
      i += 1;
      continue;
    }

    const content = current.text.replace(QUESTION_PREFIX_REGEX, '').trim();
    const options: { label: string; text: string }[] = [];
    let correctAnswer = '';
    let explanation = '';

    let j = i + 1;
    while (j < paragraphs.length && options.length < 4) {
      const next = paragraphs[j];
      const optMatch = next.text.match(OPTION_PREFIX_REGEX);

      if (next.isListItem || optMatch) {
        const label = optMatch
          ? optMatch[1].toUpperCase()
          : OPTION_LABELS[options.length];
        const text = optMatch ? optMatch[2].trim() : next.text;

        options.push({ label, text });
        if (!correctAnswer && next.isMarked) {
          correctAnswer = label;
        }
        j += 1;
        continue;
      }

      break;
    }

    // Kiểm tra dòng Đáp án / Giải thích ngay sau các options
    while (j < paragraphs.length) {
      const after = paragraphs[j];
      const ansMatch = after.text.match(ANSWER_LINE_REGEX);
      if (ansMatch) {
        if (!correctAnswer) {
          correctAnswer = ansMatch[1].toUpperCase();
        }
        j += 1;
        continue;
      }

      const expMatch = after.text.match(EXPLANATION_LINE_REGEX);
      if (expMatch) {
        explanation = expMatch[1].trim();
        j += 1;
        continue;
      }

      break;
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

      i = j;
      continue;
    }

    i += 1;
  }

  return {
    questions,
    errors,
    totalParsed: questions.length,
  };
};

const stripHtmlText = (el: Element): string => {
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
};

const isHtmlOptionHighlighted = (li: Element): boolean => {
  const strongOrBold = li.querySelector('strong, b, u, mark');
  if (!strongOrBold) return false;
  const fullText = stripHtmlText(li);
  const boldText = stripHtmlText(strongOrBold);
  return boldText.length > 0 && boldText.length >= fullText.length * 0.5;
};

/**
 * Fallback 1: Parse HTML từ mammoth.convertToHtml().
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
            if (!correctAnswer && isHtmlOptionHighlighted(li)) {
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
 * Fallback 2: Parse plain text với định dạng `Câu 1:` + `A./B./C./D.` + `Đáp án: A`.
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
 * Đọc và parse file `.docx`:
 * 1) Ưu tiên đọc trực tiếp `word/document.xml` để bắt cả in đậm, gạch chân, highlight và màu chữ khác đen.
 * 2) Fallback sang mammoth HTML / plain text nếu cần.
 */
export const parseDocxFile = async (file: File): Promise<ParseResult> => {
  const arrayBuffer = await file.arrayBuffer();

  try {
    const zip = await JSZip.loadAsync(arrayBuffer);
    const documentXml = await zip.file('word/document.xml')?.async('string');
    if (documentXml) {
      const xmlParsed = parseWordXml(documentXml);
      if (xmlParsed.totalParsed > 0) {
        return xmlParsed;
      }
    }
  } catch (err) {
    console.warn('XML parse fallback to mammoth:', err);
  }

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
