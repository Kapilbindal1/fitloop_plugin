import { describe, expect, test } from 'claude-code/testing';

import { ACTIVITIES, reminderText } from './reminder';

const EXPECTED_ACTIVITIES = [
  {
    name: 'Seated shoulder rolls',
    minutes: 2,
    how: 'Roll your shoulders back five times, then forward five times.',
  },
  {
    name: 'Standing calf raises',
    minutes: 5,
    how: 'Hold your desk and rise slowly onto your toes ten times. Rest, then do two more rounds.',
  },
  {
    name: 'Seated side stretch',
    minutes: 2,
    how: 'Lean gently to one side for three slow breaths, then the other.',
  },
  {
    name: 'Hallway loop',
    minutes: 5,
    how: 'Walk an easy loop of your floor or hallway.',
  },
  {
    name: 'Doorway chest opener',
    minutes: 2,
    how: 'Rest your forearms on a door frame and step forward until you feel a gentle stretch.',
  },
  {
    name: 'Seated ankle and foot routine',
    minutes: 5,
    how: 'Circle each ankle ten times each way, then point and flex each foot.',
  },
  {
    name: 'Walk for a glass of water',
    minutes: 2,
    how: 'Walk to the nearest water and take the longer way back.',
  },
  {
    name: 'Seated hip and back stretch',
    minutes: 5,
    how: 'Lean forward a little with a straight back, then twist gently to each side.',
  },
  {
    name: 'Standing side reach',
    minutes: 2,
    how: 'Raise one arm overhead and lean gently to the other side, three times each way.',
  },
  {
    name: 'Seated step-and-swing',
    minutes: 5,
    how: 'March your knees, tap your heels in front, then tap your toes to the sides.',
  },
  {
    name: 'Stand and shake out',
    minutes: 2,
    how: 'Shake out your arms, then each leg, then take three slow breaths.',
  },
  {
    name: 'Standing leg stretch',
    minutes: 5,
    how: 'With your hands on the desk, step one foot back and press the heel down. Switch legs.',
  },
  {
    name: 'Seated marching',
    minutes: 2,
    how: 'Lift your knees in turn, as if marching, at an easy pace.',
  },
] as const;

const LINK = 'https://fitloop.whitenapp.cloud';
const HEADING = "It's time for exercise!";

describe('ACTIVITIES', () => {
  test('contains exactly the 13 PRD Appendix A activities with matching names, lengths, and text', () => {
    expect(ACTIVITIES.length).toBe(13);
    expect(ACTIVITIES).toEqual(EXPECTED_ACTIVITIES);
  });

  test('contains no medical, weight-loss, or shaming wording', () => {
    const forbidden = /\b(burn|calories|weight|fat|skinny|lazy|guilt|shame|cure|treat|diagnos|prescrib|medical|disease|pain)\b/i;
    for (let i = 0; i < ACTIVITIES.length; i += 1) {
      const msg = reminderText(i);
      expect(forbidden.test(msg)).toBe(false);
    }
  });
});

describe('reminderText', () => {
  test('produces exact word-for-word format with heading, activity, length, link, then how-to', () => {
    for (let i = 0; i < EXPECTED_ACTIVITIES.length; i += 1) {
      const expected = EXPECTED_ACTIVITIES[i]!;
      const msg = reminderText(i);
      const exact = `${HEADING} ${expected.name} (${expected.minutes} min) ${LINK} ${expected.how}`;
      expect(msg).toBe(exact);
      expect(msg.indexOf(HEADING)).toBe(0);
      expect(msg.indexOf(LINK)).toBeLessThan(msg.indexOf(expected.how));
    }
  });

  test('shows 13 different activities in a row and repeats the first on the 14th', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 13; i += 1) {
      seen.add(reminderText(i));
    }
    expect(seen.size).toBe(13);
    expect(reminderText(13)).toBe(reminderText(0));
    expect(reminderText(26)).toBe(reminderText(0));
    expect(reminderText(14)).toBe(reminderText(1));
  });

  test('handles negative and non-finite positions safely', () => {
    expect(reminderText(-1)).toBe(reminderText(12));
    expect(reminderText(Number.NaN)).toBe(reminderText(0));
    expect(reminderText(Number.POSITIVE_INFINITY)).toBe(reminderText(0));
  });
});
