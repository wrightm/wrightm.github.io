/**
 * The addresses a page asked for that have no finished response among those counted, each once,
 * in the order first asked. A page's weight is summed only when this is empty, so stopping early
 * (network idle can come before the page has finished loading) fails the count instead of passing
 * a page that is too heavy.
 */
export function unaccounted(asked: readonly string[], finished: readonly string[]): string[] {
  const counted = new Set(finished);
  return [...new Set(asked)].filter((address) => !counted.has(address));
}
