export interface Cat {
  key: string;
  label: string;
  long: string;
}

export interface CatSeries {
  key: string;
  name: string;
  color: string;
  values: (number | null)[];
  dash?: boolean;
}

export interface CatPin {
  cat: number;
  series: string | null;
}
