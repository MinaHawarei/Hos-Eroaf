import type { PlayerPosition, Segment, SegmentAction, SlideLike } from './types';

/** Where a segment sits in a deck: the first and last slide it covers. */
interface SegmentExtent {
  segment: Segment;
  firstIndex: number;
  lastIndex: number;
}

/** The last slide a predicate matches, or -1. */
function lastIndexMatching(deck: SlideLike[], matches: (slide: SlideLike) => boolean): number {
  for (let index = deck.length - 1; index >= 0; index -= 1) {
    if (matches(deck[index])) return index;
  }
  return -1;
}

/** The segments of one service, with the slides each one covers. */
function extents(segments: Segment[], deck: SlideLike[], service: PlayerPosition['service']): SegmentExtent[] {
  const own = segments.filter(segment => segment.service === service);
  const starts = own
    .map(segment => ({
      segment,
      // A segment without a start slide covers the whole service: the hours and the incense are like that.
      firstIndex: segment.startsAt ? deck.findIndex(slide => segment.startsAt?.(slide) === true) : 0,
    }))
    .filter(entry => entry.firstIndex >= 0)
    .sort((a, b) => a.firstIndex - b.firstIndex);

  return starts.map((entry, index) => ({
    segment: entry.segment,
    firstIndex: entry.firstIndex,
    // A segment that names its own closing slide ends there; otherwise it runs up to the next one.
    lastIndex: entry.segment.endsAt
      ? lastIndexMatching(deck, entry.segment.endsAt)
      : index + 1 < starts.length ? starts[index + 1].firstIndex - 1 : deck.length - 1,
  })).filter(entry => entry.lastIndex >= entry.firstIndex);
}

/** The segment the player stands in, if the deck carries one. */
function segmentAt(segments: Segment[], deck: SlideLike[], position: PlayerPosition): SegmentExtent | null {
  let current: SegmentExtent | null = null;
  for (const extent of extents(segments, deck, position.service)) {
    if (position.slideIndex >= extent.firstIndex && position.slideIndex <= extent.lastIndex) current = extent;
  }
  return current;
}

/**
 * The hand-offs that apply where the player stands, in the order they are shown.
 * The first one is the default action of the keyboard and the presenter's clicker.
 *
 * A segment's start action shows on the first page of its first slide; its end
 * action shows on the last page of its last slide.
 */
export function resolveActions(segments: Segment[], deck: SlideLike[], position: PlayerPosition): SegmentAction[] {
  if (deck.length === 0) return [];
  const extent = segmentAt(segments, deck, position);
  if (!extent) return [];

  const actions: SegmentAction[] = [];
  const onFirstPage = position.slideIndex === extent.firstIndex && position.pageIndex === 0;
  const onLastPage = position.slideIndex === extent.lastIndex
    && position.pageIndex === Math.max(1, position.pageCount) - 1;

  if (onFirstPage && extent.segment.startAction) actions.push(extent.segment.startAction);
  if (onLastPage && extent.segment.endAction) actions.push(extent.segment.endAction);
  return actions;
}

/** The slide a segment starts at, or 0 when the deck does not carry it. */
export function indexOfSegmentStart(segments: Segment[], deck: SlideLike[], segmentId: string): number {
  const segment = segments.find(candidate => candidate.id === segmentId);
  if (!segment?.startsAt) return 0;
  const index = deck.findIndex(slide => segment.startsAt?.(slide) === true);
  return index > 0 ? index : 0;
}
