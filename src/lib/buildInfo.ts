// 設定の一番下に出す、いま開いているアプリのバージョンと公開した日時（2026-11-28）。
// ホーム画面のアプリは古いものが残ることがあるので、新しい版に入れ替わったかを確かめるのにも使う

export interface BuildInfo {
  /** GitHub Actions の公開の通し番号（手元のビルドでは空） */
  run: string;
  /** コミットの先頭7文字 */
  sha: string;
  /** ビルドした時刻（ISO） */
  builtAt: string;
}

/** 「第39版（d21d6d5）」。手元のビルドは「開発版（d21d6d5）」 */
export function versionLabel(b: BuildInfo): string {
  const name = b.run ? `第${b.run}版` : '開発版';
  return b.sha ? `${name}（${b.sha}）` : name;
}

/** 日本時間の「2026-11-28 15:30」 */
export function builtAtLabel(b: BuildInfo): string {
  const t = Date.parse(b.builtAt);
  if (Number.isNaN(t)) return '';
  const w = new Date(t + 9 * 3600_000).toISOString();
  return `${w.slice(0, 10)} ${w.slice(11, 16)}`;
}

export const BUILD: BuildInfo = typeof __APP_BUILD__ === 'undefined' ? { run: '', sha: '', builtAt: '' } : __APP_BUILD__;
