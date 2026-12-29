export interface Activity {
  name: string;
  minutes: 2 | 5;
  how: string;
}

const HEADING = "It's time for exercise!";
const LINK = 'https://fitloop.whitenapp.cloud';

export const ACTIVITIES: readonly Activity[] = [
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
];

export function reminderText(position: number): string {
  const count = ACTIVITIES.length;
  const normalized = Number.isFinite(position)
    ? ((Math.trunc(position) % count) + count) % count
    : 0;
  const activity = ACTIVITIES[normalized] ?? ACTIVITIES[0]!;
  return `${HEADING} ${activity.name} (${activity.minutes} min) ${LINK} ${activity.how}`;
}
