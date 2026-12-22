import { useCallback, useMemo } from 'react';
import { router } from '@/lib/router';
import { segmentsFor } from './mass';
import { resolveActions } from './resolveActions';
import { routeFor, type ServiceDay } from './routes';
import type { PlayerPosition, SegmentAction } from './types';

interface SegmentActionsOptions {
  position: PlayerPosition;
  /** The slides the player is walking: the segment rules read their boundaries from it. */
  deck: Array<{ section_name?: string }>;
  day: ServiceDay;
  /** The hand-off buttons are hidden while the stage is mirrored or chroma-keyed. */
  handoffsVisible: boolean;
}

/**
 * The single owner of the player's hand-offs: which one applies where the player
 * stands, where it goes, and which one the keyboard and the clicker trigger.
 */
export function useSegmentActions({ position, deck, day, handoffsVisible }: SegmentActionsOptions) {
  const { season, dayName } = day;
  const segments = useMemo(() => segmentsFor({ season, dayName }), [season, dayName]);

  const actions = useMemo(() => {
    const resolved = resolveActions(segments, deck, position);
    return handoffsVisible ? resolved : resolved.filter(action => action.tone === 'quiet');
  }, [segments, deck, handoffsVisible, position]);

  const activate = useCallback(
    (action: SegmentAction) => {
      router.visit(routeFor(action.destination, day));
    },
    [day]
  );

  // The hand-off is a click, never a key: Enter, Space and PageDown stay "next slide",
  // so a presenter walking the mass is never thrown into another service mid-flow.
  return { actions, activate };
}
