/**
 * What the visual editor can show of a condition: a list joined by «all» or «any», whose items are single conditions or one group of
 * them, each of which may be negated. Anything more elaborate is kept as it is.
 */
export type CmpOp = 'gte' | 'gt' | 'lte' | 'lt' | 'eq' | 'between';

export type RuleProblem =
  | 'id'
  | 'idTaken'
  | 'name'
  | 'condition'
  | 'number'
  | 'range'
  | 'date'
  | 'hours'
  | 'people'
  | 'years'
  | 'icon'
  | 'score'
  | 'weight'
  | 'emblem'
  | 'color';
