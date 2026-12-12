import { useSyncExternalStore } from 'react';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore/lite';
import { FIREBASE_CONFIG } from '../firebase-config';
import { hasAnyProgress, mergeProgress } from './merge';
import { emailToNick, nickToEmail, normalizeNick, validateNick } from './nick';
import { getProgress, migrate, resetProgress, setProgress, subscribeProgress, type ProgressState } from './progress';

/**
 * Konto = nick + hasło (Firebase Auth), postęp = jeden dokument users/{uid} w Firestore.
 * Na urządzeniu postęp dalej żyje w localStorage (działa offline i od razu), a konto
 * jest jego kopią: po zalogowaniu łączymy oba zapisy (mergeProgress), potem każda zmiana
 * wysyła się z opóźnieniem kilku sekund i natychmiast przy zamknięciu/ukryciu karty.
 * Firebase ładujemy dynamicznie — kto nie używa konta, nie pobiera jego kodu.
 */

export type SyncState = 'idle' | 'saving' | 'saved' | 'error' | 'offline';

export interface AccountState {
  /** off = konta nie są skonfigurowane w tej wersji aplikacji */
  status: 'off' | 'loading' | 'signed-out' | 'signed-in';
  nick?: string;
  sync: SyncState;
}

const PUSH_DELAY_MS = 4000;

let account: AccountState = { status: FIREBASE_CONFIG ? 'loading' : 'off', sync: 'idle' };
const listeners = new Set<() => void>();
function set(patch: Partial<AccountState>) {
  account = { ...account, ...patch };
  listeners.forEach((l) => l());
}

export function useAccount(): AccountState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => account,
  );
}

interface Fb {
  auth: Auth;
  db: Firestore;
  authMod: typeof import('firebase/auth');
  fsMod: typeof import('firebase/firestore/lite');
}
let fbPromise: Promise<Fb> | null = null;

function firebase(): Promise<Fb> {
  if (!FIREBASE_CONFIG) return Promise.reject(new Error('Konta są wyłączone'));
  fbPromise ??= (async () => {
    const [{ initializeApp }, authMod, fsMod] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore/lite'),
    ]);
    const app = initializeApp(FIREBASE_CONFIG!);
    const auth = authMod.initializeAuth(app, {
      persistence: [authMod.indexedDBLocalPersistence, authMod.browserLocalPersistence],
    });
    return { auth, db: fsMod.getFirestore(app), authMod, fsMod };
  })();
  return fbPromise;
}

// ---------- synchronizacja ----------

let uid: string | null = null;
let applyingRemote = false;
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let unsubscribeLocal: (() => void) | undefined;

const userDoc = (fb: Fb, id: string) => fb.fsMod.doc(fb.db, 'users', id);

function parseRemote(data: unknown): ProgressState | null {
  if (typeof data !== 'string') return null;
  try {
    return migrate(JSON.parse(data));
  } catch {
    return null;
  }
}

/** Czyta zapis z konta, łączy z lokalnym i zapisuje oba (w transakcji — dwa urządzenia naraz się nie nadpiszą). */
async function syncNow(): Promise<void> {
  if (!uid) return;
  const id = uid;
  clearTimeout(pushTimer);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    set({ sync: 'offline' });
    return;
  }
  set({ sync: 'saving' });
  try {
    const fb = await firebase();
    const merged = await fb.fsMod.runTransaction(fb.db, async (tx) => {
      const snap = await tx.get(userDoc(fb, id));
      const remote = snap.exists() ? parseRemote(snap.get('data')) : null;
      const next = remote ? mergeProgress(getProgress(), remote) : getProgress();
      tx.set(userDoc(fb, id), { nick: account.nick ?? '', data: JSON.stringify(next), updatedAt: fb.fsMod.serverTimestamp() });
      return next;
    });
    if (uid !== id) return; // w międzyczasie wylogowano
    applyingRemote = true;
    setProgress(mergeProgress(getProgress(), merged)); // zmiany zrobione w trakcie wysyłki zostają
    applyingRemote = false;
    set({ sync: 'saved' });
  } catch {
    set({ sync: 'error' });
  }
}

function schedulePush() {
  if (applyingRemote || !uid) return;
  clearTimeout(pushTimer);
  set({ sync: 'idle' });
  pushTimer = setTimeout(() => void syncNow(), PUSH_DELAY_MS);
}

function flushOnHide() {
  if (document.visibilityState === 'hidden' && account.sync === 'idle' && pushTimer) void syncNow();
}

function startSync(user: User) {
  uid = user.uid;
  set({ status: 'signed-in', nick: emailToNick(user.email) });
  unsubscribeLocal?.();
  unsubscribeLocal = subscribeProgress(schedulePush);
  document.addEventListener('visibilitychange', flushOnHide);
  window.addEventListener('online', schedulePush);
  void syncNow();
}

function stopSync() {
  uid = null;
  clearTimeout(pushTimer);
  pushTimer = undefined;
  unsubscribeLocal?.();
  unsubscribeLocal = undefined;
  document.removeEventListener('visibilitychange', flushOnHide);
  window.removeEventListener('online', schedulePush);
}

/** Wywoływane raz przy starcie aplikacji: odtwarza zalogowanie z poprzedniej wizyty. */
export function initAccount() {
  if (!FIREBASE_CONFIG) return;
  firebase()
    .then((fb) =>
      fb.authMod.onAuthStateChanged(fb.auth, (user) => {
        if (user) {
          if (user.uid !== uid) startSync(user);
        } else {
          stopSync();
          set({ status: 'signed-out', nick: undefined, sync: 'idle' });
        }
      }),
    )
    .catch(() => set({ status: 'signed-out', sync: 'error' }));
}

// ---------- akcje z ekranu konta ----------

const AUTH_ERRORS: Record<string, string> = {
  'auth/email-already-in-use': 'Ten nick jest już zajęty.',
  'auth/invalid-credential': 'Zły nick albo hasło.',
  'auth/wrong-password': 'Zły nick albo hasło.',
  'auth/user-not-found': 'Zły nick albo hasło.',
  'auth/weak-password': 'Hasło musi mieć co najmniej 6 znaków.',
  'auth/too-many-requests': 'Za dużo prób. Odczekaj chwilę i spróbuj ponownie.',
  'auth/network-request-failed': 'Brak połączenia z internetem.',
  'auth/requires-recent-login': 'Ze względów bezpieczeństwa wyloguj się, zaloguj ponownie i powtórz.',
};

function message(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  return AUTH_ERRORS[code] ?? 'Coś poszło nie tak. Spróbuj ponownie.';
}

export type AuthResult = { ok: true } | { ok: false; error: string };

export async function signUp(nick: string, password: string): Promise<AuthResult> {
  const bad = validateNick(nick);
  if (bad) return { ok: false, error: bad };
  if (password.length < 6) return { ok: false, error: AUTH_ERRORS['auth/weak-password'] };
  try {
    const fb = await firebase();
    set({ nick: normalizeNick(nick) });
    await fb.authMod.createUserWithEmailAndPassword(fb.auth, nickToEmail(nick), password);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function signIn(nick: string, password: string): Promise<AuthResult> {
  if (validateNick(nick)) return { ok: false, error: AUTH_ERRORS['auth/invalid-credential'] };
  try {
    const fb = await firebase();
    await fb.authMod.signInWithEmailAndPassword(fb.auth, nickToEmail(nick), password);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

/**
 * Wylogowanie: najpierw dosyłamy zmiany, potem czyścimy urządzenie (np. wspólny komputer).
 * Bez internetu nie wylogowujemy po cichu — niewysłana nauka by przepadła; `force` to świadoma decyzja.
 */
export async function signOut(force = false): Promise<AuthResult> {
  await syncNow();
  if (account.sync !== 'saved' && !force) {
    return { ok: false, error: 'Nie udało się zapisać ostatnich postępów na koncie (brak internetu?).' };
  }
  const fb = await firebase();
  stopSync();
  await fb.authMod.signOut(fb.auth);
  resetProgress();
  return { ok: true };
}

/** Usuwa konto i zapis w chmurze. Postęp na tym urządzeniu zostaje. */
export async function deleteAccount(): Promise<AuthResult> {
  try {
    const fb = await firebase();
    const user = fb.auth.currentUser;
    if (!user) return { ok: false, error: 'Nie jesteś zalogowany.' };
    stopSync();
    await fb.fsMod.deleteDoc(userDoc(fb, user.uid));
    await fb.authMod.deleteUser(user);
    return { ok: true };
  } catch (e) {
    if (fbPromise && uid === null) {
      const fb = await firebase();
      if (fb.auth.currentUser) startSync(fb.auth.currentUser);
    }
    return { ok: false, error: message(e) };
  }
}

/** Czy na urządzeniu jest nauka, której jeszcze nie ma na koncie (do zachęty „załóż konto”). */
export const hasLocalProgress = () => hasAnyProgress(getProgress());
