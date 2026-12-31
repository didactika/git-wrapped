export type Dict = Record<string, string>;

/** `num` writes the variables that are numbers; the plural is still chosen by the number itself. */
export type TFn = (key: string, vars?: Record<string, string | number>, num?: (v: number) => string) => string;
