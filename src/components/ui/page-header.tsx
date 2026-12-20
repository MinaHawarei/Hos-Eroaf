import * as React from 'react';
import { cn } from '@/lib/utils';

/** The top of a page: one mark, the title, and one line saying what the page is for. */
export function PageHeader({
  icon,
  title,
  subtitle,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-6 flex items-center gap-3.5', className)}>
      {icon ? (
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] border border-primary/25 bg-primary/12 text-primary">
          {icon}
        </span>
      ) : null}
      <div className="min-w-0">
        <h1 className="font-serif text-2xl font-bold leading-tight text-foreground sm:text-[26px]">{title}</h1>
        {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action ? <div className="ms-auto">{action}</div> : null}
    </div>
  );
}

/** One labelled value in a list (About, content versions). */
export function StatRow({ label, value, icon }: { label: string; value: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between rounded-[8px] bg-secondary px-3 py-2.5 text-sm last:mb-0">
      <span className="flex items-center gap-2 text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="font-semibold text-foreground">{value}</span>
    </div>
  );
}
