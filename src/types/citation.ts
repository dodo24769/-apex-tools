/**
 * A peer-reviewed study behind a dose.
 *
 * This is a local, static reference card: there is no URL, no PMID and no
 * search link, and the `never` fields below make that a compile error rather
 * than a convention. An object literal carrying `pmid` or `url` will not
 * type-check, so a lookup cannot be reintroduced by accident.
 */
export interface StudyCitation {
  id: string;
  /**
   * The citation as formatted text: authors, year, title, journal, volume,
   * pages. Kept as one string because the source records are prose, and
   * splitting prose into fields by pattern mis-attributes authors and titles
   * often enough to be worse than leaving it whole.
   */
  text: string;

  pmid?: never;
  doi?: never;
  url?: never;
  pubmedUrl?: never;
}
