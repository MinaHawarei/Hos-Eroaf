/** One unit of a mass deck: what it is called, and whether its text ships. */
export interface SeasonUnit {
  id: string;
  title: string;
  type: string;
  ready: boolean;
}

/** One mass deck of a season, in the deck's own slide order. */
export interface SeasonDeckOrder {
  deck: string;
  units: SeasonUnit[];
}

/** One season: its label and the mass decks that belong to it. */
export interface SeasonOrder {
  label: string;
  orders: SeasonDeckOrder[];
}
