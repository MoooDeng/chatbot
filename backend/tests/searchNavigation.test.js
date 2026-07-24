import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSearchArguments } from '../src/agent/searchNavigation.js';

const conversationState = {
  lastSearch: {
    filters: {
      category: 'necklace',
      sortBy: 'price_asc',
      limit: 5,
      offset: 0
    },
    totalMatches: 7,
    returnedCount: 5,
    nextOffset: 5
  }
};

test('show_more always uses the same filters and next offset', () => {
  const args = resolveSearchArguments({
    navigationMode: 'show_more',
    keyword: 'stale selected product',
    offset: 0
  }, conversationState);

  assert.deepEqual(args, {
    category: 'necklace',
    sortBy: 'price_asc',
    limit: 5,
    offset: 5,
    navigationMode: 'show_more'
  });
});

test('show_all reloads the current collection from the beginning', () => {
  const args = resolveSearchArguments({
    navigationMode: 'show_all'
  }, conversationState);

  assert.deepEqual(args, {
    category: 'necklace',
    sortBy: 'price_asc',
    limit: 10,
    offset: 0,
    navigationMode: 'show_all'
  });
});

test('broaden_search always starts a fresh result page', () => {
  const args = resolveSearchArguments({
    navigationMode: 'broaden_search',
    category: 'necklace',
    keyword: 'Tiffany Blue Drop Pendant',
    sortBy: 'price_asc',
    offset: 5
  }, conversationState);

  assert.equal(args.offset, 0);
  assert.equal(args.category, 'necklace');
  assert.equal(args.keyword, undefined);
  assert.equal(args.navigationMode, 'broaden_search');
});
