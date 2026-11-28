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
    updateUser(p: { password: string }): Promise<{ error: { code?: string; message?: string } | null }>;
  };
}

export type ChangeResult = { ok: true } | { ok: false; message: string };

/** 新しいパスワードに変える（いまのパスワードの確認はしない。2026-11-28 本人の希望） */
export async function changePassword(client: AuthClient, next: string): Promise<ChangeResult> {
  try {
    const { error } = await client.auth.updateUser({ password: next });
    if (!error) return { ok: true };
    if (error.code === 'same_password') return { ok: false, message: 'いまと同じパスワードです。別のものにしてください。' };
    if (error.code === 'weak_password') return { ok: false, message: 'このパスワードは弱すぎるようです。もっと長くするか、数字や記号を混ぜてください。' };
    // Supabase の「パスワード変更には最近のログインが必要」の設定がオンのとき
    if (error.code === 'reauthentication_needed')
      return { ok: false, message: 'しばらくログインし直していないため変えられませんでした。いったんログアウトしてログインし直してから、もう一度試してください。' };
    return { ok: false, message: '変えられませんでした。電波を確かめて、もう一度試してください。' };
  } catch {
    return { ok: false, message: '通信できませんでした。電波を確かめて、もう一度試してください。' };
  }
}
