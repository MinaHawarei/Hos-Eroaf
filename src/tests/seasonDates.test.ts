import { describe, expect, it } from 'vitest';
import { SEASON_DATE_RULES, PENDING_DATES, seasonForDay } from '../core/liturgy/seasons';
import { loadSeasonOrder, SEASON_KEYS } from '../core/liturgy/seasonOrders';

describe('season orders generated from the decks', () => {
  it('has one entry per season folder of the library', () => {
    expect(SEASON_KEYS.length).toBe(28);
  });

  it('gives a multi-day season one order per mass deck', async () => {
    expect((await loadSeasonOrder('s14-albskha'))?.orders.length).toBe(8);
    expect((await loadSeasonOrder('s11-alswm-alkbyr-w-swm-nynwa'))?.orders.length).toBe(5);
  });

  it('every order carries its deck name and units in slide order', async () => {
    for (const key of SEASON_KEYS) {
      const season = await loadSeasonOrder(key);
      expect(season, key).toBeDefined();
      for (const order of season!.orders) {
        expect(order.deck.length).toBeGreaterThan(0);
        expect(order.units.length).toBeGreaterThan(0);
      }
    }
  });

  it('covers every season that has a mass deck by a date rule or a stated reason', async () => {
    const withMass: string[] = [];
    for (const key of SEASON_KEYS) {
      const season = await loadSeasonOrder(key);
      if (season && season.orders.length > 0) withMass.push(key);
    }
    const covered = new Set(SEASON_DATE_RULES.map((r) => r.key));
    const pending = new Set(PENDING_DATES.map((p) => p.key));
    for (const key of withMass) {
      expect(covered.has(key) || pending.has(key), key).toBe(true);
    }
  });
});

describe('season selection by date', () => {
  it('picks the movable seasons from the Easter offset', () => {
    expect(seasonForDay({ copticMonth: 6, copticDay: 20, easterOffset: -68 })).toBe('s11-alswm-alkbyr-w-swm-nynwa');
    expect(seasonForDay({ copticMonth: 7, copticDay: 20, easterOffset: -30 })).toBe('s11-alswm-alkbyr-w-swm-nynwa');
    expect(seasonForDay({ copticMonth: 7, copticDay: 28, easterOffset: -3 })).toBe('s14-albskha');
    expect(seasonForDay({ copticMonth: 7, copticDay: 31, easterOffset: 0 })).toBe('s15-ayd-alkyama');
    expect(seasonForDay({ copticMonth: 8, copticDay: 10, easterOffset: 20 })).toBe('s16-alkhmasyn-hta-ayd-alsawd');
    expect(seasonForDay({ copticMonth: 8, copticDay: 29, easterOffset: 39 })).toBe('s17-ayd-alsawd-ela-alansra');
    expect(seasonForDay({ copticMonth: 9, copticDay: 8, easterOffset: 48 })).toBe('s17-ayd-alsawd-ela-alansra');
    expect(seasonForDay({ copticMonth: 9, copticDay: 9, easterOffset: 49 })).toBe('s18-ayd-alansra-w-slaa-alsgda');
    expect(seasonForDay({ copticMonth: 9, copticDay: 20, easterOffset: 60, inApostlesFast: true })).toBe('s20-swm-alrsl');
  });

  it('does not call a day outside the Apostles window a fast of the apostles', () => {
    expect(seasonForDay({ copticMonth: 10, copticDay: 20, easterOffset: 60, inApostlesFast: false })).toBe('s00-alkdas-alsnwa');
  });

  it('picks the fixed feasts by their Coptic day', () => {
    expect(seasonForDay({ copticMonth: 1, copticDay: 1, easterOffset: null })).toBe('s01-ayd-alnyrwz-ela-16-twt');
    expect(seasonForDay({ copticMonth: 1, copticDay: 17, easterOffset: null })).toBe('s02-ayd-alslyb');
    expect(seasonForDay({ copticMonth: 4, copticDay: 10, easterOffset: null })).toBe('s03-shhr-kyhk');
    expect(seasonForDay({ copticMonth: 4, copticDay: 29, easterOffset: null })).toBe('s05-ayd-almylad');
    expect(seasonForDay({ copticMonth: 5, copticDay: 6, easterOffset: null })).toBe('s07-ayd-alkhtan-6-twbh');
    expect(seasonForDay({ copticMonth: 5, copticDay: 11, easterOffset: null })).toBe('s09-ayd-alghtas');
    expect(seasonForDay({ copticMonth: 5, copticDay: 13, easterOffset: null })).toBe('s10-ayd-ars-kana-alglyl-13-twbh');
    expect(seasonForDay({ copticMonth: 6, copticDay: 8, easterOffset: null })).toBe('s12-ayd-dkhwl-almsyh-alhykl-8-am');
    expect(seasonForDay({ copticMonth: 7, copticDay: 29, easterOffset: null })).toBe('s13-ayd-albshara-29-brmhat');
    expect(seasonForDay({ copticMonth: 9, copticDay: 24, easterOffset: null })).toBe('s19-ayd-dkhwl-almsyh-ard-msr-24-');
    expect(seasonForDay({ copticMonth: 11, copticDay: 5, easterOffset: null })).toBe('s21-ayd-alrsl');
    expect(seasonForDay({ copticMonth: 12, copticDay: 13, easterOffset: null })).toBe('s22-ayd-altgla');
  });

  it('gives the 29th of a month to the monthly commemoration, except Toba and Amshir', () => {
    expect(seasonForDay({ copticMonth: 1, copticDay: 29, easterOffset: null })).toBe('s23-tzkar-albshara-w-almylad-w-a');
    expect(seasonForDay({ copticMonth: 12, copticDay: 29, easterOffset: null })).toBe('s23-tzkar-albshara-w-almylad-w-a');
    expect(seasonForDay({ copticMonth: 5, copticDay: 29, easterOffset: null })).toBe('s00-alkdas-alsnwa');
    expect(seasonForDay({ copticMonth: 6, copticDay: 29, easterOffset: null })).toBe('s00-alkdas-alsnwa');
  });

  it('falls back to the annual mass on an ordinary day', () => {
    expect(seasonForDay({ copticMonth: 2, copticDay: 2, easterOffset: null })).toBe('s00-alkdas-alsnwa');
  });
});

describe('service entry points', () => {
  it('exposes the season key and its order', async () => {
    const { LiturgyConfigService } = await import('../core/liturgy/LiturgyConfigService');
    const svc = new LiturgyConfigService();
    expect(svc.seasonKeyFor({ copticMonth: 4, copticDay: 29, easterOffset: null })).toBe('s05-ayd-almylad');
    const order = await svc.seasonOrder('s05-ayd-almylad');
    expect(order?.label).toBe('عيد الميلاد');
    expect(order?.orders.length).toBe(1);
  });
});
