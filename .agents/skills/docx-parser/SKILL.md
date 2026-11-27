---
name: docx-parser
description: >-
  Use this skill when implementing or debugging the Word file (.docx) parser
  for the 30-Second Quiz project. Covers mammoth.js integration, regex patterns
  for Vietnamese multiple-choice questions, and question validation logic.
---

# DOCX Parser Skill

Hướng dẫn parse file Word (.docx) thành ngân hàng câu hỏi trắc nghiệm.

---

## 1. Thư Viện Sử Dụng

```bash
npm install mammoth
```

mammoth.js chuyển `.docx` → HTML hoặc plain text. Ta dùng **plain text** để parse câu hỏi.

---

## 2. Định Dạng File Word Chuẩn

Parser nhận dạng các pattern sau:

```
Câu 1: Nội dung câu hỏi đặt ở đây?
A. Đáp án A
B. Đáp án B
C. Đáp án C
D. Đáp án D
Đáp án: A
Giải thích: Lý do đây là đáp án đúng (tùy chọn)

Câu 2: ...
```

**Variants được hỗ trợ:**
- Tiêu đề câu: `Câu 1:` | `Câu 1.` | `1.` | `1)`
- Đáp án: `A.` | `A)` | `a.` | `a)`
- Đáp án đúng: `Đáp án:` | `ĐÁP ÁN:` | `Answer:` | `Đ/A:`

---

## 3. Implementation

```typescript
// src/utils/docxParser.ts
import mammoth from 'mammoth';

export interface ParsedQuestion {
  id: string;
  content: string;
  options: { label: string; text: string }[];
  correctAnswer: string;
  explanation?: string;
  order: number;
}

export interface ParseResult {
  questions: ParsedQuestion[];
  errors: { line: number; message: string }[];
  totalParsed: number;
}

export const parseDocxFile = async (file: File): Promise<ParseResult> => {
  const arrayBuffer = await file.arrayBuffer();
  const { value: text } = await mammoth.extractRawText({ arrayBuffer });
  return parseQuizText(text);
};

export const parseQuizText = (text: string): ParseResult => {
  const questions: ParsedQuestion[] = [];
  const errors: { line: number; message: string }[] = [];

  // Tách các block câu hỏi
  const blocks = text
    .split(/\n{2,}|(?=câu\s*\d+[.:)])/gi)
    .map(b => b.trim())
    .filter(Boolean);

  let order = 0;

  for (const block of blocks) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 3) continue;

    // Nhận dạng dòng câu hỏi
    const questionMatch = lines[0].match(
      /^(?:câu\s*\d+[.:)]\s*)?(.+)/i
    );
    if (!questionMatch) continue;

    const content = questionMatch[1].trim();
    const options: { label: string; text: string }[] = [];
    let correctAnswer = '';
    let explanation = '';

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];

      // Parse đáp án A/B/C/D
      const optionMatch = line.match(/^([A-Da-d])[.)]\s*(.+)/);
      if (optionMatch) {
        options.push({
          label: optionMatch[1].toUpperCase(),
          text: optionMatch[2].trim(),
        });
        continue;
      }

      // Parse đáp án đúng
      const answerMatch = line.match(
        /^(?:đáp\s*án|đ\/a|answer)[:\s]+([A-Da-d])/i
      );
      if (answerMatch) {
        correctAnswer = answerMatch[1].toUpperCase();
        continue;
      }

      // Parse giải thích
      const explanationMatch = line.match(
        /^(?:giải\s*thích|explanation)[:\s]+(.+)/i
      );
      if (explanationMatch) {
        explanation = explanationMatch[1].trim();
      }
    }

    if (options.length >= 2 && correctAnswer) {
      questions.push({
        id: `q_${Date.now()}_${order}`,
        content,
        options,
        correctAnswer,
        explanation,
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
```

---

## 4. Validation

```typescript
// src/utils/validateQuestion.ts
export const validateQuestion = (q: ParsedQuestion): string[] => {
  const errors: string[] = [];
  if (!q.content || q.content.length < 5)
    errors.push('Nội dung câu hỏi quá ngắn');
  if (q.options.length < 2)
    errors.push('Phải có ít nhất 2 đáp án');
  if (!['A', 'B', 'C', 'D'].includes(q.correctAnswer))
    errors.push('Đáp án đúng không hợp lệ');
  if (!q.options.find(o => o.label === q.correctAnswer))
    errors.push(`Không tìm thấy đáp án ${q.correctAnswer} trong danh sách`);
  return errors;
};
```

---

## 5. Validation Checklist

- [ ] mammoth đã được cài: `pnpm list mammoth`
- [ ] Upload file `.docx` → console log ra array câu hỏi
- [ ] Câu hỏi có đủ 4 đáp án A/B/C/D
- [ ] `correctAnswer` đúng định dạng uppercase
- [ ] Hiển thị UI cho phép sửa tay câu hỏi parse sai
