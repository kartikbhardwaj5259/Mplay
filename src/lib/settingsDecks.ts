export type SettingsDeckId =
  | 'theme'
  | 'players'
  | 'equalizer'
  | 'display'
  | 'playback'
  | 'account';

export interface SettingsDeckMeta {
  id: SettingsDeckId;
  title: string;
  subtitle: string;
}

export const SETTINGS_DECKS: readonly SettingsDeckMeta[] = [
  {
    id: 'theme',
    title: 'Theme & Colors',
    subtitle: 'Daylight, Dark, Pure Black & glass accent',
  },
  {
    id: 'players',
    title: 'Players',
    subtitle: 'Mini bar & expanded artwork styling',
  },
  {
    id: 'equalizer',
    title: 'Equalizer',
    subtitle: '5-band frequency & bass boost',
  },
  {
    id: 'display',
    title: 'Display & UI',
    subtitle: 'Roboto weight, corners, nav & motion',
  },
  {
    id: 'playback',
    title: 'Playback & Data',
    subtitle: 'Search source, audio quality, sleep timer & data',
  },
  {
    id: 'account',
    title: 'Profile, Queries & Updates',
    subtitle: 'Profile, ask/complaint box & app updates',
  },
] as const;

export function getAdjacentSettingsDeck(
  current: SettingsDeckId,
  direction: -1 | 1
): SettingsDeckId {
  const idx = SETTINGS_DECKS.findIndex((d) => d.id === current);
  const safeIdx = idx === -1 ? 0 : idx;
  const nextIdx = (safeIdx + direction + SETTINGS_DECKS.length) % SETTINGS_DECKS.length;
  return SETTINGS_DECKS[nextIdx].id;
}
