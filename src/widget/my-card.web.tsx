import type { CardWidgetProps } from './card-widget';

/**
 * The web's stand-in for `my-card.tsx`. A browser has no Home Screen widget, and the real one's
 * SwiftUI pieces (`@expo/ui`) throw as soon as they are loaded on the web, which stopped the
 * whole app opening in a browser. Metro picks this file over `my-card.tsx` on the web.
 */
const MyCard = {
  updateSnapshot(_props: CardWidgetProps): void {},
};

export default MyCard;
