import React from 'react';

export function SkeletonKpis({ count = 12 }) {
  return (
    <section className="bi-kpis executive-kpis" aria-busy="true" aria-label="Loading dashboard metrics">
      {Array.from({ length: count }).map((_, idx) => (
        <div className="sh-kpi-skeleton" key={idx}>
          <div className="sh-kpi-skeleton-lines">
            <span className="sh-skeleton sh-kpi-label" />
            <span className="sh-skeleton sh-kpi-value" />
          </div>
          <span className="sh-skeleton sh-kpi-icon" />
        </div>
      ))}
    </section>
  );
}

export function SkeletonRows({ cols = 9, rows = 6 }) {
  return Array.from({ length: rows }).map((_, rIdx) => (
    <tr className="sh-row-skeleton" key={`sk-${rIdx}`} aria-hidden="true">
      {Array.from({ length: cols }).map((__, cIdx) => (
        <td key={cIdx}>
          <span className={`sh-skeleton sh-cell-bar ${cIdx % 3 === 2 ? 'short' : ''}`} />
        </td>
      ))}
    </tr>
  ));
}
