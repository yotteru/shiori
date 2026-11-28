import { describe, expect, it } from 'vitest';
import { changePassword, checkConfirm, checkNewPassword, sendResetMail, type AuthClient } from './account';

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

describe('パスワードを決め直すメール（2026-11-28）', () => {
  it('入れたメールアドレスに、戻り先つきで送る。上限のときはそう伝える', async () => {
    const calls: string[] = [];
    const c = (error: { code?: string; status?: number } | null) => ({
      auth: {
        resetPasswordForEmail: async (email: string, o: { redirectTo: string }) => {
          calls.push(`${email}->${o.redirectTo}`);
          return { error };
        },
      },
    });
    expect(await sendResetMail(c(null), ' me@example.com ', 'https://yotteru.github.io/shiori/')).toEqual({ ok: true });
    expect(calls).toEqual(['me@example.com->https://yotteru.github.io/shiori/']);
    expect(await sendResetMail(c({ code: 'over_email_send_rate_limit', status: 429 }), 'me@example.com', 'x')).toMatchObject({ ok: false, message: expect.stringMatching(/上限/) });
  });
});
