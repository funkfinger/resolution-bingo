import { AlfaSlabOne_400Regular } from '@expo-google-fonts/alfa-slab-one/400Regular';
import { BarlowCondensed_500Medium } from '@expo-google-fonts/barlow-condensed/500Medium';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { BarlowCondensed_700Bold_Italic } from '@expo-google-fonts/barlow-condensed/700Bold_Italic';
import { useFonts } from 'expo-font';
import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { useClipInviteAtStart } from '@/clip/use-at-start';
import { BuildNoteGate } from '@/components/build-note-gate';
import { startCrashReporting } from '@/crash/crash';
import { IntroGate } from '@/components/intro-gate';
import { AppMenu, type MenuRoute } from '@/components/menu-bar';
import { tappedAgain } from '@/menu-again';
import { useIntro } from '@/intro/use-intro';
import { useNotificationsAtStart } from '@/notifications/use-at-start';
import { useResetEpoch } from '@/reset';
import { useAppearance } from '@/use-appearance';

// First, so a crash while starting is reported too. Off while developing.
startCrashReporting();

// A screen that breaks while drawing is reported, then shown the router's "try again".
export { CrashBoundary as ErrorBoundary } from '@/components/crash-boundary';

// Keep the splash screen up until the fonts are in, so the card never shows
// in the system font first. The names here are the ones in `fonts` (theme.ts).
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    AlfaSlabOne_400Regular,
    BarlowCondensed_500Medium,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_700Bold_Italic,
  });
  // Deleting the account changes this, and the whole app starts again from an empty device.
  const epoch = useResetEpoch();
  // If the fonts fail, carry on in the system font rather than show nothing.
  return <App key={epoch} restarted={epoch > 0} fontsReady={loaded || error !== null} />;
}

function App({ fontsReady, restarted }: { fontsReady: boolean; restarted: boolean }) {
  // Applies the saved light / dark choice, so the first screen is already right.
  const { choice } = useAppearance();
  // Known before the first screen, so the board never flashes ahead of the introduction.
  const intro = useIntro();
  const router = useRouter();
  const ready = fontsReady && choice !== null && intro.seen !== null;
  // A tapped notification opens the board or Friends, at the thing it was about.
  useNotificationsAtStart((screen) => router.navigate(screen === 'board' ? '/' : '/friends'));
  // An invite the App Clip left, the first time the app opens after installing.
  useClipInviteAtStart(ready, () => router.navigate('/friends'));

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  // After a reset the new app would still be on the screen the reset was asked
  // from. Start it on the board, as a first open does.
  useEffect(() => {
    if (ready && restarted) router.replace('/');
  }, [ready, restarted, router]);

  if (!ready) return null;

  return (
    <IntroGate
      show={!intro.seen}
      onDone={intro.finish}
      onConnect={() => {
        intro.finish();
        router.navigate('/connect');
      }}>
      <StatusBar style="auto" />
      {/* Inside the introduction's gate, so a first open is never met with a note. */}
      <BuildNoteGate>
        <Tabs
          screenOptions={{ headerShown: false }}
          tabBar={({ state, navigateToTab, insets }) => (
            <AppMenu
              current={state.routes[state.index].name}
              bottomInset={insets.bottom}
              onGo={(name: MenuRoute) => {
                const route = state.routes.find((candidate) => candidate.name === name);
                if (route) navigateToTab(route.key);
              }}
              onAgain={tappedAgain}
            />
          )}>
          {/* Only screens declared here are shown. */}
          <Tabs.Screen name="index" />
          <Tabs.Screen name="friends" />
          <Tabs.Screen name="account" />
          <Tabs.Screen name="connect" />
        </Tabs>
      </BuildNoteGate>
    </IntroGate>
  );
}
