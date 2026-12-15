import { useLocalSearchParams } from 'expo-router';

import { PatientScreen } from '@/screens/ward/PatientScreen';

export default function PatientRoute() {
  const { patient } = useLocalSearchParams<{ patient: string }>();
  return <PatientScreen patientId={patient} />;
}
