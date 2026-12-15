import AsyncStorage from "@react-native-async-storage/async-storage";
import { getReactNativePersistence, initializeAuth, type Auth } from "@firebase/auth";
import { initializeApp } from "firebase/app";
import { initializeFirestore, type Firestore } from "firebase/firestore";

/**
 * Firebase for optional sign-in and sync. Null unless the build sets the
 * EXPO_PUBLIC_FIREBASE_* variables, so forked and keyless builds run without
 * accounts (the Account row is hidden). These values identify the project;
 * they are not secrets. Access is guarded by Firestore security rules
 * (firestore.rules).
 */
const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const enabled = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
const app = enabled ? initializeApp(config) : null;

export const auth: Auth | null = app
  ? initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })
  : null;

/** Long polling: React Native has no streaming fetch, which Firestore's default transport wants. */
export const db: Firestore | null = app ? initializeFirestore(app, { experimentalForceLongPolling: true }) : null;

export const accountsEnabled = auth !== null && db !== null;

/** Firestore collection holding one document per signed-in user, keyed by uid. */
export const USERS_COLLECTION = "users";
