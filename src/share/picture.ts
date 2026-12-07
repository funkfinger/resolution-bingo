import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** What a ref to a `View` holds. */
export type Shown = ComponentRef<typeof View>;

/**
 * The phone's side of the card as a picture: turning what a view draws into
 * a file, and handing that file to the phone's share sheet. The only file
 * that talks to `react-native-view-shot` and `expo-sharing`; everything else
 * takes a `Picture`, so tests pass a fake (`docs/features/card-picture.md`).
 */
export type Picture = {
  /** A PNG of what the view draws, as a file that lasts while the app is open. */
  take: (view: RefObject<Shown | null>) => Promise<string>;
  /** Opens the share sheet with the file. Closing it without sending is fine. */
  send: (uri: string) => Promise<void>;
};

export const devicePicture: Picture = {
  take: (view) => captureRef(view, { format: 'png', result: 'tmpfile' }),
  send: (uri) => Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' }),
};
