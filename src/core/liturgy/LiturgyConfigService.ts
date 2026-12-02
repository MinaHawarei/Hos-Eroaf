import {
  annualConfig,
  greatLentConfigOrdered,
  LiturgyConfigFile,
} from './configs/annual';
import { pentecostConfig } from './configs/pentecost';

const WEEKEND_DAYS = ['السبت', 'الأحد'];

export class LiturgyConfigService {
  private static readonly FASTING_WEEKDAYS = ['الأربعاء', 'الجمعة'];
  private static readonly FASTING_SEASONS = [
    'apostles_fast',
    'nativity_fast',
    'jonah_fast',
    'great_lent',
  ];

  public getConfig(season: string, dayName: string, bishopPresent = true): LiturgyConfigFile {
    const isWeekend = WEEKEND_DAYS.includes(dayName);
    let fileConfigs: LiturgyConfigFile;

    if (season === 'pentecost') {
      fileConfigs = { ...pentecostConfig };
    } else if (season === 'great_lent' || season === 'jonah_fast' || season === 'holy_week') {
      // Jonah's fast follows the Great Lent rite (St-Takla, Ritual Questions 94:
      // «كل ما يُقال في أيام الصوم الكبير يُقال في أيام صوم يونان»). Holy Week keeps
      // the Lent base as before; its own specifics remain open questions.
      fileConfigs = { ...greatLentConfigOrdered };
    } else {
      fileConfigs = { ...annualConfig };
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

    // الليلويا of the liturgy (after مجدا واكراما, before رشومات الحمل).
    // Source: athanasiusdeacons.net 2737 «مردات القداس الباسيلى» —
    // «في السبوت والآحاد والأعياد السيدية وفي كل أيام الإفطار: الليلويا فاي بي»
    // «وفي أيام الأصوام ما عدا السبوت والآحاد: الليلويا جي افمفئي»
    // (supported by st-takla.org Rites Notes 28, rules 5-7).
    if ('aliloia_fay_be' in fileConfigs) {
      const isFastDay =
        LiturgyConfigService.FASTING_SEASONS.includes(season) ||
        LiturgyConfigService.FASTING_WEEKDAYS.includes(dayName);
      fileConfigs.aliloia_fay_be =
        isWeekend || !isFastDay ? 'الليلويا فاي بي' : 'الليلويا جي افمفئي';
    }

    // Gospel response within Great Lent / Jonah's fast: Saturdays and Sundays take
    // «أبانا الذي» (st-takla.org Maradat-222), weekdays take «تي هيريني»
    // (st-takla.org Maradat-223 «مرد الإنجيل في أيام الصوم المقدس»).
    if ((season === 'great_lent' || season === 'jonah_fast') && !isWeekend) {
      fileConfigs.marad_alangel = 'مرد انجيل ايام الصوم';
    }

    // Praxis response on Lent/Jonah weekdays: «شاي افنوتي» (athanasiusdeacons 2737,
    // «مرد الإبركسيس: في أيام الأسبوع من الصوم المقدس وصوم نينوى»). Lent weekends
    // keep the annual «اري باميفي».
    if ((season === 'great_lent' || season === 'jonah_fast') && !isWeekend) {
      fileConfigs.marad_praxis = 'مرد ابركسيس ايام الصوم';
    }

    // لحن ميغالو is chanted on Great Lent Sundays after the Synaxarium
    // (st-takla.org Maradat-220). Remove it everywhere else, including Jonah's
    // fast (all weekdays) and Holy Week.
    if ('mi_ghalo' in fileConfigs && !(season === 'great_lent' && dayName === 'الأحد')) {
      delete fileConfigs.mi_ghalo;
    }

    return fileConfigs;
  }
}
