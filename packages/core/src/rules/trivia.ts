export const TRIVIA_IDS = [
  'palindrome',
  'sunday',
  'newYear',
  'christmas',
  'newYearsEve',
  'perseids',
  'sameSecond',
  'oneLineFix',
] as const;
export type TriviaId = (typeof TRIVIA_IDS)[number];
