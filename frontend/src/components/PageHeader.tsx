import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

/**
 * Consistent page header used across every QuadCode view.
 * No uppercase eyebrows, no marketing taglines, no decorative icons.
 */
export default function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
      <div className="space-y-1 min-w-0">
        <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.015em] text-text leading-[1.3]">
          {title}
        </h1>
        {description && (
          <p className="text-[13px] text-text-muted leading-[1.5] truncate sm:whitespace-normal">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
