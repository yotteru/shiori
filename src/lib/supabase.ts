import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// クライアントに置いてよいのは URL と anon（publishable）キーだけ（指示書 §5.4）
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * パスワードを決め直すメールのリンクから開いたか（2026-11-28）。
 * リンクの URL（#access_token=…&type=recovery）は、クライアントを作ると読み取られて消えるので、その前に見ておく
 */
export const openedForRecovery = typeof location !== 'undefined' && /(^|[#&?])type=recovery(&|$)/.test(`${location.hash}&${location.search}`);

/** パスワードを決め直すメールのリンクの戻り先（公開している URL。Supabase の Redirect URLs に入れておく） */
export function recoveryRedirectUrl(): string {
  return `${location.origin}${import.meta.env.BASE_URL}`;
}

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } })
    : null;

export async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}
