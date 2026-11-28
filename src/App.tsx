import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { useLive, useNow } from './hooks';
import { isDebugNowActive } from './lib/clock';
import { getMeta, loadClockOverride } from './lib/db';
import { isStandalone } from './lib/standalone';
import { openedForRecovery, supabase } from './lib/supabase';
import { PasswordChange } from './ui/PasswordChange';
import { BackupSettings, ExportSettings } from './ui/Backup';
import { InputTest, isInputTestOpen } from './ui/InputTest';
import { ConfigMissing, InstallGuide } from './ui/InstallGuide';
import { Login } from './ui/Login';
import { DayView } from './ui/DayView';
import { Records } from './ui/Records';
import { CalendarViewSettings, RoutineSettings } from './ui/RoutineSettings';
import { Onboarding } from './ui/Onboarding';
import { Settings } from './ui/Settings';
import { NotificationSettings } from './ui/NotificationSettings';
import { StartSettings } from './ui/StartSettings';
import { useStartReminderSync } from './ui/useStartReminderSync';
import { SyncSettings } from './ui/SyncSettings';
import { scheduleSync } from './lib/syncRuntime';
import { Tracks } from './ui/Tracks';

// 開発サーバー（npm run dev）のときだけ、ホーム画面判定とログインを省略できる
const DEV = import.meta.env.DEV;

export function App() {
  const [booted, setBooted] = useState(false);
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  // パスワードを決め直すメールのリンクから開いたとき（Safari で開く）。リンクで一時的にログインした状態になる
  const [recovery, setRecovery] = useState(openedForRecovery);

  useEffect(() => {
    loadClockOverride().finally(() => setBooted(true));
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((e, s) => {
      setSession(s);
      if (e === 'PASSWORD_RECOVERY') setRecovery(true);
    });
    // 開いたとき・戻ってきたときに、ログインの情報がまだあるか確かめる。
    // ほかの端末でログアウトされるなどして裏で切れていたら、ログインしたままに見せずログイン画面を出す（2026-11-28）
    const recheck = () => {
      if (document.visibilityState !== 'visible') return;
      void sb.auth.getSession().then(({ data: d }) => {
        if (!d.session) setSession(null);
      });
    };
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('focus', recheck);
    return () => {
      data.subscription.unsubscribe();
      document.removeEventListener('visibilitychange', recheck);
      window.removeEventListener('focus', recheck);
    };
  }, []);

  // 入力欄の不具合調査（ホーム画面・Safari のタブのどちらでも開ける）
  if (isInputTestOpen()) return <InputTest />;
  if (recovery && supabase)
    return session === undefined ? null : session ? (
      <main className="screen">
        <PasswordChange recovery onClose={() => setRecovery(false)} />
      </main>
    ) : (
      <main className="screen">
        <h1 className="title">リンクが使えませんでした</h1>
        <p className="sub">リンクの期限が切れたか、すでに使われています。ホーム画面の「しおり」のログイン画面から、もう一度「パスワードを忘れたとき」を押してください。</p>
      </main>
    );
  if (!DEV && !isStandalone()) return <InstallGuide />;
  if (!booted || session === undefined) return null;
  if (!supabase && !DEV) return <ConfigMissing />;
  if (supabase && !session) return <Login />;
  return <Signed />;
}

function Signed() {
  const meta = useLive(() => getMeta(), []);
  // ログインできたら（=アプリを開いたら）まず取り込む
  useEffect(() => scheduleSync(0), []);
  if (!meta) return null;
  return (
    <>
      <DebugBanner />
      {meta.onboarded ? <Main /> : <Onboarding />}
    </>
  );
}

function DebugBanner() {
  useNow(); // 上書きの設定・解除で再描画する
  if (!isDebugNowActive()) return null;
  return <div className="debug-banner">テスト中：日時を上書きしています</div>;
}

type View = 'home' | 'records' | 'tracks' | 'settings';

function Main() {
  useStartReminderSync();
  const [view, setView] = useState<View>('home');
  const go = (v: View) => {
    setView(v);
    window.scrollTo(0, 0);
  };
  return (
    <>
      <main className="screen">
        {view === 'home' && <DayView />}
        {view === 'records' && <Records />}
        {view === 'tracks' && <Tracks />}
        {view === 'settings' && (
          <Settings
            sections={
              <>
                <span className="section-label">予定と表示</span>
                <RoutineSettings />
                <CalendarViewSettings />
                <span className="section-label">始め方</span>
                <StartSettings />
                <span className="section-label">通知</span>
                <NotificationSettings />
                <span className="section-label">データ</span>
                <SyncSettings />
                <BackupSettings />
                <ExportSettings />
              </>
            }
          />
        )}
      </main>
      {(
        <nav className="tabbar" aria-label="画面の切り替え">
          <div>
            {(
              [
                ['home', 'しおり'],
                ['records', '記録'],
                ['tracks', '取り組み'],
                ['settings', '設定'],
              ] as const
            ).map(([v, label]) => (
              <button key={v} aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}>
                {label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}
