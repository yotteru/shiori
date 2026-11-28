// ログインのパスワードを変える（2026-11-28）。同期の合言葉（暗号化）とは別物で、変えてもデータには影響しない

export const MIN_PASSWORD_LENGTH = 8;

/** 新しいパスワードの確かめ。問題がなければ null、あれば画面に出す一文 */
export function checkNewPassword(next: string, current: string): string | null {
  if (next.length < MIN_PASSWORD_LENGTH) return `${MIN_PASSWORD_LENGTH}文字以上にしてください。`;
  if (next === current) return 'いまと同じパスワードです。別のものにしてください。';
  return null;
}

/** もう一度入れたものが合っているか */
export function checkConfirm(next: string, again: string): string | null {
  return next === again ? null : '1回目と違います。もう一度入れてください。';
}

export interface AuthClient {
  auth: {
    getUser(): Promise<{ data: { user: { email?: string } | null } }>;
    signInWithPassword(p: { email: string; password: string }): Promise<{ error: unknown }>;
    updateUser(p: { password: string }): Promise<{ error: { code?: string; message?: string } | null }>;
  };
}

export type ChangeResult = { ok: true } | { ok: false; step: 'current' | 'next'; message: string };

/**
 * いまのパスワードで本人確認してから、新しいパスワードに変える。
 * 本人確認を入れるのは、端末を手に取っただけの人に変えられないようにするためと、
 * Supabase の「パスワード変更には最近のログインが必要」の設定でも通るようにするため
 */
export async function changePassword(client: AuthClient, current: string, next: string): Promise<ChangeResult> {
  try {
    const email = (await client.auth.getUser()).data.user?.email;
    if (!email) return { ok: false, step: 'current', message: 'ログインの情報が読めませんでした。いったんログインし直してください。' };
    const { error: signInError } = await client.auth.signInWithPassword({ email, password: current });
    if (signInError) return { ok: false, step: 'current', message: 'いまのパスワードが違うようです。' };
    const { error } = await client.auth.updateUser({ password: next });
    if (!error) return { ok: true };
    if (error.code === 'same_password') return { ok: false, step: 'next', message: 'いまと同じパスワードです。別のものにしてください。' };
    if (error.code === 'weak_password') return { ok: false, step: 'next', message: 'このパスワードは弱すぎるようです。もっと長くするか、数字や記号を混ぜてください。' };
    return { ok: false, step: 'next', message: '変えられませんでした。電波を確かめて、もう一度試してください。' };
  } catch {
    return { ok: false, step: 'current', message: '通信できませんでした。電波を確かめて、もう一度試してください。' };
  }
}
