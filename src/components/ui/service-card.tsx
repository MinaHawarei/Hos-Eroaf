import * as React from 'react';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Link } from '@/lib/router';

interface ServiceCardProps {
  icon: React.ReactNode;
  title: string;
  note: string;
  href?: string;
  onClick?: () => void;
  badge?: string;
  cta?: string;
}

function CardBody({ icon, title, note, badge, cta, featured }: ServiceCardProps & { featured?: boolean }) {
  return (
    <>
      <span
        className={cn(
          'grid shrink-0 place-items-center rounded-[10px] border border-primary/25 bg-primary/10 text-primary',
          featured ? 'h-11 w-11' : 'h-9 w-9',
        )}
      >
        {icon}
      </span>
      <span className={cn('min-w-0', featured ? 'flex-1' : 'flex flex-col')}>
        <span className={cn('block font-bold text-foreground', featured ? 'text-[17px]' : 'text-[15px]')}>
          {title}
        </span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-muted-foreground">{note}</span>
      </span>
      {badge ? (
        <span className="shrink-0 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[11px] text-accent">
          {badge}
        </span>
      ) : null}
      {cta ? (
        <span className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-primary">
          {cta}
          <ArrowLeft className="h-3.5 w-3.5" />
        </span>
      ) : null}
    </>
  );
}

const base =
  'group flex rounded-[12px] border border-border bg-card text-start shadow-sm transition-all hover:-translate-y-px hover:border-primary/45';

/** One service on Home: what it is, what today's rite says, and where it opens. */
export function ServiceCard({ icon, title, note, href, onClick }: ServiceCardProps) {
  const className = cn(base, 'flex-col gap-2 p-4');
  if (href) {
    return (
      <Link href={href} className={className}>
        <CardBody icon={icon} title={title} note={note} />
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      <CardBody icon={icon} title={title} note={note} />
    </button>
  );
}

/** The day's main service: one full-width row above the rest. */
export function FeatureCard({ icon, title, note, href, onClick, badge, cta = 'عرض' }: ServiceCardProps) {
  const className = cn(
    base,
    'flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:gap-5',
  );
  if (href) {
    return (
      <Link href={href} className={className}>
        <CardBody icon={icon} title={title} note={note} badge={badge} cta={cta} featured />
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      <CardBody icon={icon} title={title} note={note} badge={badge} cta={cta} featured />
    </button>
  );
}
