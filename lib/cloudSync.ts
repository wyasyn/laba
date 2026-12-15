import { CACHE_KEYS } from "@/lib/constants";
import { db, USERS_COLLECTION } from "@/lib/firebase";
import { mergeFirstSync, parseRemote, type SyncedData } from "@/lib/syncMerge";
import { useAuthStore } from "@/stores/useAuthStore";
import { useFavouritesStore } from "@/stores/useFavouritesStore";
import { useNetworkStore } from "@/stores/useNetworkStore";
import { useRecentsStore } from "@/stores/useRecentsStore";
import { useTasteStore } from "@/stores/useTasteStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, getDocFromServer, serverTimestamp, setDoc, type Timestamp } from "firebase/firestore";
import { AppState } from "react-native";

/** Coalesce a burst of local changes into one upload. */
const PUSH_DELAY_MS = 10_000;

/** Survives restarts so offline changes are not overwritten by an older cloud copy. */
interface SyncMeta {
  /** Account this device last synced with; a different one means a first sync. */
  userId: string;
  /** Server time of the cloud copy this device last saw or wrote. */
  remoteUpdatedAt: string | null;
  /** Local changes not yet uploaded. */
  dirty: boolean;
}

function readLocal(): SyncedData {
  return {
    favourites: useFavouritesStore.getState().ids,
    recents: useRecentsStore.getState().ids,
    taste: useTasteStore.getState().profile,
  };
}

async function loadMeta(): Promise<SyncMeta | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEYS.SYNC_META);
    return raw ? (JSON.parse(raw) as SyncMeta) : null;
  } catch {
    return null;
  }
}

function saveMeta(meta: SyncMeta | null) {
  const write = meta
    ? AsyncStorage.setItem(CACHE_KEYS.SYNC_META, JSON.stringify(meta))
    : AsyncStorage.removeItem(CACHE_KEYS.SYNC_META);
  write.catch(() => {});
}

/** The server's write time as an ISO string, or null for a missing or pending one. */
function updatedAtOf(data: { updatedAt?: unknown } | undefined): string | null {
  const ts = data?.updatedAt as Timestamp | null | undefined;
  return ts && typeof ts.toDate === "function" ? ts.toDate().toISOString() : null;
}

/** Resolves once the local stores have read their saved data. */
function whenHydrated() {
  const ready = () =>
    useFavouritesStore.getState().isLoaded && useRecentsStore.getState().isLoaded && useTasteStore.getState().isLoaded;
  if (ready()) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const unsubs = [useFavouritesStore, useRecentsStore, useTasteStore].map((store) =>
      (store.subscribe as (fn: () => void) => () => void)(() => {
        if (!ready()) return;
        unsubs.forEach((u) => u());
        resolve();
      }),
    );
  });
}

/**
 * Keeps favourites, recents and the taste profile in step with the signed-in
 * account. The first sign-in on a device merges both sides; after that the
 * latest change wins: local edits are uploaded (before any download), and a
 * newer cloud copy replaces the local one when the app starts or returns to
 * the foreground. Signing out keeps the data on the device.
 * Call once at startup; returns the unsubscribe.
 */
export function watchCloudSync() {
  const firestore = db;
  if (!firestore) return () => {};
  const userDoc = (id: string) => doc(firestore, USERS_COLLECTION, id);

  let meta: SyncMeta | null = null;
  let userId: string | null = null;
  let applying = false;
  let busy: Promise<void> = Promise.resolve();
  let pushTimer: ReturnType<typeof setTimeout> | null = null;

  /** Runs sync steps one at a time so a push and a pull never interleave. */
  const queue = (step: () => Promise<void>) => {
    busy = busy.then(step).catch(() => {});
    return busy;
  };

  const apply = (data: SyncedData) => {
    applying = true;
    useFavouritesStore.getState().replace(data.favourites);
    useRecentsStore.getState().replace(data.recents);
    useTasteStore.getState().replace(data.taste);
    applying = false;
  };

  const synced = (id: string, remoteUpdatedAt: string | null, dirty: boolean) => {
    meta = { userId: id, remoteUpdatedAt, dirty };
    saveMeta(meta);
    if (!dirty) useAuthStore.getState().setLastSyncedAt(Date.now());
  };

  const push = async () => {
    const id = userId;
    if (!id || !meta?.dirty || !useNetworkStore.getState().isOnline) return;
    if (useAuthStore.getState().deleting) return;
    const { favourites, recents, taste } = readLocal();
    // Stays dirty if a step throws; retried later.
    await setDoc(userDoc(id), { favourites, recents, taste, updatedAt: serverTimestamp() });
    // Read back the server's clock, which decides which copy is newer.
    const written = await getDocFromServer(userDoc(id));
    if (id !== userId) return;
    synced(id, updatedAtOf(written.data()), false);
  };

  const pull = async (first: boolean) => {
    const id = userId;
    if (!id) return;
    const snapshot = await getDocFromServer(userDoc(id));
    if (id !== userId) return;
    const data = snapshot.exists() ? snapshot.data() : undefined;
    const remoteUpdatedAt = updatedAtOf(data);

    if (first) {
      apply(data ? mergeFirstSync(readLocal(), parseRemote(data)) : readLocal());
      synced(id, remoteUpdatedAt, true);
      await push();
      return;
    }
    const newer =
      data &&
      remoteUpdatedAt &&
      (!meta?.remoteUpdatedAt || Date.parse(remoteUpdatedAt) > Date.parse(meta.remoteUpdatedAt));
    if (newer) {
      apply(parseRemote(data));
      synced(id, remoteUpdatedAt, false);
    } else {
      useAuthStore.getState().setLastSyncedAt(Date.now());
    }
  };

  /** Uploads pending changes first, so they are never replaced by an older cloud copy. */
  const refresh = () =>
    queue(async () => {
      if (!userId) return;
      if (meta?.dirty) await push();
      if (!meta?.dirty) await pull(false);
    });

  const start = (id: string) =>
    queue(async () => {
      await whenHydrated();
      userId = id;
      meta = await loadMeta();
      if (meta?.userId === id) {
        if (meta.dirty) await push();
        if (!meta.dirty) await pull(false);
      } else {
        await pull(true);
      }
    });

  const stop = () => {
    userId = null;
    meta = null;
    saveMeta(null);
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = null;
  };

  const onLocalChange = () => {
    if (applying || !userId || !meta) return;
    if (!meta.dirty) {
      meta = { ...meta, dirty: true };
      saveMeta(meta);
    }
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushTimer = null;
      void queue(push);
    }, PUSH_DELAY_MS);
  };

  const unsubscribers = [
    useAuthStore.subscribe((s, prev) => {
      const next = s.user?.id ?? null;
      if (next === (prev.user?.id ?? null)) return;
      if (next) void start(next);
      else if (prev.status === "signedIn") stop();
    }),
    useFavouritesStore.subscribe((s, prev) => s.ids !== prev.ids && onLocalChange()),
    useRecentsStore.subscribe((s, prev) => s.ids !== prev.ids && onLocalChange()),
    useTasteStore.subscribe((s, prev) => s.profile !== prev.profile && onLocalChange()),
    useNetworkStore.subscribe((s, prev) => s.isOnline && !prev.isOnline && void refresh()),
  ];
  const appState = AppState.addEventListener("change", (state) => {
    if (state === "active") void refresh();
    else if (meta?.dirty) void queue(push);
  });

  const current = useAuthStore.getState().user;
  if (current) void start(current.id);

  return () => {
    unsubscribers.forEach((u) => u());
    appState.remove();
    if (pushTimer) clearTimeout(pushTimer);
  };
}
