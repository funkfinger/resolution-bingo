import { useRouter } from 'expo-router';

import { ConnectScreen } from '@/components/connect-screen';

export default function Connect() {
  const router = useRouter();
  return <ConnectScreen onDone={() => router.replace('/')} />;
}
