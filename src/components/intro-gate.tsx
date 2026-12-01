import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { supabase } from '@/account/supabase';
import { useAccount } from '@/account/use-user-id';
import { IntroScreens } from '@/components/intro-screens';

type Props = {
  /** Whether the introduction is still to be seen. */
  show: boolean;
  onDone: () => void;
  onConnect: () => void;
  /** The app itself. */
  children: ReactNode;
};

/**
 * Puts the introduction over the app until it has been seen. The app is there
 * underneath all along, out of reach of fingers and screen readers, so going
 * on to the board or to Connect! is instant.
 */
export function IntroGate({ show, onDone, onConnect, children }: Props) {
  const account = useAccount(supabase);
  // Nothing to offer without a backend, or to someone already signed in.
  const offerConnect = supabase !== null && account === null;
  return (
    <>
      <View
        testID="app"
        style={styles.app}
        pointerEvents={show ? 'none' : 'auto'}
        accessibilityElementsHidden={show}
        importantForAccessibility={show ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {show && (
        <View style={StyleSheet.absoluteFill}>
          <IntroScreens offerConnect={offerConnect} onDone={onDone} onConnect={onConnect} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
});
