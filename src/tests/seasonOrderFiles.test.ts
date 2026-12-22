import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import golden from './fixtures/seasonOrders.golden.json';
import { SEASON_KEYS, loadSeasonOrder, seasonOrderLoader } from '../core/liturgy/seasonOrders';

/**
 * The table used to be one file. It is now one file per season, loaded by the
 * season the Coptic date selects. This test holds the split to the table it came
 * from: same seasons, same decks in the same order, same unit ids in the same
 * order — nothing added, nothing dropped, nothing reordered.
 */
describe('one config file per season', () => {
  const piecesDir = path.join(process.cwd(), 'resources', 'content', 'pieces');
  const pieceIndex = JSON.parse(fs.readFileSync(path.join(piecesDir, 'index.json'), 'utf-8')) as Record<string, string>;

  it('has a file for every season in the recorded table', () => {
    expect([...SEASON_KEYS].sort()).toEqual(Object.keys(golden).sort());
  });

  it('resolves each season to the same decks and unit sequence as the single table', async () => {
    for (const [key, expected] of Object.entries(golden)) {
      const season = await loadSeasonOrder(key);
      expect(season, key).toBeDefined();
      expect(season!.label, key).toBe(expected.label);
      expect(season!.orders.map((order) => order.deck), key).toEqual(expected.decks.map((deck) => deck.deck));
      expect(
        season!.orders.map((order) => order.units.map((unit) => unit.id)),
        key,
      ).toEqual(expected.decks.map((deck) => deck.units));
    }
  });

  it('loads a season only when it is asked for', () => {
    expect(seasonOrderLoader('s05-ayd-almylad')).toBeTypeOf('function');
    expect(seasonOrderLoader('no-such-season')).toBeUndefined();
  });

  it('marks a unit ready exactly when its text ships', async () => {
    for (const key of SEASON_KEYS) {
      const season = await loadSeasonOrder(key);
      for (const order of season!.orders) {
        for (const unit of order.units) {
          const file = pieceIndex[unit.id];
          const ships = Boolean(file) && fs.existsSync(path.join(piecesDir, file.split('#')[0]));
          expect(unit.ready, `${key} ${unit.id}`).toBe(ships);
        }
      }
    }
  });
});
