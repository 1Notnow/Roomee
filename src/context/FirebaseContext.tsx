import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider, testConnection } from '../firebase.ts';
import { syncUserProfileToFirestore } from '../services/firestoreSyncService.ts';

interface FirebaseContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  connectionOk: boolean | null;
  signInWithGoogle: (roleHint?: string) => Promise<{ user: User; idToken: string }>;
  signOutFirebase: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | undefined>(undefined);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [connectionOk, setConnectionOk] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    testConnection()
      .then((ok) => {
        if (active) setConnectionOk(ok);
      })
      .catch(() => {
        if (active) setConnectionOk(false);
      });

    const unsub = onAuthStateChanged(auth, (user) => {
      if (!active) return;
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void syncUserProfileToFirestore({
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'Roomee Member',
          email: user.email || '',
          photoUrl: user.photoURL,
        }).catch(() => {
          // Non-fatal background sync guard; errors logged in handleFirestoreError
        });
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const signInWithGoogle = useCallback(async (roleHint?: string) => {
    setIsSigningIn(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const user = credential.user;
      const idToken = await user.getIdToken();
      try {
        await syncUserProfileToFirestore({
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'Roomee Member',
          email: user.email || '',
          role: roleHint,
          photoUrl: user.photoURL,
        });
      } catch {
        // Do not block auth if Firestore sync hits quota or offline state
      }
      return { user, idToken };
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutFirebase = useCallback(async () => {
    await signOut(auth);
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        firebaseUser,
        authReady,
        isSigningIn,
        connectionOk,
        signInWithGoogle,
        signOutFirebase,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return ctx;
}
