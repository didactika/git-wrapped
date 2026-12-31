import { hashStr } from '../theory';

export const LANG_VOICES = ['pluck', 'bell', 'marimba', 'keys', 'blip', 'glass', 'brass'];
/** The instrument that stands for a programming language: the same one every time. */
export const pickVoice = (name: string, voices: string[]): string =>
  voices[hashStr(name.toLowerCase()) % voices.length] as string;
export const languageVoice = (name: string): string => pickVoice(name, LANG_VOICES);
