import {
  annualConfig,
  annualSeasonVariants,
  GREAT_LENT_GOSPEL_RESPONSE_KEY,
  LiturgyConfigFile,
} from './configs/annual';
import { pentecostConfig } from './configs/pentecost';

export class LiturgyConfigService {
  private static readonly FASTING_DAYS = ['الأربعاء', 'الجمعة'];
  private static readonly FASTING_SEASONS = [
    'apostles_fast',
    'nativity_fast',
    'jonah_fast',
    'great_lent',
  ];

  public getConfig(season: string, dayName: string, bishopPresent = true): LiturgyConfigFile {
    let fileConfigs: LiturgyConfigFile;

    if (season === 'pentecost') {
      fileConfigs = { ...pentecostConfig };
    } else {
      fileConfigs = { ...annualConfig };
    }

    // The annual config carries the Great Lent defaults for a few parts. Only Great Lent
    // and Holy Week keep them; other annual-based seasons get the annual versions
    // (verified files from content-staging). The Lent-only gospel response rule is
    // unverified and is left exactly as before.
    if (season !== 'pentecost' && season !== 'great_lent' && season !== 'holy_week') {
      Object.assign(fileConfigs, annualSeasonVariants);
    }

    // Bishop-presence hymns (a user setting, not derived from the season). Two hymns
    // are chanted only when a bishop attends: Maro Etshasf (st-takla.org,
    // St-Basilious-Mass-016: «ما يقال عند حضور أحد الآباء») and Ni Saviv
    // (St-Basilious-Mass-007: «وفي حضور الأب البطريرك، أو أحد الأباء المطارنة يقولون»).
    // With no bishop present both sections are omitted. Every other text keeps its
    // bishop clause; an empty bishop name renders as a placeholder, handled in
    // electron/contentManager.ts.
    if (!bishopPresent) {
      delete fileConfigs.maro_etshasf;
      delete fileConfigs.ne_saviv;
    }

    const isGreatLentSunday = season === 'great_lent' && dayName === 'الأحد';
    const isRegularFastingDay =
      LiturgyConfigService.FASTING_SEASONS.includes(season) &&
      LiturgyConfigService.FASTING_DAYS.includes(dayName) &&
      season !== 'pentecost';

    if ('aliloia_fay_be' in fileConfigs) {
      if (isGreatLentSunday || isRegularFastingDay) {
        fileConfigs.aliloia_fay_be = 'الليلويا جي افمفئي';
      } else if (LiturgyConfigService.FASTING_SEASONS.includes(season)) {
        fileConfigs.aliloia_fay_be = 'الليلويا إي إ';
      }
    }

    return fileConfigs;
  }
}
