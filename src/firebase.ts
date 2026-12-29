import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  inMemoryPersistence,
  initializeAuth,
  signInWithPopup,
  type Auth,
  type UserCredential,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createAuthInstance(): Auth {
  if (typeof window === 'undefined') {
    return getAuth(app);
  }
  try {
    return initializeAuth(app, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = createAuthInstance();
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGooglePopup(): Promise<UserCredential> {
  return signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
}

export function mapFirebaseAuthError(err: unknown): {
  code: string;
  message: string;
  suggestNewTab: boolean;
} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : 'auth/unknown';
  const rawMessage = err instanceof Error ? err.message : String(err);

  console.error('Firebase Auth error:', { code, message: rawMessage });

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'Sign-in popup was closed before completing. Click Continue with Google to try again.',
        suggestNewTab: false,
      };
    case 'auth/popup-blocked':
      return {
        code,
        message:
          'Your browser blocked the Google sign-in popup. Allow popups for this site or open DataMind AI in a new tab.',
        suggestNewTab: true,
      };
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return {
        code,
        message: `Sign-in is not authorized on "${host}" (${code}). Open the official preview URL or add this domain under Firebase Authentication → Authorized domains.`,
        suggestNewTab: true,
      };
    }
    case 'auth/web-storage-unsupported':
      return {
        code,
        message:
          'Browser storage or third-party cookies are blocked in this embedded frame. Enable cookies or open DataMind AI in a new tab to sign in.',
        suggestNewTab: true,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Google Sign-In is disabled in Firebase Authentication for this project (auth/operation-not-allowed). Enable Google provider in the Firebase Console.',
        suggestNewTab: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message:
          'Network error contacting Google Authentication (auth/network-request-failed). Check your connection or disable extensions blocking googleapis.com.',
        suggestNewTab: false,
      };
    case 'auth/user-disabled':
      return {
        code,
        message: 'This Google account has been disabled for this application (auth/user-disabled).',
        suggestNewTab: false,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message:
          'An account already exists with this email using a different sign-in method (auth/account-exists-with-different-credential).',
        suggestNewTab: false,
      };
    case 'auth/internal-error':
      return {
        code,
        message:
          'Google sign-in encountered an internal browser/frame error (auth/internal-error). Try opening DataMind AI directly in a new tab and signing in again.',
        suggestNewTab: true,
      };
    default:
      return {
        code,
        message: `Google sign-in failed (${code}). ${rawMessage.replace(/^Firebase:\s*/i, '')}`,
        suggestNewTab: true,
      };
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}
