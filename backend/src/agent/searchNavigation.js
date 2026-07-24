export function resolveSearchArguments(args = {}, conversationState = {}) {
  const navigationMode = args.navigationMode ?? 'new_search';
  const lastSearch = conversationState.lastSearch;

  if (navigationMode === 'show_more' && lastSearch) {
    return {
      ...lastSearch.filters,
      limit: lastSearch.filters?.limit ?? lastSearch.returnedCount ?? 5,
      offset: lastSearch.nextOffset ?? lastSearch.totalMatches ?? 0,
      navigationMode
    };
  }

  if (navigationMode === 'show_all' && lastSearch) {
    return {
      ...lastSearch.filters,
      limit: 10,
      offset: 0,
      navigationMode
    };
  }

  if (navigationMode === 'broaden_search') {
    const broadened = {
      ...args,
      offset: 0,
      navigationMode
    };

    delete broadened.keyword;
    return broadened;
  }

  return {
    ...args,
    navigationMode
  };
}
