import { describe, expect, it } from 'vitest';
import { builtAtLabel, versionLabel } from './buildInfo';

describe('バージョンの表示（2026-11-28）', () => {
  it('公開の通し番号とコミット。手元は開発版', () => {
    expect(versionLabel({ run: '39', sha: 'd21d6d5', builtAt: '' })).toBe('第39版（d21d6d5）');
    expect(versionLabel({ run: '', sha: 'abc1234', builtAt: '' })).toBe('開発版（abc1234）');
    expect(versionLabel({ run: '', sha: '', builtAt: '' })).toBe('開発版');
  });
  it('日時は日本時間', () => {
    expect(builtAtLabel({ run: '', sha: '', builtAt: '2026-11-28T15:29:39.000Z' })).toBe('2026-11-29 00:29');
    expect(builtAtLabel({ run: '', sha: '', builtAt: '' })).toBe('');
  });
});
