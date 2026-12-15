/*
 * Placeholder. The dose data is not part of this public repository.
 *
 * Run scripts/import-formulary.mjs against your own formulary data to
 * regenerate this file and the taxa/ folder beside it. Until then every
 * animal group opens with no doses.
 */
import type { TaxonFormulary } from '@/types';

import taxa from './taxa.json';

const empty = (id: string): TaxonFormulary => ({ id, groups: [], citations: {} });

export const TAXON_LOADERS: Record<string, () => TaxonFormulary> = Object.fromEntries(
  (taxa as { id: string }[]).map((t) => [t.id, () => empty(t.id)]),
);
