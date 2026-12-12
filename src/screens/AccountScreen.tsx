import { useState, type FormEvent } from 'react';
import { CircleUser, CloudCheck, CloudOff, LoaderCircle, LogOut, RefreshCw } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { deleteAccount, signIn, signOut, signUp, useAccount, type SyncState } from '../lib/account';

const SYNC_LABEL: Record<SyncState, string> = {
  idle: 'Zmiany czekają na zapis…',
  saving: 'Zapisuję na koncie…',
  saved: 'Postęp zapisany na koncie',
  error: 'Nie udało się zapisać. Spróbujemy ponownie',
  offline: 'Brak internetu. Zapiszemy, gdy wróci',
};

export function SyncBadge({ sync }: { sync: SyncState }) {
  const Icon = sync === 'saved' ? CloudCheck : sync === 'saving' ? LoaderCircle : sync === 'idle' ? RefreshCw : CloudOff;
  return (
    <span className="sync-state" role="status">
      <Icon aria-hidden size={18} strokeWidth={2.5} />
      {SYNC_LABEL[sync]}
    </span>
  );
}

export function AccountScreen() {
  const acc = useAccount();

  return (
    <main className="page">
      <BackLink to="/" label="Start" />
      <h1 className="page-title page-title--icon">
        <span className="icon-tile">
          <CircleUser aria-hidden size={26} strokeWidth={2.25} />
        </span>
        Konto
      </h1>
      {acc.status === 'off' && <p className="muted">Konta nie są jeszcze włączone w tej wersji. Postęp zapisuje się na tym urządzeniu.</p>}
      {acc.status === 'loading' && <p className="muted">Ładowanie…</p>}
      {acc.status === 'signed-out' && <AuthForm />}
      {acc.status === 'signed-in' && <SignedIn nick={acc.nick ?? ''} sync={acc.sync} />}
    </main>
  );
}

function AuthForm() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [nick, setNick] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await (mode === 'in' ? signIn(nick, password) : signUp(nick, password));
    setBusy(false);
    if (!r.ok) setError(r.error);
  }

  return (
    <form className="auth-card" onSubmit={submit} noValidate>
      <div className="tabs" role="tablist" aria-label="Logowanie lub rejestracja">
        <button type="button" role="tab" className="tab" aria-selected={mode === 'in'} onClick={() => setMode('in')}>
          Zaloguj się
        </button>
        <button type="button" role="tab" className="tab" aria-selected={mode === 'up'} onClick={() => setMode('up')}>
          Załóż konto
        </button>
      </div>
      <p className="muted">
        {mode === 'in'
          ? 'Twój postęp wróci na każdym urządzeniu, na którym się zalogujesz.'
          : 'Postęp z tego urządzenia trafi na nowe konto. Nie podajesz maila, więc zapamiętaj hasło, bo nie da się go zresetować.'}
      </p>
      <div className="field">
        <label htmlFor="nick">Nick</label>
        <input id="nick" autoComplete="username" autoCapitalize="none" spellCheck={false} value={nick} onChange={(e) => setNick(e.target.value)} required />
        {mode === 'up' && <span className="field__hint">3–20 znaków: litery bez polskich znaków, cyfry, . _ -</span>}
      </div>
      <div className="field">
        <label htmlFor="password">Hasło</label>
        <input
          id="password"
          type="password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {mode === 'up' && <span className="field__hint">Co najmniej 6 znaków.</span>}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn--primary btn--block" disabled={busy || !nick || !password}>
        {busy ? 'Chwileczkę…' : mode === 'in' ? 'Zaloguj się' : 'Załóż konto'}
      </button>
    </form>
  );
}

function SignedIn({ nick, sync }: { nick: string; sync: SyncState }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    let r = await signOut();
    if (!r.ok && window.confirm(`${r.error} Wylogować mimo to? Niezapisane postępy z tego urządzenia przepadną.`)) {
      r = await signOut(true);
    }
    setBusy(false);
    setError(r.ok ? null : r.error);
  }

  async function remove() {
    if (!window.confirm(`Usunąć konto „${nick}” razem z postępem zapisanym w chmurze? Tego nie da się cofnąć.`)) return;
    setBusy(true);
    const r = await deleteAccount();
    setBusy(false);
    setError(r.ok ? null : r.error);
  }

  return (
    <div className="auth-card">
      <p>
        Zalogowano jako <strong>{nick}</strong>
      </p>
      <SyncBadge sync={sync} />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="button" className="btn btn--ghost" onClick={logout} disabled={busy}>
          <LogOut aria-hidden size={18} strokeWidth={2.5} /> Wyloguj
        </button>
        <button type="button" className="btn btn--danger" onClick={remove} disabled={busy}>
          Usuń konto
        </button>
      </div>
    </div>
  );
}
