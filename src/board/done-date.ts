/** Midnight at the start of a date's day, on the phone's clock. */
function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * When a goal was done, said the way a person would: "Done today", "Done
 * yesterday", "Done on December 3", and with the year once it isn't this
 * year. Days are the phone's own days, and the date is written the way the
 * phone's language writes dates unless a `locale` is given.
 */
export function doneLine(completedAt: string, now: Date = new Date(), locale?: string): string {
  const done = new Date(completedAt);
  // Rounded, because a day with a clock change is not 24 hours long.
  const daysAgo = Math.round((startOfDay(now) - startOfDay(done)) / 86_400_000);
  if (daysAgo === 0) return 'Done today';
  if (daysAgo === 1) return 'Done yesterday';
  const date = done.toLocaleDateString(locale, {
    month: 'long',
    day: 'numeric',
    year: done.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
  return `Done on ${date}`;
}
