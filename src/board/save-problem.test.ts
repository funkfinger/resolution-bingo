import { saveProblem } from './save-problem';

describe('saveProblem', () => {
  it('knows a full phone from the error iOS gives', () => {
    const cocoa = new Error(
      'Failed to write value.Error Domain=NSCocoaErrorDomain Code=640 "You can’t save the file because the volume is out of space."',
    );
    expect(saveProblem(cocoa)).toBe('full');
    expect(
      saveProblem(new Error('Failed to write manifest.Error Domain=NSPOSIXErrorDomain Code=28')),
    ).toBe('full');
  });

  it('does not blame a full phone for anything else', () => {
    expect(saveProblem(new Error('Error Domain=NSCocoaErrorDomain Code=6400'))).toBe('failed');
    expect(saveProblem(new Error('Error Domain=NSCocoaErrorDomain Code=513'))).toBe('failed');
    expect(saveProblem('odd')).toBe('failed');
  });
});
