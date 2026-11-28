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

export const getQuestionsBySetId = async (setId: string): Promise<Question[]> => {
  const q = query(
    collection(db, QUESTION_SETS_COLLECTION, setId, 'questions'),
    orderBy('order', 'asc')
  );
  const snapshot = await getDocs(q);

  return snapshot.docs.map((docSnap) => {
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
};

export const deleteQuestionSet = async (setId: string): Promise<void> => {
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
