import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import type { Question, QuestionSet } from '@/types';

const QUESTION_SETS_COLLECTION = 'questionSets';
const BATCH_LIMIT = 450;
const QUESTION_CACHE_PREFIX = '30s_quiz_qcache_v1_';
const MAX_CACHED_SETS = 8;

interface CachedQuestionList {
  updatedAtMs: number;
  cachedAt: number;
  questions: Omit<Question, 'createdAt'>[];
}

const getCachedQuestions = (
  setId: string,
  expectedUpdatedAtMs?: number
): Question[] | null => {
  if (!expectedUpdatedAtMs) return null;
  try {
    const raw = localStorage.getItem(`${QUESTION_CACHE_PREFIX}${setId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedQuestionList;
    if (
      parsed.updatedAtMs === expectedUpdatedAtMs &&
      Array.isArray(parsed.questions)
    ) {
      return parsed.questions;
    }
    return null;
  } catch {
    return null;
  }
};

const saveCachedQuestions = (
  setId: string,
  updatedAtMs: number | undefined,
  questions: Question[]
): void => {
  if (!updatedAtMs) return;
  try {
    // Giữ số lượng cache hợp lý trong localStorage
    const cacheKeys: { key: string; cachedAt: number }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(QUESTION_CACHE_PREFIX)) {
        try {
          const item = JSON.parse(
            localStorage.getItem(k) ?? '{}'
          ) as Partial<CachedQuestionList>;
          cacheKeys.push({ key: k, cachedAt: item.cachedAt ?? 0 });
        } catch {
          cacheKeys.push({ key: k, cachedAt: 0 });
        }
      }
    }
    if (cacheKeys.length >= MAX_CACHED_SETS) {
      cacheKeys.sort((a, b) => a.cachedAt - b.cachedAt);
      cacheKeys
        .slice(0, cacheKeys.length - MAX_CACHED_SETS + 1)
        .forEach((entry) => localStorage.removeItem(entry.key));
    }

    const payload: CachedQuestionList = {
      updatedAtMs,
      cachedAt: Date.now(),
      questions: questions.map(({ createdAt: _ignored, ...rest }) => rest),
    };
    localStorage.setItem(
      `${QUESTION_CACHE_PREFIX}${setId}`,
      JSON.stringify(payload)
    );
  } catch {
    // Bỏ qua nếu trình duyệt đầy localStorage
  }
};

export const invalidateQuestionsCache = (setId: string): void => {
  try {
    localStorage.removeItem(`${QUESTION_CACHE_PREFIX}${setId}`);
  } catch {
    // ignore
  }
};

export interface CreateQuestionSetInput {
  name: string;
  description?: string;
  ownerId: string;
  questions: Omit<Question, 'id' | 'createdAt'>[];
}

export const createQuestionSet = async (
  input: CreateQuestionSetInput
): Promise<string> => {
  const setRef = doc(collection(db, QUESTION_SETS_COLLECTION));
  const now = serverTimestamp();

  const headerBatch = writeBatch(db);
  headerBatch.set(setRef, {
    name: input.name.trim(),
    description: input.description?.trim() ?? '',
    ownerId: input.ownerId,
    totalQuestions: input.questions.length,
    createdAt: now,
    updatedAt: now,
  });
  await headerBatch.commit();

  // Ghi subcollection questions theo từng chunk <= 450 docs
  for (let start = 0; start < input.questions.length; start += BATCH_LIMIT) {
    const chunk = input.questions.slice(start, start + BATCH_LIMIT);
    const batch = writeBatch(db);

    chunk.forEach((q, idx) => {
      const qRef = doc(collection(db, QUESTION_SETS_COLLECTION, setRef.id, 'questions'));
      batch.set(qRef, {
        content: q.content,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation ?? '',
        category: q.category ?? '',
        order: start + idx,
        createdAt: serverTimestamp(),
      });
    });

    await batch.commit();
  }

  return setRef.id;
};

export const getQuestionSets = async (ownerId?: string): Promise<QuestionSet[]> => {
  const colRef = collection(db, QUESTION_SETS_COLLECTION);
  const q = ownerId
    ? query(colRef, where('ownerId', '==', ownerId), orderBy('updatedAt', 'desc'))
    : query(colRef, orderBy('updatedAt', 'desc'));

  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      name: String(data.name ?? ''),
      description: data.description ? String(data.description) : undefined,
      ownerId: String(data.ownerId ?? ''),
      totalQuestions: Number(data.totalQuestions ?? 0),
      createdAt: data.createdAt as Timestamp,
      updatedAt: data.updatedAt as Timestamp,
    };
  });
};

export const getQuestionSetById = async (
  setId: string
): Promise<QuestionSet | null> => {
  const docSnap = await getDoc(doc(db, QUESTION_SETS_COLLECTION, setId));
  if (!docSnap.exists()) return null;
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: String(data.name ?? ''),
    description: data.description ? String(data.description) : undefined,
    ownerId: String(data.ownerId ?? ''),
    totalQuestions: Number(data.totalQuestions ?? 0),
    createdAt: data.createdAt as Timestamp,
    updatedAt: data.updatedAt as Timestamp,
  };
};

export const getQuestionsBySetId = async (
  setId: string,
  expectedUpdatedAtMs?: number
): Promise<Question[]> => {
  const cached = getCachedQuestions(setId, expectedUpdatedAtMs);
  if (cached) {
    return cached;
  }

  const q = query(
    collection(db, QUESTION_SETS_COLLECTION, setId, 'questions'),
    orderBy('order', 'asc')
  );
  const snapshot = await getDocs(q);

  const questions = snapshot.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      content: String(data.content ?? ''),
      options: Array.isArray(data.options) ? data.options : [],
      correctAnswer: data.correctAnswer as Question['correctAnswer'],
      explanation: data.explanation ? String(data.explanation) : undefined,
      category: data.category ? String(data.category) : undefined,
      order: Number(data.order ?? 0),
      createdAt: data.createdAt as Timestamp | undefined,
    };
  });

  saveCachedQuestions(setId, expectedUpdatedAtMs, questions);
  return questions;
};

export const deleteQuestionSet = async (setId: string): Promise<void> => {
  invalidateQuestionsCache(setId);
  const questionsSnap = await getDocs(
    collection(db, QUESTION_SETS_COLLECTION, setId, 'questions')
  );

  const docs = questionsSnap.docs;
  for (let start = 0; start < docs.length; start += BATCH_LIMIT) {
    const batch = writeBatch(db);
    docs.slice(start, start + BATCH_LIMIT).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }

  await deleteDoc(doc(db, QUESTION_SETS_COLLECTION, setId));
};

export type UpdateQuestionInput = Partial<
  Pick<Question, 'content' | 'options' | 'correctAnswer' | 'explanation'>
>;

export const updateQuestionInSet = async (
  setId: string,
  questionId: string,
  updates: UpdateQuestionInput
): Promise<void> => {
  const questionRef = doc(
    db,
    QUESTION_SETS_COLLECTION,
    setId,
    'questions',
    questionId
  );

  const payload: UpdateQuestionInput = {};
  if (updates.content !== undefined) {
    payload.content = updates.content.trim();
  }
  if (updates.options !== undefined) {
    payload.options = updates.options.map((opt) => ({
      label: opt.label,
      text: opt.text.trim(),
    }));
  }
  if (updates.correctAnswer !== undefined) {
    payload.correctAnswer = updates.correctAnswer;
  }
  if (updates.explanation !== undefined) {
    payload.explanation = updates.explanation.trim();
  }

  await updateDoc(questionRef, payload);
  await updateDoc(doc(db, QUESTION_SETS_COLLECTION, setId), {
    updatedAt: serverTimestamp(),
  });
  invalidateQuestionsCache(setId);
};

export const deleteQuestionFromSet = async (
  setId: string,
  questionId: string,
  newTotalQuestions: number
): Promise<void> => {
  await deleteDoc(
    doc(db, QUESTION_SETS_COLLECTION, setId, 'questions', questionId)
  );
  await updateDoc(doc(db, QUESTION_SETS_COLLECTION, setId), {
    totalQuestions: Math.max(0, newTotalQuestions),
    updatedAt: serverTimestamp(),
  });
  invalidateQuestionsCache(setId);
};

export const addQuestionsToSet = async (
  setId: string,
  questions: Omit<Question, 'id' | 'createdAt'>[],
  startOrder: number
): Promise<Question[]> => {
  const created: Question[] = [];

  for (let start = 0; start < questions.length; start += BATCH_LIMIT) {
    const chunk = questions.slice(start, start + BATCH_LIMIT);
    const batch = writeBatch(db);

    chunk.forEach((q, idx) => {
      const qRef = doc(
        collection(db, QUESTION_SETS_COLLECTION, setId, 'questions')
      );
      const order = startOrder + start + idx;
      batch.set(qRef, {
        content: q.content.trim(),
        options: q.options.map((o) => ({ label: o.label, text: o.text.trim() })),
        correctAnswer: q.correctAnswer,
        explanation: q.explanation?.trim() ?? '',
        category: q.category ?? '',
        order,
        createdAt: serverTimestamp(),
      });
      created.push({
        id: qRef.id,
        content: q.content.trim(),
        options: q.options.map((o) => ({ label: o.label, text: o.text.trim() })),
        correctAnswer: q.correctAnswer,
        explanation: q.explanation?.trim() || undefined,
        category: q.category || undefined,
        order,
      });
    });

    await batch.commit();
  }

  await updateDoc(doc(db, QUESTION_SETS_COLLECTION, setId), {
    totalQuestions: startOrder + questions.length,
    updatedAt: serverTimestamp(),
  });
  invalidateQuestionsCache(setId);

  return created;
};

export const updateQuestionSetMeta = async (
  setId: string,
  updates: { name: string; description?: string }
): Promise<void> => {
  await updateDoc(doc(db, QUESTION_SETS_COLLECTION, setId), {
    name: updates.name.trim(),
    description: updates.description?.trim() ?? '',
    updatedAt: serverTimestamp(),
  });
};
