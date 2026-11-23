/**
 * src/core/liturgy/RiteSequenceEvaluator.ts
 *
 * Declarative evaluator for Coptic liturgical sequences and rite order.
 * Pure TypeScript — no React or Electron imports.
 */

export interface SequenceCondition {
  seasons?: string[];
  excludeSeasons?: string[];
  days?: string[];
  feasts?: string[];
  requiresBishop?: boolean;
  isSundayOnly?: boolean;
  isFastOnly?: boolean;
  type?: string;
}

export interface SequenceEntry {
  position: number;
  unit_id: string | null;
  label_ar: string;
  orderSource: 'library' | 'external-verified';
  sourceUrl?: string;
  retrievalDate?: string;
  status: 'available' | 'missing' | 'optional' | 'alternative';
  missingReason?: string;
  section?: string;
  conditions?: SequenceCondition;
  alternatives?: Array<{
    unit_id: string;
    label_ar: string;
  }>;
}

export interface LiturgicalSequence {
  id: string;
  title_ar: string;
  service_type: string;
  orderSource: 'library' | 'external-verified';
  sourceUrl?: string;
  retrievalDate?: string;
  entries: SequenceEntry[];
}

export interface EvaluatorContext {
  date: Date;
  dayName: string;
  copticDay: number;
  copticMonth: number;
  season: string;
  feastName?: string | null;
  isSunday: boolean;
  isFastingDay: boolean;
  hasBishop?: boolean;
}

export interface EvaluationResult {
  serviceId: string;
  serviceTitle: string;
  activeEntries: SequenceEntry[];
  missingEntries: SequenceEntry[];
  hasMissingContent: boolean;
  candidateOptions?: Array<{
    id: string;
    label_ar: string;
    isPrimary: boolean;
  }>;
}

export class RiteSequenceEvaluator {
  /**
   * Evaluates a liturgical sequence against the liturgical context,
   * filtering out entries that do not match seasonal or daily conditions,
   * isolating missing entries so they never create blank presentation slides.
   */
  public static evaluateSequence(
    sequence: LiturgicalSequence,
    context: EvaluatorContext
  ): EvaluationResult {
    const activeEntries: SequenceEntry[] = [];
    const missingEntries: SequenceEntry[] = [];

    for (const entry of sequence.entries) {
      if (!this.matchesConditions(entry.conditions, context)) {
        continue;
      }

      if (entry.status === 'missing' || entry.unit_id === null) {
        missingEntries.push(entry);
        // Placeholders are recorded in missingEntries but NOT included in active presentation entries
        continue;
      }

      activeEntries.push(entry);
    }

    return {
      serviceId: sequence.id,
      serviceTitle: sequence.title_ar,
      activeEntries,
      missingEntries,
      hasMissingContent: missingEntries.length > 0,
    };
  }

  /**
   * Evaluates whether a set of conditions matches the current liturgical context.
   */
  public static matchesConditions(
    conditions: SequenceCondition | undefined,
    context: EvaluatorContext
  ): boolean {
    if (!conditions) return true;

    if (conditions.seasons && conditions.seasons.length > 0) {
      if (!conditions.seasons.includes(context.season)) {
        return false;
      }
    }

    if (conditions.excludeSeasons && conditions.excludeSeasons.length > 0) {
      if (conditions.excludeSeasons.includes(context.season)) {
        return false;
      }
    }

    if (conditions.days && conditions.days.length > 0) {
      if (!conditions.days.includes(context.dayName)) {
        return false;
      }
    }

    if (conditions.isSundayOnly && !context.isSunday) {
      return false;
    }

    if (conditions.isFastOnly && !context.isFastingDay) {
      return false;
    }

    if (conditions.requiresBishop && !context.hasBishop) {
      return false;
    }

    return true;
  }

  /**
   * Evaluates candidate services for multi-candidate days (conflict policy).
   * Returns all valid candidate service choices without silently discarding any.
   */
  public static resolveServiceCandidates(
    context: EvaluatorContext
  ): Array<{ id: string; label_ar: string; isPrimary: boolean; reason: string }> {
    const candidates: Array<{ id: string; label_ar: string; isPrimary: boolean; reason: string }> = [];

    // Dominical Feasts on Sunday
    if (context.feastName && context.isSunday) {
      candidates.push({
        id: 'dominical_feast',
        label_ar: `خدمة العيد: ${context.feastName}`,
        isPrimary: true,
        reason: 'Dominical Feast takes liturgical priority in Coptic rite',
      });
      candidates.push({
        id: 'sunday_katameros',
        label_ar: `خدمة الأحد الاعتيادية: قطمارس يوم الأحد (${context.copticDay} ${context.dayName})`,
        isPrimary: false,
        reason: 'Regular Sunday Katameros readings candidate',
      });
      return candidates;
    }

    // 29th of Coptic Month (except Toba & Amshir) on Sunday
    if (context.copticDay === 29 && context.copticMonth !== 5 && context.copticMonth !== 6 && context.isSunday) {
      candidates.push({
        id: 'monthly_feast_29',
        label_ar: 'تذكار الأعياد السيدية (29 من الشهر القبطي - البشارة والميلاد والقيامة)',
        isPrimary: true,
        reason: 'Monthly Lordly commemoration with joyful tunes',
      });
      candidates.push({
        id: 'sunday_katameros',
        label_ar: 'قراءات قداس الأحد الاعتيادية',
        isPrimary: false,
        reason: 'Sequential Sunday Katameros readings',
      });
      return candidates;
    }

    // Default single service
    candidates.push({
      id: 'standard_liturgy',
      label_ar: context.feastName || (context.isSunday ? 'قداس الأحد' : 'القداس الإلهي'),
      isPrimary: true,
      reason: 'Standard daily liturgical service',
    });

    return candidates;
  }
}
