import { MAX_TITLE_LENGTH } from '@/components/square-editor';

import { SAMPLE_GOALS, pickSampleGoal } from './sample-goals';

describe('SAMPLE_GOALS', () => {
  it('is a long list', () => {
    expect(SAMPLE_GOALS.length).toBeGreaterThanOrEqual(100);
  });

  it('has no repeats, ignoring case', () => {
    const seen = new Set(SAMPLE_GOALS.map((goal) => goal.toLowerCase()));
    expect(seen.size).toBe(SAMPLE_GOALS.length);
  });

  it('only holds goals that fit a square as they are', () => {
    for (const goal of SAMPLE_GOALS) {
      expect(goal).toBe(goal.trim());
      expect(goal).not.toBe('');
      expect(goal.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
    }
  });
});

describe('pickSampleGoal', () => {
  const goals = ['Fly a kite', 'Go bowling', 'Ride a horse'];

  it('picks from the whole list by default', () => {
    expect(SAMPLE_GOALS).toContain(pickSampleGoal());
  });

  it('uses the random source to choose', () => {
    expect(pickSampleGoal([], () => 0, goals)).toBe('Fly a kite');
    expect(pickSampleGoal([], () => 0.5, goals)).toBe('Go bowling');
    expect(pickSampleGoal([], () => 0.99, goals)).toBe('Ride a horse');
  });

  it('stays inside the list even if the random source returns 1', () => {
    expect(pickSampleGoal([], () => 1, goals)).toBe('Ride a horse');
  });

  it('skips goals to avoid, ignoring case and spaces', () => {
    expect(pickSampleGoal(['  fly a KITE ', 'Go bowling'], () => 0, goals)).toBe('Ride a horse');
  });

  it('starts over once everything is used, without repeating the last one', () => {
    const avoid = ['Fly a kite', 'Ride a horse', 'Go bowling'];
    expect(pickSampleGoal(avoid, () => 0, goals)).toBe('Fly a kite');
    expect(pickSampleGoal(avoid, () => 0.99, goals)).toBe('Ride a horse');
  });

  it('still answers when the only goal was the last one shown', () => {
    expect(pickSampleGoal(['Fly a kite'], () => 0, ['Fly a kite'])).toBe('Fly a kite');
  });

  it('never repeats until the list runs out', () => {
    const shown: string[] = [];
    for (let i = 0; i < SAMPLE_GOALS.length; i += 1) shown.push(pickSampleGoal(shown));
    expect(new Set(shown).size).toBe(SAMPLE_GOALS.length);
  });
});
