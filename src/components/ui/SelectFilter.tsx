import type { ReactNode } from 'react';

interface SelectFilterProps<T extends string | number> {
  label: string;
  value: T;
  values: readonly T[];
  onChange: (value: T) => void;
  renderLabel: (value: T) => ReactNode;
}

export function SelectFilter<T extends string | number>({
  label,
  value,
  values,
  onChange,
  renderLabel,
}: SelectFilterProps<T>) {
  return (
    <label className="select-filter">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => {
          const selected = values.find((item) => String(item) === event.target.value);
          if (selected !== undefined) onChange(selected);
        }}
      >
        {values.map((item) => (
          <option key={item} value={item}>
            {renderLabel(item)}
          </option>
        ))}
      </select>
    </label>
  );
}
