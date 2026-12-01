import { useRouter } from 'expo-router';

import { AccountScreen } from '@/components/account-screen';

export default function Account() {
  const router = useRouter();
  return <AccountScreen onLeave={() => router.replace('/')} />;
}
