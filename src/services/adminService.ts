import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '@/services/firebase';
import { deleteQuestionSet } from '@/services/questionService';
import type { QuizAnswer, QuizSession, UserProfile } from '@/types';

const USERS_COLLECTION = 'users';
const QUESTION_SETS_COLLECTION = 'questionSets';
const QUIZ_SESSIONS_COLLECTION = 'quizSessions';
const BATCH_LIMIT = 450;

export const getAllUsers = async (): Promise<UserProfile[]> => {
  const snapshot = await getDocs(collection(db, USERS_COLLECTION));
  const users = snapshot.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      uid: docSnap.id,
      displayName: data.displayName ? String(data.displayName) : docSnap.id,
      email: data.email ? String(data.email) : null,
      photoURL: data.photoURL ? String(data.photoURL) : null,
      role: data.role === 'admin' ? ('admin' as const) : ('user' as const),
      createdAt: data.createdAt as Timestamp | undefined,
      updatedAt: data.updatedAt as Timestamp | undefined,
    };
  });

  return users.sort((a, b) => {
    const tA = a.updatedAt?.toMillis() ?? 0;
    const tB = b.updatedAt?.toMillis() ?? 0;
    return tB - tA;
  });
};

/**
 * Chuyển toàn bộ bộ đề và lịch sử làm bài sang tài khoản khác.
 * Chạy lại an toàn nếu bị gián đoạn: mỗi lần chỉ lấy những bản ghi còn thuộc UID cũ.
 */
export const transferUserData = async (
  fromUid: string,
  toUid: string
): Promise<{ sets: number; sessions: number }> => {
  const [setsSnap, sessionsSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, QUESTION_SETS_COLLECTION),
        where('ownerId', '==', fromUid)
      )
    ),
    getDocs(
      query(
        collection(db, QUIZ_SESSIONS_COLLECTION),
        where('userId', '==', fromUid)
      )
    ),
  ]);

  const updates = [
    ...setsSnap.docs.map((d) => ({ ref: d.ref, data: { ownerId: toUid } })),
    ...sessionsSnap.docs.map((d) => ({ ref: d.ref, data: { userId: toUid } })),
  ];

  for (let start = 0; start < updates.length; start += BATCH_LIMIT) {
    const batch = writeBatch(db);
    updates
      .slice(start, start + BATCH_LIMIT)
      .forEach(({ ref, data }) => batch.update(ref, data));
    await batch.commit();
  }

  return { sets: setsSnap.size, sessions: sessionsSnap.size };
};

export const updateUserProfileByAdmin = async (
  uid: string,
  updates: { displayName: string; role?: 'admin' | 'user' }
): Promise<void> => {
  const payload: {
    displayName: string;
    role?: 'admin' | 'user';
    updatedAt: ReturnType<typeof serverTimestamp>;
  } = {
    displayName: updates.displayName.trim(),
    updatedAt: serverTimestamp(),
  };
  if (updates.role) {
    payload.role = updates.role;
  }

  await setDoc(doc(db, USERS_COLLECTION, uid), payload, { merge: true });
};

export const deleteUserByAdmin = async (
  uid: string,
  deleteTheirSets: boolean
): Promise<void> => {
  if (deleteTheirSets) {
    const setsSnap = await getDocs(
      query(
        collection(db, QUESTION_SETS_COLLECTION),
        where('ownerId', '==', uid)
      )
    );
    for (const setDocItem of setsSnap.docs) {
      await deleteQuestionSet(setDocItem.id);
    }
  }

  await deleteDoc(doc(db, USERS_COLLECTION, uid));
};

export const reassignQuestionSetOwner = async (
  setId: string,
  newOwnerId: string
): Promise<void> => {
  await updateDoc(doc(db, QUESTION_SETS_COLLECTION, setId), {
    ownerId: newOwnerId.trim(),
    updatedAt: serverTimestamp(),
  });
};

export const getRecentQuizSessions = async (
  maxLimit = 100
): Promise<QuizSession[]> => {
  const q = query(
    collection(db, QUIZ_SESSIONS_COLLECTION),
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

export const deleteQuizSessionByAdmin = async (
  sessionId: string
): Promise<void> => {
  await deleteDoc(doc(db, QUIZ_SESSIONS_COLLECTION, sessionId));
};
