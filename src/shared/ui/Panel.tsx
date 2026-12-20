import React from 'react';

interface PanelProps {
  title: string;
  subtitle?: string;
  indexTag?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const Panel: React.FC<PanelProps> = React.memo(({
  title,
  subtitle,
  actions,
  children,
  className = '',
}) => {
  return (
    <section className={`panel ${className}`.trim()}>
      <header className="panel-header">
        <div className="panel-title-wrap">
          <h2 className="panel-title">{title}</h2>
          {subtitle && <p className="panel-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="panel-actions">{actions}</div>}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
});

Panel.displayName = 'Panel';
