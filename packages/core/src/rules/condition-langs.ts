export const CONDITION_LANGS = ['es', 'en'] as const;
export type ConditionLang = (typeof CONDITION_LANGS)[number];
export type ConditionText = Record<ConditionLang, string>;
