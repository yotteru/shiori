// ログインのパスワードを変える（2026-11-28）。同期の合言葉（暗号化）とは別物で、変えてもデータには影響しない

export const MIN_PASSWORD_LENGTH = 8;

/** 新しいパスワードの確かめ。問題がなければ null、あれば画面に出す一文 */
export function checkNewPassword(next: string): string | null {
  if (next.length < MIN_PASSWORD_LENGTH) return `${MIN_PASSWORD_LENGTH}文字以上にしてください。`;
  return null;
}

/** もう一度入れたものが合っているか */
export function checkConfirm(next: string, again: string): string | null {
  return next === again ? null : '1回目と違います。もう一度入れてください。';
}

export interface AuthClient {
  auth: {
    updateUser(p: { password: string }): Promise<{ error: { code?: string; message?: string; name?: string; status?: number } | null }>;
  };
}

/** サーバーが返した理由を、画面の末尾に小さく添える形にする（原因を確かめられるように。2026-11-28） */
export function reasonOf(error: { code?: string; message?: string; name?: string; status?: number }): string {
  const parts = [error.code || error.name, error.status ? String(error.status) : '', error.message].filter(Boolean);
  return parts.length ? `（理由：${parts.join(' / ')}）` : '';
}

export type ChangeResult = { ok: true } | { ok: false; message: string; relogin?: boolean };

/** 新しいパスワードに変える（いまのパスワードの確認はしない。2026-11-28 本人の希望） */
export async function changePassword(client: AuthClient, next: string): Promise<ChangeResult> {
  try {
    const { error } = await client.auth.updateUser({ password: next });
    if (!error) return { ok: true };
    if (error.code === 'same_password') return { ok: false, message: 'いまと同じパスワードです。別のものにしてください。' };
    if (error.code === 'weak_password') return { ok: false, message: 'このパスワードは弱すぎるようです。もっと長くするか、数字や記号を混ぜてください。' };
    // Supabase の「パスワード変更には最近のログインが必要」の設定がオンのとき
    if (error.code === 'reauthentication_needed' || /reauthenticat/i.test(error.message ?? ''))
      return { ok: false, relogin: true, message: 'しばらくログインし直していないため変えられませんでした。ログインし直してから、もう一度試してください。' };
    if (error.name === 'AuthSessionMissingError' || error.code === 'session_not_found')
      return { ok: false, relogin: true, message: 'この端末のログインが切れていました（ほかの端末でログアウトしたときなど）。ログインし直してから、もう一度試してください。' };
    return { ok: false, message: `変えられませんでした。${reasonOf(error)}` };
  } catch (e) {
    return { ok: false, message: `通信できませんでした。電波を確かめて、もう一度試してください。${e instanceof Error ? `（理由：${e.message}）` : ''}` };
  }
}

export interface ResetClient {
  auth: {
    resetPasswordForEmail(email: string, options: { redirectTo: string }): Promise<{ error: { code?: string; message?: string; name?: string; status?: number } | null }>;
  };
}

/** パスワードを決め直すメールを送る（ログイン画面の「パスワードを忘れたとき」。2026-11-28） */
export async function sendResetMail(client: ResetClient, email: string, redirectTo: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (!error) return { ok: true };
    if (error.code === 'over_email_send_rate_limit' || error.status === 429)
      return { ok: false, message: `メールを送れる回数の上限に達しました。しばらく（1時間ほど）待ってから試してください。${reasonOf(error)}` };
    return { ok: false, message: `メールを送れませんでした。${reasonOf(error)}` };
  } catch (e) {
    return { ok: false, message: `通信できませんでした。電波を確かめて、もう一度試してください。${e instanceof Error ? `（理由：${e.message}）` : ''}` };
  }
}
