import { describe, expect, it } from 'vitest';
import { changePassword, checkConfirm, checkNewPassword, type AuthClient } from './account';

const client = (opts: { email?: string; signInOk?: boolean; updateError?: { code?: string } | null; calls?: string[] }): AuthClient => ({
  auth: {
    getUser: async () => ({ data: { user: opts.email ? { email: opts.email } : null } }),
    signInWithPassword: async ({ email, password }) => {
      opts.calls?.push(`signIn:${email}:${password}`);
      return { error: opts.signInOk === false ? new Error('bad') : null };
    },
    updateUser: async ({ password }) => {
      opts.calls?.push(`update:${password}`);
      return { error: opts.updateError ?? null };
    },
  },
});

describe('ログインのパスワードを変える（2026-11-28）', () => {
  it('新しいパスワードは8文字以上で、いまと違うもの。もう一度は1回目と同じ', () => {
    expect(checkNewPassword('short', 'oldpass12')).toMatch(/8文字以上/);
    expect(checkNewPassword('oldpass12', 'oldpass12')).toMatch(/同じ/);
    expect(checkNewPassword('newpass12', 'oldpass12')).toBeNull();
    expect(checkConfirm('newpass12', 'newpass13')).toMatch(/違います/);
    expect(checkConfirm('newpass12', 'newpass12')).toBeNull();
  });

  it('いまのパスワードで本人確認してから変える', async () => {
    const calls: string[] = [];
    expect(await changePassword(client({ email: 'me@example.com', calls }), 'oldpass12', 'newpass12')).toEqual({ ok: true });
    expect(calls).toEqual(['signIn:me@example.com:oldpass12', 'update:newpass12']);
  });

  it('いまのパスワードが違えば変えない。変える段階の失敗は理由に合わせて伝える', async () => {
    const calls: string[] = [];
    const r = await changePassword(client({ email: 'me@example.com', signInOk: false, calls }), 'wrong', 'newpass12');
    expect(r).toEqual({ ok: false, step: 'current', message: 'いまのパスワードが違うようです。' });
    expect(calls).toEqual(['signIn:me@example.com:wrong']);
    const weak = await changePassword(client({ email: 'me@example.com', updateError: { code: 'weak_password' } }), 'oldpass12', 'newpass12');
    expect(weak).toMatchObject({ ok: false, step: 'next' });
  });
});
