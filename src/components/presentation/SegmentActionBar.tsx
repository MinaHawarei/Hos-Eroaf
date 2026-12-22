import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SegmentAction } from '@/presentation/segments/types';

interface SegmentActionBarProps {
  actions: SegmentAction[];
  onActivate: (action: SegmentAction) => void;
}

/**
 * The two hand-offs are told apart by colour, so a presenter knows which way he
 * is going without reading: maroon opens a service, gold returns to the mass.
 * The sizes are the mockup's, read against the stage height so they hold on a
 * laptop and on a projector alike.
 */
const TONE_CLASSES: Record<SegmentAction['tone'], string> = {
  primary: 'border-2 border-[#C9A34E] bg-[#8B2E2E] text-[#FDF9ED] shadow-[0_10px_24px_-12px_rgba(139,46,46,0.9)] hover:bg-[#7A2626]',
  gold: 'border-2 border-[#B08A3E] bg-[#C9A34E] text-[#4A2418] shadow-[0_10px_24px_-12px_rgba(201,163,78,0.9)] hover:bg-[#BE9847]',
  quiet: 'border border-border bg-transparent text-muted-foreground hover:bg-muted',
};

export function SegmentActionBar({ actions, onActivate }: SegmentActionBarProps) {
  if (actions.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-center gap-3 pb-[34px]">
      {actions.map(action => {
        const forward = action.destination.service !== 'incense';
        const Icon = forward ? ChevronLeft : ChevronRight;
        if (action.tone === 'quiet') {
          return (
            <Button
              key={action.id}
              variant="ghost"
              className={`pointer-events-auto h-[clamp(34px,4.6vh,52px)] gap-1.5 rounded-full px-3 text-[clamp(11px,1.5vh,16px)] font-bold ${TONE_CLASSES.quiet}`}
              onClick={() => onActivate(action)}
              title={action.hint}
            >
              <Icon className="h-5 w-5 rtl:rotate-0" />
              <span>{action.label}</span>
            </Button>
          );
        }
        return (
          <Button
            key={action.id}
            className={`pointer-events-auto flex h-[clamp(46px,7.2vh,86px)] min-w-[clamp(210px,22vw,340px)] flex-col items-center justify-center gap-0.5 rounded-full px-6 ${TONE_CLASSES[action.tone]}`}
            onClick={() => onActivate(action)}
            title={action.hint}
          >
            <span className="flex items-center gap-2 text-[clamp(15px,2.6vh,32px)] font-bold leading-tight">
              <span>{action.label}</span>
              <Icon className="h-[1em] w-[1em] rtl:rotate-0" />
            </span>
            <span className="text-[clamp(10px,1.55vh,20px)] font-normal opacity-80">{action.hint}</span>
          </Button>
        );
      })}
    </div>
  );
}
