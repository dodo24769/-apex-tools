import { useLocalSearchParams } from 'expo-router';

import { NormalsScreen } from '@/screens/formulary/NormalsScreen';

export default function NormalsRoute() {
  const { taxon } = useLocalSearchParams<{ taxon: string }>();
  return <NormalsScreen taxonId={taxon} />;
}
