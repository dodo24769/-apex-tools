import { useLocalSearchParams } from 'expo-router';

import { TaxonScreen } from '@/screens/formulary/TaxonScreen';

export default function TaxonRoute() {
  const { taxon } = useLocalSearchParams<{ taxon: string }>();
  return <TaxonScreen taxonId={taxon} />;
}
