import {
  addDoc,
  collection,
  getDoc,
  getDocs,
  doc,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import type { QuizAnswer, QuizSession } from '@/types';

const QUIZ_SESSIONS_COLLECTION = 'quizSessions';

export interface SaveQuizSessionInput {
  userId: string;
  setId: string;
  setName: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  duration: number;
  answers: QuizAnswer[];
}

export const saveQuizSession = async (
  input: SaveQuizSessionInput
): Promise<string> => {
  const docRef = await addDoc(collection(db, QUIZ_SESSIONS_COLLECTION), {
    ...input,
    completedAt: serverTimestamp(),
  });
  return docRef.id;
};

export const getQuizSessionsByUser = async (
  userId: string,
  maxLimit = 50
): Promise<QuizSession[]> => {
  const q = query(
    collection(db, QUIZ_SESSIONS_COLLECTION),
    where('userId', '==', userId),
    orderBy('completedAt', 'desc'),
    limit(maxLimit)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      userId: String(data.userId ?? ''),
      setId: String(data.setId ?? ''),
      setName: String(data.setName ?? ''),
      score: Number(data.score ?? 0),
      totalQuestions: Number(data.totalQuestions ?? 0),
      percentage: Number(data.percentage ?? 0),
      duration: Number(data.duration ?? 0),
      answers: Array.isArray(data.answers) ? (data.answers as QuizAnswer[]) : [],
      completedAt: data.completedAt as Timestamp,
    };
  });
};

export const getQuizSessionsBySet = async (
  userId: string,
  setId: string,
  maxLimit = 30
): Promise<QuizSession[]> => {
  const q = query(
    collection(db, QUIZ_SESSIONS_COLLECTION),
    where('userId', '==', userId),
    where('setId', '==', setId),
    orderBy('completedAt', 'desc'),
    limit(maxLimit)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      userId: String(data.userId ?? ''),
      setId: String(data.setId ?? ''),
      setName: String(data.setName ?? ''),
      score: Number(data.score ?? 0),
      totalQuestions: Number(data.totalQuestions ?? 0),
      percentage: Number(data.percentage ?? 0),
      duration: Number(data.duration ?? 0),
      answers: Array.isArray(data.answers) ? (data.answers as QuizAnswer[]) : [],
      completedAt: data.completedAt as Timestamp,
    };
  });
};

export const getQuizSessionById = async (
  sessionId: string
): Promise<QuizSession | null> => {
  const docSnap = await getDoc(doc(db, QUIZ_SESSIONS_COLLECTION, sessionId));
  if (!docSnap.exists()) return null;

  const data = docSnap.data();
  return {
    id: docSnap.id,
    userId: String(data.userId ?? ''),
    setId: String(data.setId ?? ''),
    setName: String(data.setName ?? ''),
    score: Number(data.score ?? 0),
    totalQuestions: Number(data.totalQuestions ?? 0),
    percentage: Number(data.percentage ?? 0),
    duration: Number(data.duration ?? 0),
    answers: Array.isArray(data.answers) ? (data.answers as QuizAnswer[]) : [],
    completedAt: data.completedAt as Timestamp,
  };
};
