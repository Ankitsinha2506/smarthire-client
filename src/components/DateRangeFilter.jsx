import React, { useEffect, useRef } from 'react';
import { rangeOptions } from '../dateRanges';

export default function DateRangeFilter({ value, onChange }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const activeBtn = containerRef.current?.querySelector('button[aria-pressed="true"]');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [value]);

  return (
    <div
      ref={containerRef}
      className="period-selector"
      role="group"
      aria-label="Date range"
    >
      {rangeOptions.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
