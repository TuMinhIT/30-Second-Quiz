import JSZip from 'jszip';
import mammoth from 'mammoth';
import type { ParsedQuestion, ParseResult } from '@/types';

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

const QUESTION_PREFIX_REGEX =
  /^(?:(?:câu(?:\s*hỏi)?|bài|question|q)\s*\d+(?:\s*[.:)\-/]\s*|\s+)|\d+\s*[.)/]\s+)/i;

const OPTION_PREFIX_REGEX =
  /^(?:[*✓✔☑]\s*|\[[xX✓✔]\]\s*)?(?:\(([A-Da-d])\)|([A-Da-d])\s*[.):])\s*(.+)/;

const OPTION_MARKER_PREFIX_REGEX =
  /^(?:[*✓✔☑]|\[[xX✓✔]\])\s*/;

const OPTION_MARKER_SUFFIX_REGEX =
  /\s*(?:\(\s*đúng\s*\)|\[\s*đúng\s*\]|\(\s*\*\s*\)|[✓✔])$/i;

const ANSWER_LINE_REGEX =
  /^(?:đáp\s*án(?:\s*đúng)?|đ\/a|answer|key|chọn)\s*[:\-]?\s*\(?([A-Da-d])\)?/i;

const EXPLANATION_LINE_REGEX =
  /^(?:giải\s*thích|hướng\s*dẫn|explanation)\s*[:\-]?\s*(.+)/i;

const SECTION_HEADER_REGEX =
  /^(?:phần|chương|mục|part|chapter|section)\s+[ivxlcdm\d]+/i;

interface RunStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  highlight?: string;
  shading?: string;
  color?: string;
}

interface RunSpan {
  text: string;
  style: RunStyle;
}

interface ParagraphInfo {
  text: string;
  isListItem: boolean;
  isBold: boolean;
  isItalic: boolean;
  isUnderline: boolean;
  isHighlighted: boolean;
  hasDistinctColor: boolean;
  dominantColor: string;
  prefixMarked: boolean;
  isMarked: boolean;
}

interface StyleDefinition {
  basedOn?: string;
  runStyle: RunStyle;
}

const isDistinctNonBlackColor = (color: string | undefined): boolean => {
  if (!color || color === 'default') return false;

  if (color.startsWith('theme:')) {
    const theme = color.slice(6).toLowerCase();
    return (
      theme !== 'text1' &&
      theme !== 'dark1' &&
      theme !== 'background1' &&
      theme !== 'light1'
    );
  }

  const clean = color.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;

  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  const maxChannel = Math.max(r, g, b);
  const minChannel = Math.min(r, g, b);
  const saturationDiff = maxChannel - minChannel;

  // Bỏ qua màu đen / xám rất tối (#000000, #242424, #333333...)
  return saturationDiff > 20 || maxChannel > 85;
};

const normalizeColor = (color: string | undefined): string => {
  if (!color) return 'default';
  return isDistinctNonBlackColor(color) ? color.toLowerCase() : 'default';
};

const parseToggleAttr = (el: Element | undefined): boolean | undefined => {
  if (!el) return undefined;
  const val = el.getAttribute('w:val')?.toLowerCase();
  if (val === '0' || val === 'false' || val === 'off') return false;
  return true;
};

const extractColorFromRPr = (rPr: Element): string | undefined => {
  const colorEl = rPr.getElementsByTagName('w:color')[0];
  if (!colorEl) return undefined;

  const val = colorEl.getAttribute('w:val')?.trim();
  const themeColor = colorEl.getAttribute('w:themeColor')?.trim();

  if (val && val.toLowerCase() !== 'auto') {
    const hex = val.startsWith('#') ? val.toLowerCase() : `#${val.toLowerCase()}`;
    if (isDistinctNonBlackColor(hex)) {
      return hex;
    }
    if (themeColor && isDistinctNonBlackColor(`theme:${themeColor}`)) {
      return `theme:${themeColor.toLowerCase()}`;
    }
    return 'default';
  }

  if (themeColor) {
    return isDistinctNonBlackColor(`theme:${themeColor}`)
      ? `theme:${themeColor.toLowerCase()}`
      : 'default';
  }

  return 'default';
};

const parseRunStyle = (rPr: Element | undefined): RunStyle => {
  if (!rPr) return {};

  const style: RunStyle = {};

  const bold = parseToggleAttr(rPr.getElementsByTagName('w:b')[0]);
  if (bold !== undefined) style.bold = bold;

  const italic = parseToggleAttr(rPr.getElementsByTagName('w:i')[0]);
  if (italic !== undefined) style.italic = italic;

  const underlineEl = rPr.getElementsByTagName('w:u')[0];
  if (underlineEl) {
    const val = underlineEl.getAttribute('w:val')?.toLowerCase();
    style.underline = Boolean(val && val !== 'none');
  }

  const highlightEl = rPr.getElementsByTagName('w:highlight')[0];
  if (highlightEl) {
    const val = highlightEl.getAttribute('w:val')?.toLowerCase();
    if (val && val !== 'none') {
      style.highlight = val;
    } else if (val === 'none') {
      style.highlight = undefined;
    }
  }

  const shdEl = rPr.getElementsByTagName('w:shd')[0];
  if (shdEl) {
    const fill = shdEl.getAttribute('w:fill')?.toLowerCase();
    if (fill && fill !== 'auto' && fill !== 'ffffff') {
      style.shading = fill;
    }
  }

  const color = extractColorFromRPr(rPr);
  if (color !== undefined) {
    style.color = color;
  }

  return style;
};

const mergeRunStyles = (...styles: (RunStyle | undefined)[]): RunStyle => {
  const merged: RunStyle = {};
  for (const s of styles) {
    if (!s) continue;
    if (s.bold !== undefined) merged.bold = s.bold;
    if (s.italic !== undefined) merged.italic = s.italic;
    if (s.underline !== undefined) merged.underline = s.underline;
    if (s.highlight !== undefined) merged.highlight = s.highlight;
    if (s.shading !== undefined) merged.shading = s.shading;
    if (s.color !== undefined) merged.color = s.color;
  }
  return merged;
};

const parseStylesMap = (stylesXml?: string): {
  defaultStyle: RunStyle;
  resolveStyle: (styleId: string | undefined) => RunStyle;
} => {
  if (!stylesXml) {
    return { defaultStyle: {}, resolveStyle: () => ({}) };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(stylesXml, 'text/xml');

  const rPrDefault = doc
    .getElementsByTagName('w:docDefaults')[0]
    ?.getElementsByTagName('w:rPrDefault')[0]
    ?.getElementsByTagName('w:rPr')[0];
  const defaultStyle = parseRunStyle(rPrDefault);

  const rawStyles = new Map<string, StyleDefinition>();
  const styleElements = Array.from(doc.getElementsByTagName('w:style'));

  for (const el of styleElements) {
    const id = el.getAttribute('w:styleId');
    if (!id) continue;

    const basedOn = el
      .getElementsByTagName('w:basedOn')[0]
      ?.getAttribute('w:val') ?? undefined;
    const rPr = Array.from(el.children).find((c) => c.tagName === 'w:rPr');
    rawStyles.set(id, {
      basedOn,
      runStyle: parseRunStyle(rPr),
    });
  }

  const cache = new Map<string, RunStyle>();
  const resolveStyle = (
    styleId: string | undefined,
    visited = new Set<string>()
  ): RunStyle => {
    if (!styleId || visited.has(styleId)) return {};
    const cached = cache.get(styleId);
    if (cached) return cached;

    const def = rawStyles.get(styleId);
    if (!def) return {};

    visited.add(styleId);
    const parent = resolveStyle(def.basedOn, visited);
    const resolved = mergeRunStyles(parent, def.runStyle);
    cache.set(styleId, resolved);
    return resolved;
  };

  return {
    defaultStyle,
    resolveStyle: (id) => resolveStyle(id),
  };
};

const isSpanVisuallyMarked = (style: RunStyle): boolean => {
  return Boolean(
    style.bold ||
      style.underline ||
      style.highlight ||
      style.shading ||
      isDistinctNonBlackColor(style.color)
  );
};

const summarizeSpansToParagraph = (
  spans: RunSpan[],
  isListItem: boolean
): ParagraphInfo | null => {
  const rawJoined = spans.map((s) => s.text).join('');
  const normalizedText = rawJoined.replace(/\s+/g, ' ').trim();
  if (!normalizedText) return null;

  let totalChars = 0;
  let boldChars = 0;
  let italicChars = 0;
  let underlineChars = 0;
  let highlightChars = 0;
  let coloredChars = 0;
  let markedChars = 0;

  let bodyTotalChars = 0;
  let bodyBoldChars = 0;

  const colorCounts = new Map<string, number>();

  // Xác định vùng prefix nếu dòng có dạng "A. ..." để kiểm tra riêng prefixMarked
  const optPrefixMatch = normalizedText.match(
    /^(?:[*✓✔☑]\s*|\[[xX✓✔]\]\s*)?(?:\([A-Da-d]\)|[A-Da-d]\s*[.):])\s*/
  );
  const prefixLength = optPrefixMatch ? optPrefixMatch[0].trim().length : 0;

  let charCursor = 0;
  let prefixMarked = false;

  for (const span of spans) {
    const compact = span.text.replace(/\s+/g, '');
    const len = compact.length;
    if (len === 0) continue;

    const s = span.style;
    const spanEnd = charCursor + len;
    if (prefixLength > 0 && charCursor < prefixLength && isSpanVisuallyMarked(s)) {
      prefixMarked = true;
    }

    totalChars += len;
    if (s.bold) boldChars += len;
    if (s.italic) italicChars += len;
    if (s.underline) underlineChars += len;
    if (s.highlight || s.shading) highlightChars += len;

    const normColor = normalizeColor(s.color);
    if (normColor !== 'default') {
      coloredChars += len;
    }
    colorCounts.set(normColor, (colorCounts.get(normColor) ?? 0) + len);

    if (isSpanVisuallyMarked(s)) {
      markedChars += len;
    }

    if (spanEnd > prefixLength) {
      const bodyPartLen =
        charCursor >= prefixLength ? len : spanEnd - prefixLength;
      bodyTotalChars += bodyPartLen;
      if (s.bold) bodyBoldChars += bodyPartLen;
    }

    charCursor = spanEnd;
  }

  let dominantColor = 'default';
  let bestColorCount = 0;
  for (const [color, count] of colorCounts.entries()) {
    // Nếu có màu nổi bật chiếm >= 50% tổng ký tự, ưu tiên ghi nhận màu đó
    if (color !== 'default' && count >= totalChars * 0.5 && count >= bestColorCount) {
      dominantColor = color;
      bestColorCount = count;
    }
  }

  const effectiveBoldChars = bodyTotalChars > 0 ? bodyBoldChars : boldChars;
  const effectiveTotalForBold = bodyTotalChars > 0 ? bodyTotalChars : totalChars;

  const isBold =
    effectiveTotalForBold > 0 &&
    effectiveBoldChars >= effectiveTotalForBold * 0.6;
  const isItalic = totalChars > 0 && italicChars >= totalChars * 0.6;
  const isUnderline = totalChars > 0 && underlineChars >= totalChars * 0.5;
  const isHighlighted = totalChars > 0 && highlightChars >= totalChars * 0.4;
  const hasDistinctColor =
    totalChars > 0 && coloredChars >= totalChars * 0.5 && dominantColor !== 'default';

  const isMarked =
    isBold ||
    isUnderline ||
    isHighlighted ||
    hasDistinctColor ||
    (totalChars > 0 && markedChars >= totalChars * 0.45);

  return {
    text: normalizedText,
    isListItem,
    isBold,
    isItalic,
    isUnderline,
    isHighlighted,
    hasDistinctColor,
    dominantColor,
    prefixMarked,
    isMarked,
  };
};

const sliceSpansByRange = (
  spans: RunSpan[],
  startIdx: number,
  endIdx: number
): RunSpan[] => {
  const sliced: RunSpan[] = [];
  let cursor = 0;

  for (const span of spans) {
    const len = span.text.length;
    const spanEnd = cursor + len;

    if (spanEnd > startIdx && cursor < endIdx) {
      const localStart = Math.max(0, startIdx - cursor);
      const localEnd = Math.min(len, endIdx - cursor);
      const part = span.text.slice(localStart, localEnd);
      if (part) {
        sliced.push({ text: part, style: span.style });
      }
    }

    cursor = spanEnd;
  }

  return sliced;
};

/**
 * Tách một dòng có chứa nhiều đáp án nằm ngang (VD: `A. ... B. ... C. ... D. ...`)
 * thành từng dòng riêng mà vẫn giữ nguyên style của từng run tương ứng.
 */
const splitInlineOptionsFromSpans = (
  spans: RunSpan[],
  isListItem: boolean
): ParagraphInfo[] => {
  const fullText = spans.map((s) => s.text).join('');
  const trimmedStartOffset = fullText.length - fullText.trimStart().length;
  const trimmed = fullText.trim();
  if (!trimmed) return [];

  // Tìm các vị trí bắt đầu A., B., C., D. (kèm khoảng trắng hoặc đầu dòng)
  const matches: { label: string; index: number }[] = [];
  const inlineRegex = /(?:^|\s+)(?:\(([A-Da-d])\)|([A-Da-d])[.)])(?=\s+\S)/g;
  let m: RegExpExecArray | null;

  while ((m = inlineRegex.exec(trimmed)) !== null) {
    const label = (m[1] ?? m[2]).toUpperCase();
    const leadingSpaces = m[0].length - m[0].trimStart().length;
    matches.push({ label, index: m.index + leadingSpaces });
  }

  // Chỉ tách nếu tìm thấy ít nhất 2 nhãn liên tiếp bắt đầu từ A (hoặc B sau A)
  const hasA = matches.some((x) => x.label === 'A');
  const hasB = matches.some((x) => x.label === 'B');
  if (matches.length >= 2 && hasA && hasB && matches[0].label === 'A') {
    const results: ParagraphInfo[] = [];

    // Nếu trước A. còn nội dung câu hỏi trên cùng 1 dòng
    if (matches[0].index > 0) {
      const beforeSpans = sliceSpansByRange(
        spans,
        trimmedStartOffset,
        trimmedStartOffset + matches[0].index
      );
      const beforeInfo = summarizeSpansToParagraph(beforeSpans, isListItem);
      if (beforeInfo) results.push(beforeInfo);
    }

    for (let k = 0; k < matches.length; k++) {
      const start = trimmedStartOffset + matches[k].index;
      const end =
        k + 1 < matches.length
          ? trimmedStartOffset + matches[k + 1].index
          : fullText.length;
      const partSpans = sliceSpansByRange(spans, start, end);
      const info = summarizeSpansToParagraph(partSpans, false);
      if (info) results.push(info);
    }

    if (results.length >= 2) return results;
  }

  const single = summarizeSpansToParagraph(spans, isListItem);
  return single ? [single] : [];
};

const extractParagraphsFromXml = (
  xml: string,
  stylesXml?: string
): ParagraphInfo[] => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'text/xml');
  const { defaultStyle, resolveStyle } = parseStylesMap(stylesXml);
  const pElements = Array.from(doc.getElementsByTagName('w:p'));

  const result: ParagraphInfo[] = [];

  for (const p of pElements) {
    const pPr = Array.from(p.children).find((c) => c.tagName === 'w:pPr');
    const pStyleId = pPr
      ?.getElementsByTagName('w:pStyle')[0]
      ?.getAttribute('w:val') ?? undefined;
    const pPrRPr = pPr
      ? Array.from(pPr.children).find((c) => c.tagName === 'w:rPr')
      : undefined;

    const paraBaseStyle = mergeRunStyles(
      defaultStyle,
      resolveStyle(pStyleId),
      parseRunStyle(pPrRPr)
    );
    const isListItem = Boolean(pPr?.getElementsByTagName('w:numPr')[0]);

    // Thu thập từng dòng trong <w:p> (tách khi gặp <w:br/> hoặc <w:cr/>)
    const linesOfSpans: RunSpan[][] = [[]];
    const runs = Array.from(p.getElementsByTagName('w:r'));

    for (const r of runs) {
      const rPr = Array.from(r.children).find((c) => c.tagName === 'w:rPr');
      const rStyleId = rPr
        ?.getElementsByTagName('w:rStyle')[0]
        ?.getAttribute('w:val') ?? undefined;
      const runStyle = mergeRunStyles(
        paraBaseStyle,
        resolveStyle(rStyleId),
        parseRunStyle(rPr)
      );

      for (const child of Array.from(r.children)) {
        if (child.tagName === 'w:t') {
          const txt = child.textContent ?? '';
          if (txt) {
            linesOfSpans[linesOfSpans.length - 1].push({
              text: txt,
              style: runStyle,
            });
          }
        } else if (child.tagName === 'w:tab') {
          linesOfSpans[linesOfSpans.length - 1].push({
            text: '   ',
            style: runStyle,
          });
        } else if (child.tagName === 'w:br' || child.tagName === 'w:cr') {
          const brType = child.getAttribute('w:type');
          if (!brType || brType === 'textWrapping') {
            linesOfSpans.push([]);
          }
        }
      }
    }

    linesOfSpans.forEach((spans, lineIdx) => {
      if (spans.length === 0) return;
      const expanded = splitInlineOptionsFromSpans(
        spans,
        lineIdx === 0 && isListItem
      );
      result.push(...expanded);
    });
  }

  return result;
};

interface CollectedOption {
  label: string;
  text: string;
  info: ParagraphInfo;
  hasTextMarker: boolean;
}

const cleanOptionText = (raw: string): { text: string; hasTextMarker: boolean } => {
  let cleaned = raw.trim();
  let hasTextMarker = false;

  if (OPTION_MARKER_PREFIX_REGEX.test(cleaned)) {
    hasTextMarker = true;
    cleaned = cleaned.replace(OPTION_MARKER_PREFIX_REGEX, '').trim();
  }
  if (OPTION_MARKER_SUFFIX_REGEX.test(cleaned)) {
    hasTextMarker = true;
    cleaned = cleaned.replace(OPTION_MARKER_SUFFIX_REGEX, '').trim();
  }

  return { text: cleaned, hasTextMarker };
};

/**
 * So sánh tương đối giữa các đáp án trong CÙNG 1 câu hỏi để tìm đáp án đúng:
 * - Nếu 3 câu thường và 1 câu in đậm -> chọn câu in đậm.
 * - Nếu 3 câu màu xanh (hoặc đen) và 1 câu màu đỏ -> chọn câu màu khác biệt duy nhất.
 * - Hỗ trợ thêm highlight, gạch chân, nghiêng, ký hiệu `*`/`✓`.
 */
const detectCorrectAnswerFromOptions = (
  options: CollectedOption[]
): string => {
  if (options.length < 2) return '';

  // 1. Ký hiệu text rõ ràng (*, ✓, (đúng), [x])
  const textMarked = options.filter((o) => o.hasTextMarker);
  if (textMarked.length === 1) return textMarked[0].label;

  // 2. Highlight / nền tô màu duy nhất
  const highlighted = options.filter((o) => o.info.isHighlighted);
  if (highlighted.length === 1) return highlighted[0].label;

  // 3. Màu chữ khác biệt duy nhất trong nhóm đáp án
  const colorGroups = new Map<string, CollectedOption[]>();
  for (const opt of options) {
    const key = opt.info.dominantColor;
    const list = colorGroups.get(key) ?? [];
    list.push(opt);
    colorGroups.set(key, list);
  }

  const uniqueDistinctColorOptions = options.filter(
    (o) =>
      o.info.dominantColor !== 'default' &&
      (colorGroups.get(o.info.dominantColor)?.length ?? 0) === 1
  );
  if (uniqueDistinctColorOptions.length === 1) {
    return uniqueDistinctColorOptions[0].label;
  }

  // Trường hợp 3 đáp án cùng tô 1 màu nổi bật, còn 1 đáp án màu mặc định duy nhất
  if (colorGroups.size === 2) {
    const outlier = Array.from(colorGroups.values()).find(
      (group) => group.length === 1
    );
    if (outlier) return outlier[0].label;
  }

  // 4. In đậm duy nhất trong các đáp án (tránh chọn bừa A nếu cả 4 đáp án đều đậm)
  const boldOptions = options.filter((o) => o.info.isBold);
  if (boldOptions.length === 1) return boldOptions[0].label;

  // 5. Gạch chân duy nhất
  const underlinedOptions = options.filter((o) => o.info.isUnderline);
  if (underlinedOptions.length === 1) return underlinedOptions[0].label;

  // 6. Chỉ phần nhãn (A., B., C., D.) được đánh dấu đậm/màu duy nhất
  const prefixMarkedOptions = options.filter((o) => o.info.prefixMarked);
  if (prefixMarkedOptions.length === 1) return prefixMarkedOptions[0].label;

  // 7. In nghiêng duy nhất
  const italicOptions = options.filter((o) => o.info.isItalic);
  if (italicOptions.length === 1) return italicOptions[0].label;

  // 8. Fallback: có bất kỳ dấu hiệu nổi bật nào (partial bold/color >= 45%) duy nhất
  const generalMarked = options.filter((o) => o.info.isMarked);
  if (generalMarked.length === 1) return generalMarked[0].label;

  return '';
};

const isOptionCandidate = (p: ParagraphInfo | undefined): boolean => {
  if (!p) return false;
  return p.isListItem || OPTION_PREFIX_REGEX.test(p.text);
};

const isQuestionBoundary = (p: ParagraphInfo | undefined): boolean => {
  if (!p) return true;
  if (ANSWER_LINE_REGEX.test(p.text) || EXPLANATION_LINE_REGEX.test(p.text)) {
    return true;
  }
  if (!p.isListItem && QUESTION_PREFIX_REGEX.test(p.text)) {
    return true;
  }
  return false;
};

/**
 * Parse trực tiếp từ `word/document.xml` (+ `word/styles.xml`) để nhận diện chính xác:
 * - Câu hỏi đánh số hoặc câu hỏi không đánh số nhưng in đậm / có màu sắc khác.
 * - Danh sách đánh số Word (<w:numPr>), A./B./C./D., (A)/(B)/(C)/(D), hoặc đáp án trên cùng 1 dòng.
 * - Đáp án đúng so sánh tương đối giữa các lựa chọn (in đậm, màu chữ khác các câu còn lại, gạch chân, highlight).
 */
export const parseWordXml = (xml: string, stylesXml?: string): ParseResult => {
  const paragraphs = extractParagraphsFromXml(xml, stylesXml);
  const questions: ParsedQuestion[] = [];
  const errors: { line: number; message: string }[] = [];

  let i = 0;
  let order = 0;

  while (i < paragraphs.length) {
    const current = paragraphs[i];

    if (
      current.isListItem ||
      OPTION_PREFIX_REGEX.test(current.text) ||
      ANSWER_LINE_REGEX.test(current.text) ||
      EXPLANATION_LINE_REGEX.test(current.text)
    ) {
      i += 1;
      continue;
    }

    const hasQuestionPrefix = QUESTION_PREFIX_REGEX.test(current.text);
    const isStyledAsQuestion = current.isBold || current.hasDistinctColor;

    // Kiểm tra xem trong 1..3 đoạn kế tiếp có đáp án đi kèm không
    let optionStartIdx = -1;
    for (let lookahead = 1; lookahead <= 3; lookahead++) {
      const candidate = paragraphs[i + lookahead];
      if (!candidate) break;
      if (isOptionCandidate(candidate)) {
        optionStartIdx = i + lookahead;
        break;
      }
      if (isQuestionBoundary(candidate)) break;
      // Nếu câu hiện tại đã là tiêu đề phần (PHẦN I...) và dòng kế tiếp là câu hỏi mới
      if (
        SECTION_HEADER_REGEX.test(current.text) ||
        (!hasQuestionPrefix &&
          lookahead === 1 &&
          (candidate.isBold || candidate.hasDistinctColor) &&
          QUESTION_PREFIX_REGEX.test(candidate.text))
      ) {
        break;
      }
    }

    const looksLikeQuestion =
      optionStartIdx !== -1 &&
      (hasQuestionPrefix ||
        optionStartIdx === i + 1 ||
        isStyledAsQuestion ||
        /[?:]$/.test(current.text));

    // Trường hợp đặc biệt: câu hỏi in đậm/màu khác (hoặc có prefix) theo sau bởi 4 dòng đáp án thường không đánh chữ A/B/C/D
    let plainFourLinesMode = false;
    if (
      !looksLikeQuestion &&
      (hasQuestionPrefix || (isStyledAsQuestion && /[?:]$/.test(current.text))) &&
      !SECTION_HEADER_REGEX.test(current.text) &&
      i + 4 < paragraphs.length
    ) {
      const nextFour = paragraphs.slice(i + 1, i + 5);
      const afterFour = paragraphs[i + 5];
      const noneLookLikeQuestions = nextFour.every(
        (p) =>
          !QUESTION_PREFIX_REGEX.test(p.text) &&
          !ANSWER_LINE_REGEX.test(p.text) &&
          p.text.length <= 220
      );
      const hasExplicitAfter = Boolean(
        afterFour && ANSWER_LINE_REGEX.test(afterFour.text)
      );
      const distinctCount = nextFour.filter((p) => p.isMarked).length;
      if (noneLookLikeQuestions && (hasExplicitAfter || distinctCount === 1)) {
        plainFourLinesMode = true;
        optionStartIdx = i + 1;
      }
    }

    if (!looksLikeQuestion && !plainFourLinesMode) {
      i += 1;
      continue;
    }

    // Gom nội dung câu hỏi (có thể gồm 1 hoặc 2-3 đoạn trước khi tới option đầu tiên)
    const contentParts = [
      current.text.replace(QUESTION_PREFIX_REGEX, '').trim(),
    ];
    for (let k = i + 1; k < optionStartIdx; k++) {
      contentParts.push(paragraphs[k].text.trim());
    }
    const content = contentParts.filter(Boolean).join(' ').trim();

    const collectedOptions: CollectedOption[] = [];
    let j = optionStartIdx;

    if (plainFourLinesMode) {
      for (let idx = 0; idx < 4 && j < paragraphs.length; idx++, j++) {
        const next = paragraphs[j];
        const { text, hasTextMarker } = cleanOptionText(next.text);
        collectedOptions.push({
          label: OPTION_LABELS[idx],
          text,
          info: next,
          hasTextMarker,
        });
      }
    } else {
      while (j < paragraphs.length && collectedOptions.length < 4) {
        const next = paragraphs[j];
        if (isQuestionBoundary(next)) break;

        const optMatch = next.text.match(OPTION_PREFIX_REGEX);
        if (next.isListItem || optMatch) {
          const rawLabel = optMatch
            ? (optMatch[1] ?? optMatch[2]).toUpperCase()
            : OPTION_LABELS[collectedOptions.length];
          const rawBody = optMatch ? optMatch[3] : next.text;
          const { text, hasTextMarker } = cleanOptionText(rawBody);
          const hasTextMarkerFromFull =
            hasTextMarker || OPTION_MARKER_PREFIX_REGEX.test(next.text);

          collectedOptions.push({
            label: rawLabel,
            text,
            info: next,
            hasTextMarker: hasTextMarkerFromFull,
          });
          j += 1;
          continue;
        }

        // Nếu đáp án trước bị xuống dòng thường, chỉ nối tiếp nếu ngay sau nó là option kế tiếp
        const expectedNextLabel = OPTION_LABELS[collectedOptions.length];
        const followingOpt = paragraphs[j + 1]?.text.match(OPTION_PREFIX_REGEX);
        const followingLabel = followingOpt
          ? (followingOpt[1] ?? followingOpt[2]).toUpperCase()
          : '';
        if (
          collectedOptions.length > 0 &&
          !next.isBold &&
          !next.hasDistinctColor &&
          expectedNextLabel &&
          followingLabel === expectedNextLabel
        ) {
          const prevOpt = collectedOptions[collectedOptions.length - 1];
          prevOpt.text = `${prevOpt.text} ${next.text}`.trim();
          j += 1;
          continue;
        }

        break;
      }
    }

    // Kiểm tra dòng Đáp án / Giải thích ngay sau các options
    let explicitAnswer = '';
    let explanation = '';
    while (j < paragraphs.length) {
      const after = paragraphs[j];
      const ansMatch = after.text.match(ANSWER_LINE_REGEX);
      if (ansMatch) {
        explicitAnswer = ansMatch[1].toUpperCase();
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

    if (collectedOptions.length >= 2 && content.length > 0) {
      const correctAnswer =
        explicitAnswer || detectCorrectAnswerFromOptions(collectedOptions);

      if (!correctAnswer) {
        errors.push({
          line: order + 1,
          message: `Câu "${content.slice(0, 40)}..." chưa xác định đáp án đúng`,
        });
      }

      questions.push({
        id: `q_${Date.now()}_${order}`,
        content,
        options: collectedOptions.map(({ label, text }) => ({ label, text })),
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

const getHtmlHighlightSignature = (
  li: Element
): { bold: boolean; color: string; bg: boolean; underline: boolean } => {
  const fullText = stripHtmlText(li);
  const strongEl = li.querySelector('strong, b');
  const bold =
    Boolean(strongEl) &&
    stripHtmlText(strongEl!).length >= fullText.length * 0.5;

  const underline = Boolean(li.querySelector('u'));
  const markEl = li.querySelector('mark');

  let color = 'default';
  let bg = Boolean(markEl);

  const styledNodes = [li, ...Array.from(li.querySelectorAll('[style]'))];
  for (const node of styledNodes) {
    const styleAttr = node.getAttribute('style') ?? '';
    const colorMatch = styleAttr.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
    if (colorMatch) {
      const val = colorMatch[1].trim().toLowerCase();
      if (val && val !== '#000' && val !== '#000000' && val !== 'black') {
        color = val;
      }
    }
    if (/background(?:-color)?\s*:/i.test(styleAttr)) {
      bg = true;
    }
    if (/font-weight\s*:\s*(?:bold|[6-9]00)/i.test(styleAttr)) {
      return { bold: true, color, bg, underline };
    }
  }

  return { bold, color, bg, underline };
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

        const options: {
          label: string;
          text: string;
          sig: ReturnType<typeof getHtmlHighlightSignature>;
        }[] = [];

        listItems.slice(0, 4).forEach((li, idx) => {
          const label = OPTION_LABELS[idx];
          const text = stripHtmlText(li)
            .replace(OPTION_PREFIX_REGEX, '$3')
            .trim();
          if (text) {
            options.push({
              label,
              text,
              sig: getHtmlHighlightSignature(li),
            });
          }
        });

        let correctAnswer = '';
        const bgOnes = options.filter((o) => o.sig.bg);
        const colorGroups = new Map<string, number>();
        options.forEach((o) =>
          colorGroups.set(o.sig.color, (colorGroups.get(o.sig.color) ?? 0) + 1)
        );
        const uniqueColored = options.filter(
          (o) =>
            o.sig.color !== 'default' && colorGroups.get(o.sig.color) === 1
        );
        const boldOnes = options.filter((o) => o.sig.bold);
        const underlineOnes = options.filter((o) => o.sig.underline);

        if (bgOnes.length === 1) correctAnswer = bgOnes[0].label;
        else if (uniqueColored.length === 1)
          correctAnswer = uniqueColored[0].label;
        else if (boldOnes.length === 1) correctAnswer = boldOnes[0].label;
        else if (underlineOnes.length === 1)
          correctAnswer = underlineOnes[0].label;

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
            options: options.map(({ label, text }) => ({ label, text })),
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
    .split(/\n{2,}|(?=câu(?:\s*hỏi)?\s*\d+\s*[.:)\-/])/gi)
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
        const label = (optionMatch[1] ?? optionMatch[2]).toUpperCase();
        const { text: cleaned, hasTextMarker } = cleanOptionText(optionMatch[3]);
        options.push({
          label,
          text: cleaned,
        });
        if (
          !correctAnswer &&
          (hasTextMarker || OPTION_MARKER_PREFIX_REGEX.test(line))
        ) {
          correctAnswer = label;
        }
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
 * 1) Ưu tiên đọc trực tiếp `word/document.xml` (+ `word/styles.xml`) để bắt câu hỏi in đậm/màu sắc
 *    và đáp án đúng in đậm, màu chữ khác các đáp án còn lại, gạch chân hoặc highlight.
 * 2) Fallback sang mammoth HTML / plain text nếu cần.
 */
export const parseDocxFile = async (file: File): Promise<ParseResult> => {
  const arrayBuffer = await file.arrayBuffer();

  try {
    const zip = await JSZip.loadAsync(arrayBuffer);
    const [documentXml, stylesXml] = await Promise.all([
      zip.file('word/document.xml')?.async('string'),
      zip.file('word/styles.xml')?.async('string'),
    ]);
    if (documentXml) {
      const xmlParsed = parseWordXml(documentXml, stylesXml);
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
