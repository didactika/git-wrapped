/**
 * The values a rule of your own chooses from. The drawings themselves
 * (icons, figures and the outline of each shape) belong to the web.
 */

/** Shapes of a badge. Without one, each design draws its own. */
export const BADGE_SHAPES = ['hexagon', 'shield', 'circle', 'medal', 'rosette', 'diamond', 'star', 'patch'] as const;
export type BadgeShape = (typeof BADGE_SHAPES)[number];

/** Colours of the palette a rule may choose. Without one (or with “auto”), the colour is the design's. */
export const RULE_COLORS = ['blue', 'orange', 'mint', 'pink', 'lemon', 'violet', 'cyan'] as const;
export type RuleColor = (typeof RULE_COLORS)[number];

export const isBadgeShape = (v: unknown): v is BadgeShape => (BADGE_SHAPES as readonly unknown[]).includes(v);
export const isRuleColor = (v: unknown): v is RuleColor => (RULE_COLORS as readonly unknown[]).includes(v);

/** Days of the week a condition may name, from Monday (the order of `rhythm.weekdays`). */
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];
