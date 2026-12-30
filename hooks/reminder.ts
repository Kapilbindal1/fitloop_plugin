export interface Activity {
  id: string;
  name: string;
  minutes: 2 | 5;
  how: string;
}

export const HEADING = "It's time for exercise!";
export const LINK = 'https://fitloop.whitenapp.cloud';
export const KEY_HINT = 'Keys: 1 Start, 2 Snooze';

export const ACTIVITIES: readonly Activity[] = [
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
];

/** The activity at a rotation position, wrapping past either end of the list. */
export function activityAt(position: number): Activity {
  const count = ACTIVITIES.length;
  const normalized = Number.isFinite(position)
    ? ((Math.trunc(position) % count) + count) % count
    : 0;
  return ACTIVITIES[normalized] ?? ACTIVITIES[0]!;
}

/** The activity matching a website id, or undefined when unknown. */
export function activityById(id: string): Activity | undefined {
  return ACTIVITIES.find((activity) => activity.id === id);
}

/** Time left as mm:ss, rounding a part second up so 00:00 is never shown early. */
export function formatRemaining(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}
