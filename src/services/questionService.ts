import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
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
