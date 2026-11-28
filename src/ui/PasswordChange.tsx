import { useState } from 'react';
import { changePassword, checkConfirm, checkNewPassword, MIN_PASSWORD_LENGTH, type AuthClient } from '../lib/account';
import { supabase } from '../lib/supabase';

// ログインのパスワードを変える画面（2026-11-28）。
// iPad のホーム画面アプリでは、文字欄とパスワード欄が同じ画面にあると入力欄をタップした瞬間に落ちる（Login.tsx と同じ事情）。
// そのため設定の中には置かず、この画面だけに切り替える。1画面にパスワード欄は1つだけ・form は使わない
type Step = 'current' | 'next' | 'again' | 'done';

export function PasswordChange({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>('current');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setError('');
    if (step === 'current') {
      if (current) setStep('next');
    } else if (step === 'next') {
      const msg = checkNewPassword(next, current);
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
      const r = await changePassword(supabase as unknown as AuthClient, current, next);
      setBusy(false);
      if (r.ok) {
        setStep('done');
        setCurrent('');
        setNext('');
        setAgain('');
        return;
      }
      // どこから入れ直すかを、失敗した段階に合わせる
      setError(r.message);
      setAgain('');
      if (r.step === 'current') {
        setCurrent('');
        setStep('current');
      } else {
        setNext('');
        setStep('next');
      }
    }
  };

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) void go();
  };

  const field =
    step === 'current'
      ? { label: 'いまのパスワード', value: current, set: setCurrent, note: '本人確認のために入れてください。' }
      : step === 'next'
        ? { label: '新しいパスワード', value: next, set: setNext, note: `${MIN_PASSWORD_LENGTH}文字以上。` }
        : { label: '新しいパスワード（もう一度）', value: again, set: setAgain, note: '打ち間違いがないか確かめます。' };
  const n = step === 'current' ? 1 : step === 'next' ? 2 : 3;

  return (
    <>
      <div className="head">
        <h1 className="title">パスワードを変える</h1>
        {step !== 'done' && <span className="sub">{n} / 3</span>}
      </div>
      {step === 'done' ? (
        <div className="card">
          <span className="label">パスワードを変えました</span>
          <span className="sub">この端末はこのまま使えます。ほかの端末もログインしたままで、次にログインするときから新しいパスワードを使います。同期の合言葉は変わっていません。</span>
          <button className="btn-primary" type="button" onClick={onClose}>
            設定に戻る
          </button>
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
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn-primary" type="button" disabled={busy || !field.value} onClick={() => void go()}>
            {step === 'again' ? (busy ? '変えています…' : 'パスワードを変える') : '次へ'}
          </button>
          <button className="btn-ghost" type="button" onClick={onClose}>
            やめる
          </button>
        </div>
      )}
      <span className="small muted">同期の合言葉（暗号化に使うもの）とは別です。ここで変えても、データや合言葉には影響しません。</span>
    </>
  );
}
