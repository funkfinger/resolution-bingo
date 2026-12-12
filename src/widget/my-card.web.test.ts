import { EMPTY_CARD } from './card-widget';
import MyCard from './my-card.web';

describe('the widget on the web', () => {
  it('takes a card and does nothing with it, without loading SwiftUI', () => {
    expect(() => MyCard.updateSnapshot(EMPTY_CARD)).not.toThrow();
  });
});
