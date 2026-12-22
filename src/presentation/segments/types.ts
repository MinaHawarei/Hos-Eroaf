/**
 * The segment model.
 *
 * A service is played as a sequence of segments. A segment can hand off to
 * another service when the player reaches its start or its end, and each
 * hand-off is data: a label, a hint and a destination. Nothing here knows how a
 * button looks, and the player component knows nothing about liturgy.
 */

/** A slide, as far as the segment rules care. */
export interface SlideLike {
  section_name?: string;
}

/** The service a segment belongs to. */
export type ServiceKind = 'liturgy' | 'agpeya' | 'incense' | 'psalmody' | 'lectionary';

/** Where a hand-off sends the player. */
export type SegmentDestination =
  | { service: 'agpeya'; hour: string }
  | { service: 'liturgy'; start: 'begin' | 'mass' }
  | { service: 'incense'; kind: 'matins' };

/** A button the player offers at a segment boundary. */
export interface SegmentAction {
  id: string;
  label: string;
  /** The tooltip: what happens when it is pressed. */
  hint: string;
  tone: 'primary' | 'gold' | 'quiet';
  destination: SegmentDestination;
}

/** A stretch of a service that hands off at its start or at its end. */
export interface Segment {
  id: string;
  service: ServiceKind;
  /** True for the slide the segment opens on. */
  startsAt?: (slide: SlideLike) => boolean;
  /** True for the slide the segment closes on. */
  endsAt?: (slide: SlideLike) => boolean;
  /** Shown when the player stands on the segment's first slide. */
  startAction?: SegmentAction;
  /** Shown when the player stands on the segment's last slide. */
  endAction?: SegmentAction;
}

/** Where the player is, in the terms the segment rules use. */
export interface PlayerPosition {
  service: ServiceKind;
  slide?: SlideLike;
  slideIndex: number;
  slideCount: number;
  pageIndex: number;
  pageCount: number;
}
