import { describe, expect, it } from 'vitest';
import { DEFAULT_BRAND } from '@/lib/brand/brand-config';

describe('DEFAULT_BRAND (single-brand build)', () => {
  it('uses the OrbitTeach identity for full chrome', () => {
    expect(DEFAULT_BRAND.productName).toBe('OrbitTeach');
    expect(DEFAULT_BRAND.shortName).toBe('OrbitTeach');
    expect(DEFAULT_BRAND.markSrc).toBe('/orbitteach-mark.svg');
    expect(DEFAULT_BRAND.themeColor).toBe('#722ed1');
  });

  it('marks its horizontal logo as already containing the wordmark', () => {
    expect(DEFAULT_BRAND.logoHasWordmark).toBe(true);
    expect(DEFAULT_BRAND.logoSrc).toBe('/orbitteach-logo.svg');
  });
});
