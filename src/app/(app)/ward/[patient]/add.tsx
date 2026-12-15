import { useLocalSearchParams } from 'expo-router';

import { AddScheduleScreen } from '@/screens/ward/AddScheduleScreen';

export default function AddScheduleRoute() {
  const { patient, kind } = useLocalSearchParams<{ patient: string; kind: string }>();
  return <AddScheduleScreen patientId={patient} kind={kind} />;
}
