import { describe, expect, test } from 'claude-code/testing';

import { ACTIVITIES, activityAt, activityById, formatRemaining, HEADING, KEY_HINT, LINK } from './reminder';

const EXPECTED_ACTIVITIES = [
  {
    id: 'desk-shoulder-rolls-2',
    name: 'Seated shoulder rolls',
    minutes: 2,
    how: 'Roll your shoulders back five times, then forward five times.',
  },
  {
    id: 'desk-calf-raises-5',
    name: 'Standing calf raises',
    minutes: 5,
    how: 'Hold your desk and rise slowly onto your toes ten times. Rest, then do two more rounds.',
  },
  {
    id: 'stretch-seated-side-2',
    name: 'Seated side stretch',
    minutes: 2,
    how: 'Lean gently to one side for three slow breaths, then the other.',
  },
  {
    id: 'walk-hallway-loop-5',
    name: 'Hallway loop',
    minutes: 5,
    how: 'Walk an easy loop of your floor or hallway.',
  },
  {
    id: 'stretch-standing-chest-2',
    name: 'Doorway chest opener',
    minutes: 2,
    how: 'Rest your forearms on a door frame and step forward until you feel a gentle stretch.',
  },
  {
    id: 'desk-ankle-circles-5',
    name: 'Seated ankle and foot routine',
    minutes: 5,
    how: 'Circle each ankle ten times each way, then point and flex each foot.',
  },
  {
    id: 'walk-water-break-2',
    name: 'Walk for a glass of water',
    minutes: 2,
    how: 'Walk to the nearest water and take the longer way back.',
  },
  {
    id: 'stretch-seated-hips-5',
    name: 'Seated hip and back stretch',
    minutes: 5,
    how: 'Lean forward a little with a straight back, then twist gently to each side.',
  },
  {
    id: 'desk-standing-reach-2',
    name: 'Standing side reach',
    minutes: 2,
    how: 'Raise one arm overhead and lean gently to the other side, three times each way.',
  },
  {
    id: 'walk-seated-steps-5',
    name: 'Seated step-and-swing',
    minutes: 5,
    how: 'March your knees, tap your heels in front, then tap your toes to the sides.',
  },
  {
    id: 'reset-standing-shake-2',
    name: 'Stand and shake out',
    minutes: 2,
    how: 'Shake out your arms, then each leg, then take three slow breaths.',
  },
  {
    id: 'stretch-standing-legs-5',
    name: 'Standing leg stretch',
    minutes: 5,
    how: 'With your hands on the desk, step one foot back and press the heel down. Switch legs.',
  },
  {
    id: 'walk-seated-march-2',
    name: 'Seated marching',
    minutes: 2,
    how: 'Lift your knees in turn, as if marching, at an easy pace.',
  },
] as const;

describe('ACTIVITIES', () => {
  test('contains exactly the 13 PRD Appendix A activities with matching names, lengths, and text', () => {
    expect(ACTIVITIES.length).toBe(13);
    expect(ACTIVITIES).toEqual(EXPECTED_ACTIVITIES);
  });

  test('contains no medical, weight-loss, or shaming wording', () => {
    const forbidden = /\b(burn|calories|weight|fat|skinny|lazy|guilt|shame|cure|treat|diagnos|prescrib|medical|disease|pain)\b/i;
    for (const activity of ACTIVITIES) {
      expect(forbidden.test(`${HEADING} ${activity.name} ${activity.how} ${KEY_HINT}`)).toBe(false);
    }
  });
});

describe('reminder content', () => {
  test('keeps the heading and the website address word for word', () => {
    expect(HEADING).toBe("It's time for exercise!");
    expect(LINK).toBe('https://fitloop.whitenapp.cloud');
    expect(KEY_HINT).toContain('1');
    expect(KEY_HINT).toContain('2');
  });

  test('shows 13 different activities in a row and repeats the first on the 14th', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 13; i += 1) {
      seen.add(activityAt(i).name);
    }
    expect(seen.size).toBe(13);
    expect(activityAt(13)).toBe(activityAt(0));
    expect(activityAt(26)).toBe(activityAt(0));
    expect(activityAt(14)).toBe(activityAt(1));
  });

  test('handles negative and non-finite positions safely', () => {
    expect(activityAt(-1)).toBe(activityAt(12));
    expect(activityAt(Number.NaN)).toBe(activityAt(0));
    expect(activityAt(Number.POSITIVE_INFINITY)).toBe(activityAt(0));
  });

  test('writes the time left as mm:ss, rounding a part second up', () => {
    expect(formatRemaining(300_000)).toBe('05:00');
    expect(formatRemaining(120_000)).toBe('02:00');
    expect(formatRemaining(61_000)).toBe('01:01');
    expect(formatRemaining(59_001)).toBe('01:00');
    expect(formatRemaining(1)).toBe('00:01');
    expect(formatRemaining(0)).toBe('00:00');
    expect(formatRemaining(-5_000)).toBe('00:00');
  });

  test('finds each activity by its website id and returns undefined for unknown ids', () => {
    for (const activity of EXPECTED_ACTIVITIES) {
      expect(activityById(activity.id)).toEqual(activity);
    }
    expect(activityById('unknown-exercise')).toBeUndefined();
    expect(activityById('')).toBeUndefined();
  });
});
