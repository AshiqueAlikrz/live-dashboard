import { memo } from 'react';
import { SERVICES, STATUSES } from '../types/event';
import type { Filters, WindowSeconds } from '../types/stream';
import { SERVICE_LABELS, STATUS_META } from './labels';
import { SelectFilter } from './ui/SelectFilter';

interface FilterBarProps {
  filters: Filters;
  onChange: (filters: Filters) => void;
}

const WINDOWS: ReadonlyArray<{ value: WindowSeconds; label: string }> = [
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
  { value: 900, label: '15 min' },
];

export const FilterBar = memo(function FilterBar({ filters, onChange }: FilterBarProps) {
  return (
    <div className="filters" role="group" aria-label="Filters">
      <div className="segmented" role="group" aria-label="Time window">
        {WINDOWS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={filters.windowSeconds === value}
            onClick={() => onChange({ ...filters, windowSeconds: value })}
          >
            {label}
          </button>
        ))}
      </div>
      <SelectFilter
        label="Service"
        value={filters.service}
        values={['all', ...SERVICES]}
        onChange={(service) => onChange({ ...filters, service })}
        renderLabel={(value) => (value === 'all' ? 'All services' : SERVICE_LABELS[value])}
      />
      <SelectFilter
        label="Status"
        value={filters.status}
        values={['all', ...STATUSES]}
        onChange={(status) => onChange({ ...filters, status })}
        renderLabel={(value) => (value === 'all' ? 'All statuses' : STATUS_META[value].label)}
      />
    </div>
  );
});
