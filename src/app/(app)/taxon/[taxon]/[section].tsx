import { useLocalSearchParams } from 'expo-router';

import { SectionScreen } from '@/screens/formulary/SectionScreen';

export default function SectionRoute() {
  const { taxon, section } = useLocalSearchParams<{ taxon: string; section: string }>();
  return <SectionScreen taxonId={taxon} address={section} />;
}
