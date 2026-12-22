import {
  annualConfig,
  greatLentConfigOrdered,
  LiturgyConfigFile,
} from './configs/annual';
import { pentecostConfig } from './configs/pentecost';
import { qismaFor, qismaIntroFor } from './qismaOptions';
import { seasonForDay, type SeasonDayInput } from './seasons';
import { loadSeasonOrder, seasonOrderLoader, type SeasonOrder } from './seasonOrders';

const WEEKEND_DAYS = ['السبت', 'الأحد'];

export class LiturgyConfigService {
  private static readonly FASTING_WEEKDAYS = ['الأربعاء', 'الجمعة'];
  private static readonly FASTING_SEASONS = [
    'apostles_fast',
    'nativity_fast',
    'jonah_fast',
    'great_lent',
  ];

  /**
   * Which season's mass applies on a day. The rule table and its evidence live
   * in `seasons.ts`; this is the entry point the presentation path calls once it
   * has the Coptic date and the Easter offset.
   */
  public seasonKeyFor(day: SeasonDayInput): string {
    return seasonForDay(day);
  }

  /**
   * The order taken from that season's own mass deck, when one was generated.
   * Each season is its own file, and the file is only fetched when the season is
   * actually asked for — the other 27 seasons stay out of the bundle.
   */
  public async seasonOrder(key: string): Promise<SeasonOrder | undefined> {
    return loadSeasonOrder(key);
  }

  /** The loader for a season, for callers that want to start the fetch early. */
  public seasonOrderLoader(key: string): (() => Promise<SeasonOrder>) | undefined {
    return seasonOrderLoader(key);
  }

  /**
   * The order for a day. `sections` is the season's list from the order file
   * (resources/content/liturgy/order/index.json) when the caller has it; the
   * built-in configs are the fallback for callers that do not.
   */
  public getConfig(season: string, dayName: string, bishopPresent = true, dayKey?: string, sections?: LiturgyConfigFile): LiturgyConfigFile {
    const isWeekend = WEEKEND_DAYS.includes(dayName);
    // The week before Great Lent (أسبوع المرفاع/الاستعداد) uses the Lent base
    // config but is treated as ordinary (non-Lent) fast days: annual responses,
    // annual te_shory, no الليلويا إي إ and no ميغالو. Its day keys are gl-99-*.
    const isPrepWeek = typeof dayKey === 'string' && dayKey.startsWith('gl-99-');
    let fileConfigs: LiturgyConfigFile;

    if (sections) {
      fileConfigs = { ...sections };
    } else if (season === 'pentecost') {
      fileConfigs = { ...pentecostConfig };
    } else if (season === 'great_lent' || season === 'jonah_fast' || season === 'holy_week') {
      // Jonah's fast follows the Great Lent rite (St-Takla, Ritual Questions 94:
      // «كل ما يُقال في أيام الصوم الكبير يُقال في أيام صوم يونان»). Holy Week keeps
      // the Lent base as before; its own specifics remain open questions.
      fileConfigs = { ...greatLentConfigOrdered };
    } else {
      fileConfigs = { ...annualConfig };
    }

    // Fractions: only the prayers the day's rite allows, the day's own first.
    // Which ones those are comes from the titles in the deck القسم.pptx.
    fileConfigs.intro_qisma = qismaIntroFor(season, dayKey).map(({ file, label }) => ({ file, label }));
    fileConfigs.el_qisma = qismaFor(season, dayKey).map(({ file, label }) => ({ file, label }));

    // Bishop-presence hymns (a user setting, not derived from the season). Two hymns
    // are chanted only when a bishop attends: Maro Etshasf (st-takla.org,
    // St-Basilious-Mass-016: «ما يقال عند حضور أحد الآباء») and Ni Saviv
    // (St-Basilious-Mass-007: «وفي حضور الأب البطريرك، أو أحد الأباء المطارنة يقولون»).
    // With no bishop present both sections are omitted. Every other text keeps its
    // bishop clause; an empty bishop name renders as a placeholder, handled in
    // electron/contentManager.ts.
    // صلاة الشكر: St-Takla's Khoulagy (St-Basilious-Mass-006) and the Coptic Wave
    // taks print the prayer with no commemoration of the pope or the bishop, and
    // the deck's second form adds exactly those three lines under the label
    // «حضور الاسقف». So the plain form is the ordinary one and the bishop form is
    // for when a bishop serves — the app used to show the bishop form either way.
    fileConfigs.Salat_AlShoakr = bishopPresent ? 'صلاة الشكر - حضور الاسقف' : 'صلاة الشكر';

    // مارو إتشاسف is the psalm's conclusion, said year-round; only its ending
    // changes. St-Takla St-Basilious-Mass-016 prints the bishop form («الرب يحفظ
    // حياتكما», patriarch and bishop) and, as «تنسيق مختلف», the form with no
    // bishop («الرب يحفظ حياتك», singular) — which is the file that ships as
    // «مارو اتشاسف - عدم حضور الاسقف». It is not omitted; the app used to delete it.
    if (!bishopPresent) {
      fileConfigs.maro_etshasf = 'مارو اتشاسف - عدم حضور الاسقف';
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
    // (st-takla.org Maradat-223 «مرد الإنجيل في أيام الصوم المقدس»). The
    // preparation week keeps the annual response.
    if ((season === 'great_lent' || season === 'jonah_fast') && !isWeekend && !isPrepWeek) {
      fileConfigs.marad_alangel = 'مرد انجيل ايام الصوم';
    }

    // The Wednesday of Jonah's fast has its own gospel response «السبع خبزات»
    // (st-takla.org Maradat-213 «مرد قداس الأربعاء في صوم نينوى»; the day's
    // gospel is the feeding of the four thousand).
    if (season === 'jonah_fast' && dayName === 'الأربعاء') {
      fileConfigs.marad_alangel = 'مرد انجيل اربعاء يونان';
    }

    // Praxis response on Lent/Jonah weekdays: «شاي افنوتي» (athanasiusdeacons 2737,
    // «مرد الإبركسيس: في أيام الأسبوع من الصوم المقدس وصوم نينوى»). Lent weekends
    // keep the annual «اري باميفي».
    if ((season === 'great_lent' || season === 'jonah_fast') && !isWeekend && !isPrepWeek) {
      fileConfigs.marad_praxis = 'مرد ابركسيس ايام الصوم';
    }

    // The preparation week is a set of ordinary fast days, not Lent proper:
    // annual اسبسمس/قسمة, and annual weekend responses; the Virgin's hymn
    // follows the ordinary-day rule applied below. (Preparation weekdays keep
    // the annual season and their annual day-file readings via the resolver,
    // so this override only ever fires for the gl-99 weekend.)
    if (isPrepWeek) {
      fileConfigs.esbasmos_adam = annualConfig.esbasmos_adam;
      fileConfigs.asbasmos_wates = annualConfig.asbasmos_wates;
      fileConfigs.el_qisma = annualConfig.el_qisma;
      if (isWeekend) {
        fileConfigs.marad_alangel = annualConfig.marad_alangel;
        fileConfigs.marad_praxis = annualConfig.marad_praxis;
      }
    }

    // The Virgin's hymn after سوتيس آمين, by day (content-staging variants,
    // e.g. 03-alkdas-alsnwa-…-80/81 and 03-alkdas-shhr-kyhk-…-80/81):
    // طاي شوري «هذه المجمرة الذهب…» for non-fasting days (and Sat/Sun of the
    // Nativity/Apostles fasts); تي شوري «المجمرة الذهب هي العذراء…» for
    // fasting days (ordinary Wednesdays/Fridays and fast-season weekdays);
    // Great Lent and Jonah keep انثو تي شوري from the Lent base (Maradat-218:
    // «تقال بدلا من اى شورى في أيام الصوم المقدس»).
    if (season === 'annual' || isPrepWeek) {
      fileConfigs.te_shory = LiturgyConfigService.FASTING_WEEKDAYS.includes(dayName)
        ? 'تي شوري'
        : 'طاي شوري';
    } else if (season === 'nativity_fast' || season === 'apostles_fast') {
      fileConfigs.te_shory = isWeekend ? 'طاي شوري' : 'تي شوري';
    }

    // نيف سنتي (after سوتيس آمين, st-takla.org Maradat-217 «تقال في أيام
    // الصوم»): kept on the fast seasons and on ordinary Wednesdays/Fridays;
    // removed otherwise (including Pentecost and Holy Week).
    if ('naiv_santy' in fileConfigs) {
      const isFastDay =
        LiturgyConfigService.FASTING_SEASONS.includes(season) ||
        (season !== 'pentecost' && season !== 'holy_week' &&
          LiturgyConfigService.FASTING_WEEKDAYS.includes(dayName));
      if (!isFastDay) delete fileConfigs.naiv_santy;
    }

    // الليلويا إي إ: response of the Lamb's procession on Great Lent (and
    // Jonah) weekdays only — st-takla.org Maradat-216 «يقال في أيام الصوم
    // المقدس ما عدا السبوت والآحاد». Removed on weekends and in the
    // preparation week.
    if ('aliloia_ei_e' in fileConfigs) {
      const keep =
        (season === 'great_lent' || season === 'jonah_fast') && !isWeekend && !isPrepWeek;
      if (!keep) delete fileConfigs.aliloia_ei_e;
    }

    // لحن ميغالو: Great Lent Saturdays and Sundays and the closing Friday of
    // the fast (جمعة ختام الصوم, gl-7-5) after the Synaxarium — st-takla.org
    // Maradat-220 «لحن آحاد الصوم المقدس وجمعة ختام الصوم». Removed everywhere
    // else, including the preparation week, Jonah's fast, and Holy Week.
    if ('mi_ghalo' in fileConfigs) {
      const keep =
        season === 'great_lent' &&
        !isPrepWeek &&
        (dayName === 'الأحد' || dayName === 'السبت' || dayKey === 'gl-7-5');
      if (!keep) delete fileConfigs.mi_ghalo;
    }

    // Palm Sunday (أحد الشعانين) has its own rite — st-takla.org, دلال أسبوع
    // الآلام 88: after the Praxis come افلوجيمينوس and the hymn الجالس فوق
    // الشاروبيم, then the four gospels with their responses (Maradat-233),
    // the post-sermon response هوشعنا في الأعالي, and the Adam Aspasmos
    // «المسيح مخلصنا بعظم تواضع» (Maradat-234). No Synaxarium is listed, and
    // neither are ميغالو nor نيف سنتي, so both are omitted; communion is
    // Psalm 150 in the Shaaneen tune plus one quarter «جي إفإزماروؤوت».
    if (season === 'great_lent' && dayKey === 'gl-7-0') {
      const palm: LiturgyConfigFile = {};
      for (const key of Object.keys(fileConfigs)) {
        if (key === 'synaxarium' || key === 'mi_ghalo' || key === 'naiv_santy') continue;
        palm[key] = fileConfigs[key];
        if (key === 'praxis') {
          palm.evlogimenos = 'افلوجيمينوس';
          palm.gales_fawq_alsharobeem = 'الجالس فوق الشاروبيم احد الشعانين';
        }
        if (key === 'marad_alangel') {
          palm.marad_alangel = 'مردات اناجيل الشعانين';
          palm.hoshanna_baad_al3eza = 'هوشعنا في الأعالي';
        }
      }
      palm.esbasmos_adam = 'اسبسمس ادام احد الشعانين';
      palm.mazmor_150_shaaneen = 'مزمور 150 بلحن الشعانين';
      palm.je_efizmarowout = 'مبارك الرب اف ازماروؤوت';
      fileConfigs = palm;
    }

    // Holy Thursday (خميس العهد) has its own rite — st-takla.org, دلال أسبوع
    // الآلام 356: no الليلويا and no سوتيس آمين (and with them تي شوري), the
    // Pauline is read but no Catholic, Praxis or Synaxarium, gospel response
    // «جسدك ودمك», the creed is said only until «تأنس» then «نعم نؤمن بالروح
    // القدس», no reconciliation prayer, the Adam Aspasmos «خبز الحياة الذي
    // نزل», no مجمع and no تراحيم — instead «أوس بيرين», and with the
    // diptych gone its responses (مرد القارئون and بركاتهم المقدسة) are
    // omitted too — and the fraction of Isaac's sacrifice.
    if (season === 'holy_week' && dayKey === 'hw-thursday') {
      const ht: LiturgyConfigFile = {};
      for (const key of Object.keys(fileConfigs)) {
        switch (key) {
          case 'aliloia_fay_be':
          case 'sotis_amin':
          case 'te_shory':
          case 'catholic':
          case 'marad_praxis':
          case 'praxis':
          case 'synaxarium':
          case 'salat_alsoalh':
          case 'into_alsoalh':
          case 'el_magmaa':
          case 'marad_alqareouan':
          case 'barakathom_al_mpkadasa':
            continue;
          case 'traheam':
            ht.os_pireen = 'اوس بيرين';
            continue;
          case 'marad_alangel':
            ht.marad_alangel = 'مرد انجيل خميس العهد';
            continue;
          case 'kanon_al_eman':
            ht.kanon_al_eman = 'قانون ايمان مختصر خميس العهد';
            continue;
          case 'esbasmos_adam':
            ht.esbasmos_adam = 'اسبسمس ادام خميس العهد';
            continue;
          case 'el_qisma':
            ht.el_qisma = [
              { file: 'قسمة ذبح اسحق', label: 'قسمة ذبح إسحق (خميس العهد)' },
            ];
            continue;
          default:
            ht[key] = fileConfigs[key];
        }
      }
      fileConfigs = ht;
    }

    return fileConfigs;
  }
}
