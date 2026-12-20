import * as React from 'react';
import { cn } from '@/lib/utils';

/** A settings or content panel: one titled block on the page. */
export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <section
      className={cn(
        'rounded-panel border border-border bg-card p-5 shadow-sm sm:p-6',
        className,
      )}
      {...props}
    />
  );
}

interface PanelHeaderProps {
  icon?: React.ReactNode;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  className?: string;
}

/** The heading row of a panel: icon, title, and an optional hint or action at the far edge. */
export function PanelHeader({ icon, title, hint, action, className }: PanelHeaderProps) {
  return (
    <div className={cn('mb-4 flex items-center gap-2.5', className)}>
      {icon ? (
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-primary/12 text-primary">
          {icon}
        </span>
      ) : null}
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
      {action ? <div className="ms-auto">{action}</div> : null}
    </div>
  );
}
