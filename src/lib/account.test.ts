import { describe, expect, it } from 'vitest';
import { changePassword, checkConfirm, checkNewPassword, type AuthClient } from './account';

const client = (updateError: { code?: string } | null, calls: string[] = []): AuthClient => ({
  auth: {
    updateUser: async ({ password }) => {
      calls.push(`update:${password}`);
      return { error: updateError };
    },
  },
});

describe('ログインのパスワードを変える（2026-11-28）', () => {
  it('新しいパスワードは8文字以上。もう一度は1回目と同じ', () => {
    expect(checkNewPassword('short')).toMatch(/8文字以上/);
    expect(checkNewPassword('newpass12')).toBeNull();
    expect(checkConfirm('newpass12', 'newpass13')).toMatch(/違います/);
    expect(checkConfirm('newpass12', 'newpass12')).toBeNull();
  });

  it('いまのパスワードは聞かずに、そのまま変える', async () => {
    const calls: string[] = [];
    expect(await changePassword(client(null, calls), 'newpass12')).toEqual({ ok: true });
    expect(calls).toEqual(['update:newpass12']);
  });

  it('失敗は理由に合わせて伝える', async () => {
    expect(await changePassword(client({ code: 'same_password' }), 'newpass12')).toMatchObject({ ok: false, message: expect.stringMatching(/同じ/) });
    expect(await changePassword(client({ code: 'reauthentication_needed' }), 'newpass12')).toMatchObject({ ok: false, relogin: true, message: expect.stringMatching(/ログインし直/) });
    // この端末のログインが切れていた（ほかの端末でログアウトしたときなど）→ ログインし直すボタンを出す
    expect(await changePassword(client({ name: 'AuthSessionMissingError' } as { code?: string }), 'newpass12')).toMatchObject({ ok: false, relogin: true });
    // 想定していない理由は、サーバーが返したものをそのまま添える
    const other = await changePassword(client({ code: 'validation_failed', message: 'Password should contain uppercase', status: 422 } as { code?: string }), 'newpass12');
    expect(other).toEqual({ ok: false, message: '変えられませんでした。（理由：validation_failed / 422 / Password should contain uppercase）' });
  });
});
