import { describe, expect, it } from 'vitest';
import { matchesSearch } from '@/lib/search';

const card = { front: 'actual size', back: '実寸 (じっすん)' };

describe('matchesSearch', () => {
  it.each(['actual', 'ACTUAL SIZE', '実寸', 'じっすん'])('finds the card by %s', (query) => {
    expect(matchesSearch(card, query)).toBe(true);
  });

  it.each(['actual size ', ' 実寸', 'じっすん\u3000'])(
    'ignores spaces around the query %j',
    (query) => {
      expect(matchesSearch(card, query)).toBe(true);
    }
  );

  it('does not match an unrelated query', () => {
    expect(matchesSearch(card, 'wealthy')).toBe(false);
  });
});
