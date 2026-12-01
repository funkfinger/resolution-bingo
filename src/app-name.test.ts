import appJson from '../app.json';

import { APP_NAME } from './app-name';

describe('APP_NAME', () => {
  it('is the name on the home screen', () => {
    expect(APP_NAME).toBe(appJson.expo.name);
  });
});
