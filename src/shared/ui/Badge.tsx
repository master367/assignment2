import React from 'react';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = React.memo(({ tone = 'neutral', children }) => {
  return (
    <span className={`tech-tag tech-tag-${tone}`}>
      <span className="status-dot" aria-hidden="true" />
      {children}
    </span>
  );
});

Badge.displayName = 'Badge';
