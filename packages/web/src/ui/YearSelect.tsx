/** From this many years on, a row of buttons for them does not fit a phone: a menu takes its place. */
export const MANY_YEARS = 4;

/** One year among many, as a menu that shows the chosen one. `options` come in the order they are offered, the newest first. */
export function YearSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <select
      class="form-select year-select"
      aria-label={label}
      value={value}
      onChange={(e) => onChange((e.target as HTMLSelectElement).value)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
