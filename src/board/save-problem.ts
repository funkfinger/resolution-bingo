/** Why the card isn't saved on this phone: there is no room left, or something else. */
export type SaveProblem = 'full' | 'failed';

/** iOS's own numbers for "no space left", as they come inside the storage error's text. */
const NO_ROOM = /NSCocoaErrorDomain Code=640\b|NSPOSIXErrorDomain Code=28\b/;

export function saveProblem(error: unknown): SaveProblem {
  return NO_ROOM.test(error instanceof Error ? error.message : String(error)) ? 'full' : 'failed';
}

/** What the card says under it until it is saved again. */
export const SAVE_COPY: Record<SaveProblem, string> = {
  full: 'Your phone is full, so your latest changes aren’t saved on it yet. Free up a little space, then come back!',
  failed: 'Your latest changes aren’t saved on this phone yet. We’ll keep trying as you go.',
};
