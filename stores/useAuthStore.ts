import { auth, db, USERS_COLLECTION } from "@/lib/firebase";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "@firebase/auth";
import { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } from "@react-native-google-signin/google-signin";
import { deleteDoc, doc } from "firebase/firestore";
import { create } from "zustand";

/** Why a sign-in step failed, for the Account screen to explain. */
export type AuthFailure =
  | "cancelled"
  | "network"
  | "wrongCredentials"
  | "emailInUse"
  | "weakPassword"
  | "rateLimited"
  | "playServices"
  | "notRegistered"
  | "generic";

export interface AccountUser {
  id: string;
  email: string | null;
  /** How the account signs in, which decides how deletion confirms who it is. */
  provider: "google" | "password";
}

interface AuthStore {
  /** "loading" until the stored session has been read. */
  status: "loading" | "signedOut" | "signedIn";
  user: AccountUser | null;
  /** Last successful sync with the cloud, ms since epoch (this session only). */
  lastSyncedAt: number | null;
  /** True while the account is being deleted, so sync does not write the data back. */
  deleting: boolean;

  // Actions. Each resolves to null on success or the reason it failed.
  signInWithGoogle: () => Promise<AuthFailure | null>;
  signInWithPassword: (email: string, password: string) => Promise<AuthFailure | null>;
  createAccount: (email: string, password: string) => Promise<AuthFailure | null>;
  sendPasswordReset: (email: string) => Promise<AuthFailure | null>;
  signOut: () => Promise<void>;
  /** Password accounts pass their password; Google accounts confirm in the Google sheet. */
  deleteAccount: (password?: string) => Promise<AuthFailure | null>;
  /** Sync only. */
  setLastSyncedAt: (time: number) => void;
}

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
/** Google Play services CommonStatusCodes.DEVELOPER_ERROR, which the library passes through as the code. */
const DEVELOPER_ERROR = 10;
let googleConfigured = false;

function configureGoogle() {
  if (googleConfigured) return;
  // The ID token is issued for the Firebase project's web client, which Firebase checks it against.
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
  googleConfigured = true;
}

function errorCode(e: unknown): string {
  return typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "";
}

function fromFirebase(e: unknown): AuthFailure {
  switch (errorCode(e)) {
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
    case "auth/user-mismatch":
      return "wrongCredentials";
    case "auth/email-already-in-use":
      return "emailInUse";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "weakPassword";
    case "auth/too-many-requests":
      return "rateLimited";
    case "auth/network-request-failed":
    case "unavailable":
      return "network";
    default:
      return "generic";
  }
}

/** Opens the Google sheet and returns a Firebase credential, or why it could not. */
async function googleCredential() {
  if (!WEB_CLIENT_ID) return { failure: "generic" as const };
  configureGoogle();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return { failure: "cancelled" as const };
    const token = response.data.idToken;
    if (!token) return { failure: "generic" as const };
    return { credential: GoogleAuthProvider.credential(token) };
  } catch (e) {
    // Kept in release builds: logcat (tag ReactNativeJS) is the only place the real cause shows.
    console.warn("Google sign-in failed:", isErrorWithCode(e) ? `${e.code} ${e.message}` : e);
    if (isErrorWithCode(e)) {
      if (e.code === statusCodes.IN_PROGRESS) return { failure: "cancelled" as const };
      if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return { failure: "playServices" as const };
      // DEVELOPER_ERROR: no Android OAuth client in Google Cloud matches this package and signing SHA-1.
      if (e.code === String(DEVELOPER_ERROR)) return { failure: "notRegistered" as const };
    }
    return { failure: "generic" as const };
  }
}

function toAccountUser(user: User): AccountUser {
  const google = user.providerData.some((p) => p.providerId === GoogleAuthProvider.PROVIDER_ID);
  return { id: user.uid, email: user.email, provider: google ? "google" : "password" };
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: "loading",
  user: null,
  lastSyncedAt: null,
  deleting: false,

  signInWithGoogle: async () => {
    if (!auth) return "generic";
    const result = await googleCredential();
    if (!result.credential) return result.failure;
    try {
      await signInWithCredential(auth, result.credential);
      return null;
    } catch (e) {
      return fromFirebase(e);
    }
  },

  signInWithPassword: async (email, password) => {
    if (!auth) return "generic";
    try {
      await signInWithEmailAndPassword(auth, email, password);
      return null;
    } catch (e) {
      return fromFirebase(e);
    }
  },

  createAccount: async (email, password) => {
    if (!auth) return "generic";
    try {
      await createUserWithEmailAndPassword(auth, email, password);
      return null;
    } catch (e) {
      return fromFirebase(e);
    }
  },

  sendPasswordReset: async (email) => {
    if (!auth) return "generic";
    try {
      await sendPasswordResetEmail(auth, email);
      return null;
    } catch (e) {
      // Firebase does not reveal whether an address has an account; treat unknown ones as sent.
      if (errorCode(e) === "auth/user-not-found") return null;
      return fromFirebase(e);
    }
  },

  signOut: async () => {
    if (!auth) return;
    await firebaseSignOut(auth);
    // So the next Google sign-in offers the account picker again.
    if (googleConfigured) await GoogleSignin.signOut().catch(() => {});
  },

  deleteAccount: async (password) => {
    const user = auth?.currentUser;
    if (!auth || !db || !user) return "generic";
    const account = toAccountUser(user);

    // Firebase only deletes a recently confirmed sign-in, so confirm it first.
    let credential;
    if (account.provider === "google") {
      // Shows the picker again: the person confirms by choosing the same account.
      await GoogleSignin.signOut().catch(() => {});
      const result = await googleCredential();
      if (!result.credential) return result.failure;
      credential = result.credential;
    } else {
      if (!password || !user.email) return "wrongCredentials";
      credential = EmailAuthProvider.credential(user.email, password);
    }

    set({ deleting: true });
    try {
      await reauthenticateWithCredential(user, credential);
      await deleteDoc(doc(db, USERS_COLLECTION, user.uid));
      await deleteUser(user);
    } catch (e) {
      set({ deleting: false });
      return fromFirebase(e);
    }
    set({ deleting: false });
    if (googleConfigured) await GoogleSignin.revokeAccess().catch(() => {});
    return null;
  },

  setLastSyncedAt: (time) => set({ lastSyncedAt: time }),
}));

/** Follows the Firebase session. Call once at startup; returns the unsubscribe. */
export function watchAuth() {
  if (!auth) {
    useAuthStore.setState({ status: "signedOut" });
    return () => {};
  }
  return onAuthStateChanged(auth, (firebaseUser) => {
    const next = firebaseUser ? toAccountUser(firebaseUser) : null;
    const current = useAuthStore.getState().user;
    if (next && current?.id === next.id && current.email === next.email && current.provider === next.provider) return;
    useAuthStore.setState(
      next ? { status: "signedIn", user: next } : { status: "signedOut", user: null, lastSyncedAt: null },
    );
  });
}
