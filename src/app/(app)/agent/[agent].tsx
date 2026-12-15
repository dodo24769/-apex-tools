import { useLocalSearchParams } from 'expo-router';

import { AgentScreen } from '@/screens/formulary/AgentScreen';

export default function AgentRoute() {
  const { agent } = useLocalSearchParams<{ agent: string }>();
  return <AgentScreen agentKey={agent} />;
}
