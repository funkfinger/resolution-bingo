import { appGroup } from './app-group';

describe('appGroup', () => {
  it('keeps nothing away from an iPhone, and never throws', () => {
    // Jest runs as iOS with no native module: the storage answers nothing.
    expect(() => appGroup.get('clipInvite')).not.toThrow();
    expect(appGroup.get('clipInvite') ?? null).toBeNull();
    expect(() => appGroup.remove('clipInvite')).not.toThrow();
  });
});
