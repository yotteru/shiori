import { useState } from 'react';
import { changePassword, checkConfirm, checkNewPassword, MIN_PASSWORD_LENGTH, type AuthClient } from '../lib/account';
import { supabase } from '../lib/supabase';

// ログインのパスワードを変える画面（2026-11-28）。
// iPad のホーム画面アプリでは、文字欄とパスワード欄が同じ画面にあると入力欄をタップした瞬間に落ちる（Login.tsx と同じ事情）。
// そのため設定の中には置かず、この画面だけに切り替える。1画面にパスワード欄は1つだけ・form は使わない
type Step = 'next' | 'again' | 'done';

/**
 * recovery：パスワードを決め直すメールのリンクから Safari で開いたとき（2026-11-28）。
 * 決め直したら Safari 側のログインは切り、ホーム画面のしおりで新しいパスワードでログインしてもらう
 */
export function PasswordChange({ onClose, recovery = false }: { onClose: () => void; recovery?: boolean }) {
  const [step, setStep] = useState<Step>('next');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [relogin, setRelogin] = useState(false);

  const go = async () => {
    setError('');
    if (step === 'next') {
      const msg = checkNewPassword(next);
      if (msg) setError(msg);
      else setStep('again');
    } else if (step === 'again') {
      const msg = checkConfirm(next, again);
      if (msg) {
        setError(msg);
        setAgain('');
        return;
      }
      if (!supabase || busy) return;
      setBusy(true);
      const r = await changePassword(supabase as unknown as AuthClient, next);
      setBusy(false);
      if (r.ok) {
        if (recovery) void supabase.auth.signOut({ scope: 'local' });
        setStep('done');
        setNext('');
        setAgain('');
        return;
      }
      setError(r.message);
      setRelogin(!!r.relogin);
      setNext('');
      setAgain('');
      setStep('next');
    }
  };

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) void go();
  };

  const field =
    step === 'next'
      ? { label: '新しいパスワード', value: next, set: setNext, note: `${MIN_PASSWORD_LENGTH}文字以上。` }
      : { label: '新しいパスワード（もう一度）', value: again, set: setAgain, note: '打ち間違いがないか確かめます。' };
  const n = step === 'next' ? 1 : 2;

  return (
    <>
      <div className="head">
        <h1 className="title">{recovery ? '新しいパスワードを決める' : 'パスワードを変える'}</h1>
        {step !== 'done' && <span className="sub">{n} / 2</span>}
      </div>
      {step === 'done' ? (
        <div className="card">
          <span className="label">{recovery ? '新しいパスワードにしました' : 'パスワードを変えました'}</span>
          <span className="sub">
            {recovery
              ? 'この画面（Safari）は閉じて、ホーム画面の「しおり」を開き、新しいパスワードでログインしてください。データは端末の中に残っています。同期の合言葉は変わっていません。'
              : 'この端末はこのまま使えます。ほかの端末もログインしたままで、次にログインするときから新しいパスワードを使います。同期の合言葉は変わっていません。'}
          </span>
          {!recovery && (
            <button className="btn-primary" type="button" onClick={onClose}>
              設定に戻る
            </button>
          )}
        </div>
      ) : (
        <div key={step} className="card" onKeyDown={onEnter}>
          <label className="field">
            <span>{field.label}</span>
            <input
              className="input"
              type="password"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              value={field.value}
              onChange={(e) => field.set(e.target.value)}
            />
            <span className="small muted">{field.note}</span>
          </label>
          {error && (
            <p className="error" role="alert" style={{ overflowWrap: 'anywhere' }}>
              {error}
            </p>
          )}
          {relogin && !recovery && (
            // この端末だけログアウトして、ログイン画面へ（ログインし直したら、またここから変えられる）
            <button className="btn" type="button" onClick={() => void supabase?.auth.signOut({ scope: 'local' })}>
              ログインし直す
            </button>
          )}
          <button className="btn-primary" type="button" disabled={busy || !field.value} onClick={() => void go()}>
            {step === 'again' ? (busy ? '変えています…' : 'パスワードを変える') : '次へ'}
          </button>
          {!recovery && (
            <button className="btn-ghost" type="button" onClick={onClose}>
              やめる
            </button>
          )}
        </div>
      )}
      <span className="small muted">同期の合言葉（暗号化に使うもの）とは別です。ここで変えても、データや合言葉には影響しません。</span>
    </>
  );
}
