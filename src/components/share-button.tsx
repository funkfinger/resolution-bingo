import type { SupabaseClient } from '@supabase/supabase-js';
import { useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { boardYear, type Board } from '@/board/board';
import type { Clipboard } from '@/clipboard/clipboard';
import { ActionButton } from '@/components/action-button';
import { TapToCopy } from '@/components/tap-to-copy';
import { CardPicture } from '@/components/card-picture';
import { useWideMargin } from '@/layout';
import { devicePicture, type Picture, type Shown } from '@/share/picture';
import {
  loadShare,
  makeShare,
  setSharePhotos,
  shareLink,
  shareMessage,
  stopShare,
  type ShareState,
} from '@/share/share-remote';
import { fonts, usePalette } from '@/theme';

/** The sheet's words. */
export const SHARE_COPY = {
  title: 'Share your card',
  ask: 'Send a picture of it, or a link that shows it in a browser?',
  picture: 'A picture',
  link: 'A link',
  pictureFailed: 'We couldn’t make the picture just now. Give it another go in a moment.',
  off:
    'Make a link, and anyone who has it can see your card in a browser: your goals, ' +
    'what you’ve done and your bingos. They don’t need the app or an account.',
  offMore:
    'It shows your card as it is, goals you add later included, with the photos on ' +
    'goals you’ve done. You can switch the photos off once the link is made. It doesn’t ' +
    'show your name, your friends or their cheers. You can turn it off whenever you like.',
  make: 'Make a link',
  notNow: 'Not now',
  on: 'Your card is shared. Anyone with this link can see it.',
  photos: 'Share my photos',
  photosOn: 'On',
  photosOff: 'Off',
  photosNote: 'On: anyone who has the link sees the photos on goals you’ve done.',
  send: 'Send link',
  renew: 'Make a new link',
  stop: 'Stop sharing',
  close: 'Close',
  askRenew: 'A new link replaces this one. The old link stops working straight away.',
  keepLink: 'Keep this one',
  askStop: 'The link stops working straight away. Your card stays just as it is.',
  keepSharing: 'Keep sharing',
  signedOut:
    'A link needs your card on the server. Tap Connect! in the menu to sign in, ' +
    'then come back here.',
  noBoard: 'Your card hasn’t reached the server yet. Give it a moment, then try again.',
  failed: 'We couldn’t reach the server just now. Give it another go in a moment.',
  retry: 'Try again',
} as const;

type Props = {
  /** null when no backend is configured: there is nowhere to share from. */
  client: SupabaseClient | null;
  /** null when not signed in. */
  userId: string | null;
  /** The card, for its picture. */
  board: Board;
  /** The board's name as shown in the header, default included. */
  title: string;
  /** Tests pass a fake. */
  picture?: Picture;
};

/**
 * The share button under the card. It asks which: a picture of the card, sent
 * with the phone's share sheet (`docs/features/card-picture.md`), or a link.
 * The link has a sheet that makes one to the card as a web page, sends it,
 * replaces it or turns it off (`docs/features/share-board.md`).
 */
export function ShareButton({ client, userId, board, title, picture = devicePicture }: Props) {
  const palette = usePalette();
  const [open, setOpen] = useState(false);
  // The card is drawn out of sight while its picture is taken.
  const [making, setMaking] = useState(false);
  const shot = useRef<Shown>(null);
  const taking = useRef(false);
  // A browser can't take the picture. A link needs a server.
  const pictures = Platform.OS !== 'web';
  if (client === null && !pictures) return null;

  const onPress = () => {
    if (!pictures) setOpen(true);
    else if (client === null) setMaking(true);
    else {
      Alert.alert(SHARE_COPY.title, SHARE_COPY.ask, [
        { text: SHARE_COPY.picture, onPress: () => setMaking(true) },
        { text: SHARE_COPY.link, onPress: () => setOpen(true) },
        { text: SHARE_COPY.notNow, style: 'cancel' },
      ]);
    }
  };
  /** Once the card is laid out: takes its picture and opens the share sheet with it. */
  const sendPicture = async () => {
    if (taking.current) return;
    taking.current = true;
    let uri: string | null = null;
    try {
      uri = await picture.take(shot);
    } catch {
      Alert.alert(SHARE_COPY.title, SHARE_COPY.pictureFailed);
    }
    // Closing the share sheet without sending is fine.
    if (uri !== null) await picture.send(uri).catch(() => {});
    taking.current = false;
    setMaking(false);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Share your card"
        accessibilityHint={
          pictures
            ? 'Sends a picture of your card, or makes a link that shows it in a browser'
            : 'Makes a link that shows your card in a browser'
        }
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: palette.square, borderColor: palette.squareBorder },
          pressed && styles.pressed,
        ]}>
        <Svg width={24} height={24} viewBox="0 0 24 24" testID="share-icon">
          <Path
            d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"
            fill="none"
            stroke={palette.squareText}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Pressable>
      {making && (
        <View pointerEvents="none" style={styles.outOfSight}>
          <CardPicture ref={shot} board={board} title={title} onLayout={() => void sendPicture()} />
        </View>
      )}
      {open && client !== null && (
        <ShareSheet client={client} userId={userId} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

type Loaded = { status: 'loading' } | { status: 'failed' } | ShareState;
/** A question the sheet is asking before it does something that can't be taken back. */
type Asking = 'renew' | 'stop' | null;

type SheetProps = {
  client: SupabaseClient;
  userId: string | null;
  onClose: () => void;
  /** Tests pass a fake; left out, it is the phone's. */
  clipboard?: Clipboard;
};

/**
 * Sharing, as a ruled card over the board like a square's details. Mount it
 * only while it is open: it asks the server how things stand each time.
 */
export function ShareSheet({ client, userId, onClose, clipboard }: SheetProps) {
  const palette = usePalette();
  const insets = useContext(SafeAreaInsetsContext);
  const wide = useWideMargin();
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [asking, setAsking] = useState<Asking>(null);
  // Making, replacing or stopping is on its way to the server.
  const [busy, setBusy] = useState(false);
  const [changeFailed, setChangeFailed] = useState(false);

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;
    loadShare(client, userId, boardYear()).then(
      (state) => {
        if (!cancelled) setLoaded(state);
      },
      () => {
        if (!cancelled) setLoaded({ status: 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [client, userId, attempt]);

  /** Runs a change on the server and shows what it left; says so if it didn't get through. */
  const change = (work: () => Promise<Loaded>) => {
    setBusy(true);
    setChangeFailed(false);
    setAsking(null);
    work().then(
      (next) => {
        setLoaded(next);
        setBusy(false);
      },
      () => {
        setChangeFailed(true);
        setBusy(false);
      },
    );
  };
  // A new link for a shared card keeps its choice about photos.
  const make = (boardId: string, photos: boolean) =>
    change(async () => ({
      status: 'on',
      boardId,
      shareId: await makeShare(client, boardId),
      photos,
    }));
  // A first link shares the photos, as the sheet said before it was made. The
  // server starts a link without them, so they are turned on straight after;
  // if that doesn't get through the link is there, without photos, and says so.
  const makeFirst = (boardId: string) =>
    change(async () => {
      const shareId = await makeShare(client, boardId);
      const photos = await setSharePhotos(client, boardId, true).catch(() => false);
      return { status: 'on', boardId, shareId, photos };
    });
  const showPhotos = (shared: ShareState & { status: 'on' }, shown: boolean) =>
    change(async () => ({
      ...shared,
      photos: await setSharePhotos(client, shared.boardId, shown),
    }));
  const stop = (boardId: string) =>
    change(async () => {
      await stopShare(client, boardId);
      return { status: 'off', boardId };
    });

  const words = (text: string) => (
    <Text style={[styles.words, { color: palette.text }]}>{text}</Text>
  );
  const close = <ActionButton label={SHARE_COPY.close} kind="outlined" onPress={onClose} />;

  let body: React.ReactNode;
  if (userId === null) {
    body = (
      <>
        {words(SHARE_COPY.signedOut)}
        {close}
      </>
    );
  } else if (loaded.status === 'loading' || busy) {
    body = (
      <View style={styles.waiting}>
        <ActivityIndicator accessibilityLabel="Talking to the server" />
      </View>
    );
  } else if (loaded.status === 'failed') {
    body = (
      <>
        {words(SHARE_COPY.failed)}
        <ActionButton
          label={SHARE_COPY.retry}
          kind="filled"
          onPress={() => {
            setLoaded({ status: 'loading' });
            setAttempt(attempt + 1);
          }}
        />
        {close}
      </>
    );
  } else if (loaded.status === 'no-board') {
    body = (
      <>
        {words(SHARE_COPY.noBoard)}
        {close}
      </>
    );
  } else if (loaded.status === 'off') {
    const { boardId } = loaded;
    body = (
      <>
        {words(SHARE_COPY.off)}
        {words(SHARE_COPY.offMore)}
        <ActionButton label={SHARE_COPY.make} kind="filled" onPress={() => makeFirst(boardId)} />
        <ActionButton label={SHARE_COPY.notNow} kind="outlined" onPress={onClose} />
      </>
    );
  } else if (asking === 'renew') {
    const { boardId, photos } = loaded;
    body = (
      <>
        {words(SHARE_COPY.askRenew)}
        <ActionButton
          label={SHARE_COPY.renew}
          kind="filled"
          onPress={() => make(boardId, photos)}
        />
        <ActionButton label={SHARE_COPY.keepLink} kind="outlined" onPress={() => setAsking(null)} />
      </>
    );
  } else if (asking === 'stop') {
    const { boardId } = loaded;
    body = (
      <>
        {words(SHARE_COPY.askStop)}
        <ActionButton label={SHARE_COPY.stop} kind="filled" onPress={() => stop(boardId)} />
        <ActionButton
          label={SHARE_COPY.keepSharing}
          kind="outlined"
          onPress={() => setAsking(null)}
        />
      </>
    );
  } else {
    const { shareId, photos } = loaded;
    body = (
      <>
        {words(SHARE_COPY.on)}
        <TapToCopy
          text={shareLink(shareId)}
          accessibilityLabel="Your card's link"
          clipboard={clipboard}>
          <Text
            selectable
            style={[styles.link, { color: palette.squareText, borderColor: palette.squareBorder }]}>
            {shareLink(shareId)}
          </Text>
        </TapToCopy>
        <ActionButton
          label={SHARE_COPY.send}
          kind="filled"
          onPress={() => {
            // Closing the share sheet without sending is fine.
            Share.share({ message: shareMessage(shareId) }).catch(() => {});
          }}
        />
        <View style={styles.photos}>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel={SHARE_COPY.photos}
            accessibilityHint={SHARE_COPY.photosNote}
            accessibilityState={{ checked: photos }}
            onPress={() => showPhotos(loaded, !photos)}
            style={({ pressed }) => [
              styles.switch,
              { borderColor: palette.squareBorder },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.switchLabel, { color: palette.squareText }]}>
              {SHARE_COPY.photos}
            </Text>
            <View
              style={[
                styles.chip,
                {
                  borderColor: palette.squareBorder,
                  backgroundColor: photos ? palette.squareBorder : palette.background,
                },
              ]}>
              <Text
                style={[
                  styles.chipText,
                  { color: photos ? palette.background : palette.textMuted },
                ]}>
                {photos ? SHARE_COPY.photosOn : SHARE_COPY.photosOff}
              </Text>
            </View>
          </Pressable>
          <Text style={[styles.note, { color: palette.textMuted }]}>{SHARE_COPY.photosNote}</Text>
        </View>
        <View style={styles.pair}>
          <ActionButton
            label={SHARE_COPY.renew}
            kind="outlined"
            style={styles.half}
            onPress={() => setAsking('renew')}
          />
          <ActionButton
            label={SHARE_COPY.stop}
            kind="outlined"
            style={styles.half}
            onPress={() => setAsking('stop')}
          />
        </View>
        {close}
      </>
    );
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
        <View
          style={[
            styles.top,
            { paddingTop: (insets?.top ?? 0) + TOP_GAP, paddingHorizontal: SIDE_GAP + wide },
          ]}>
          <View
            accessibilityViewIsModal
            accessibilityLabel="Share your card"
            style={[
              styles.card,
              { backgroundColor: palette.background, borderColor: palette.squareBorder },
            ]}>
            <View style={[styles.header, { borderBottomColor: palette.squareBorder }]}>
              <Text
                accessibilityRole="header"
                style={[styles.title, { color: palette.squareText }]}>
                {SHARE_COPY.title}
              </Text>
            </View>
            <View style={styles.body}>
              {changeFailed && !busy && (
                <Text accessibilityLiveRegion="polite" style={[styles.words, { color: palette.text }]}>
                  {SHARE_COPY.failed}
                </Text>
              )}
              {body}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// Where a square's details and the goal editor open, so the three sheets match.
const TOP_GAP = 24;
const SIDE_GAP = 24;

const styles = StyleSheet.create({
  // As the print button beside it: as tall as the Board / List switch, the same 2pt rule.
  button: { width: 48, height: 48, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  // Drawn, so a picture can be taken of it, but off the side of the screen.
  outOfSight: { position: 'absolute', left: -10000, top: 0 },
  backdrop: { flex: 1 },
  top: { flex: 1 },
  card: { borderWidth: 4 },
  header: { padding: 12, borderBottomWidth: 4 },
  title: { fontFamily: fonts.display, fontSize: 26, letterSpacing: 1, textTransform: 'uppercase' },
  body: { paddingTop: 18, paddingHorizontal: 16, paddingBottom: 16, gap: 14 },
  words: { fontFamily: fonts.body, fontSize: 18, lineHeight: 23 },
  link: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
    lineHeight: 22,
    padding: 10,
    borderWidth: 2,
  },
  waiting: { height: 120, alignItems: 'center', justifyContent: 'center' },
  photos: { gap: 6 },
  switch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 48,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 2,
  },
  switchLabel: { flex: 1, fontFamily: fonts.semiBold, fontSize: 18, lineHeight: 23 },
  chip: { minWidth: 52, paddingVertical: 4, paddingHorizontal: 10, borderWidth: 2 },
  chipText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  note: { fontFamily: fonts.body, fontSize: 15, lineHeight: 19 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
});
