import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';
import type { UserProfile } from '@/types';

const googleProvider = new GoogleAuthProvider();

export const mapFirebaseUser = (user: User): UserProfile => ({
  uid: user.uid,
  displayName: user.displayName,
  email: user.email,
  photoURL: user.photoURL,
});

export const signInWithGoogle = async (): Promise<UserProfile> => {
  const result = await signInWithPopup(auth, googleProvider);
  const profile = mapFirebaseUser(result.user);

  await setDoc(
    doc(db, 'users', profile.uid),
    {
      displayName: profile.displayName ?? '',
      email: profile.email ?? '',
      photoURL: profile.photoURL ?? '',
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return profile;
};

export const signOutUser = async (): Promise<void> => {
  await signOut(auth);
};

export const subscribeToAuthChanges = (
  callback: (user: UserProfile | null) => void
): Unsubscribe => {
  return onAuthStateChanged(auth, (firebaseUser) => {
    callback(firebaseUser ? mapFirebaseUser(firebaseUser) : null);
  });
};
