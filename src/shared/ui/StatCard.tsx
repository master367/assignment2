import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'accent';
  icon?: React.ReactNode;
}

export const StatCard: React.FC<StatCardProps> = React.memo(({
  label,
  value,
  hint,
  tone = 'default',
}) => {
  return (
    <article className={`stat-cell stat-cell-${tone}`}>
      <div className="stat-cell-value">{value}</div>
      <div className="stat-cell-label">{label}</div>
      {hint && <div className="stat-cell-hint">{hint}</div>}
    </article>
  );
});

StatCard.displayName = 'StatCard';
