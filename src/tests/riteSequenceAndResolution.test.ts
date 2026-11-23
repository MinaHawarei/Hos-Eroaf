import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ReadingResolverService } from '../core/readings/ReadingResolverService';
import { RiteSequenceEvaluator, LiturgicalSequence, EvaluatorContext } from '../core/liturgy/RiteSequenceEvaluator';
import { loadPresentationFromUnit } from '../services/presentationDataLoader';
import { splitLargeSlides } from '../utils/splitLargeSlides';
import { LiturgicalUnitJSON } from '../types';

describe('Rite Sequence Evaluation & Multi-Candidate Resolution', () => {
  const stagingDir = path.join(process.cwd(), 'content-staging');
  const sequencesDir = path.join(stagingDir, 'sequences');
  const resolver = new ReadingResolverService();

  it('all sequence JSON files load, have valid schema, and reference valid unit IDs or placeholders', () => {
    expect(fs.existsSync(sequencesDir)).toBe(true);
    const seqFiles = fs.readdirSync(sequencesDir).filter((f) => f.endsWith('.json') && f !== 'placeholders.json');
    expect(seqFiles.length).toBeGreaterThanOrEqual(7);

    // Read navigation index to check unit existence
    const navPath = path.join(stagingDir, 'navigation_index.json');
    const nav = JSON.parse(fs.readFileSync(navPath, 'utf-8'));
    const allUnitIds = new Set<string>();
    for (const fam of Object.values(nav.families) as Array<Array<{ id: string }>>) {
      for (const item of fam) {
        allUnitIds.add(item.id);
      }
    }

    for (const sf of seqFiles) {
      const seq: LiturgicalSequence = JSON.parse(fs.readFileSync(path.join(sequencesDir, sf), 'utf-8'));
      expect(seq.id).toBeDefined();
      expect(seq.title_ar).toBeDefined();
      expect(Array.isArray(seq.entries)).toBe(true);

      const positions = new Set<number>();
      for (const entry of seq.entries) {
        expect(entry.position).toBeDefined();
        // No duplicate positions within a sequence
        expect(positions.has(entry.position)).toBe(false);
        positions.add(entry.position);

        expect(entry.label_ar).toBeDefined();
        expect(['available', 'missing', 'optional', 'alternative']).toContain(entry.status);

        if (entry.status === 'available' && entry.unit_id) {
          // If available and unit_id given, must exist in extracted units or be a special lectionary placeholder
          expect(allUnitIds.has(entry.unit_id)).toBe(true);
        } else if (entry.status === 'missing') {
          // Missing entries must specify reason and orderSource
          expect(entry.missingReason).toBeDefined();
          expect(entry.orderSource).toBeDefined();
        }
      }
    }
  });

  it('evaluator gracefully excludes missing slots so placeholders never reach the presentation slides', () => {
    const sampleSeq: LiturgicalSequence = {
      id: 'test_service',
      title_ar: 'خدمة تجريبية',
      service_type: 'liturgy',
      orderSource: 'library',
      entries: [
        {
          position: 1,
          unit_id: 'unit_avail_1',
          label_ar: 'صلاة الشكر',
          orderSource: 'library',
          status: 'available',
        },
        {
          position: 2,
          unit_id: null,
          label_ar: 'صلاة تحت الإنشاء',
          orderSource: 'library',
          status: 'missing',
          missingReason: 'Under construction in source PPTX',
        },
        {
          position: 3,
          unit_id: 'unit_avail_2',
          label_ar: 'أرباع الناقوس',
          orderSource: 'library',
          status: 'available',
        },
      ],
    };

    const ctx: EvaluatorContext = {
      date: new Date(2026, 8, 27),
      dayName: 'الأحد',
      copticDay: 17,
      copticMonth: 1,
      season: 'annual',
      isSunday: true,
      isFastingDay: false,
    };

    const result = RiteSequenceEvaluator.evaluateSequence(sampleSeq, ctx);
    expect(result.hasMissingContent).toBe(true);
    expect(result.missingEntries.length).toBe(1);
    expect(result.missingEntries[0].label_ar).toBe('صلاة تحت الإنشاء');

    // Active entries only contains available units, missing unit is excluded from slides
    expect(result.activeEntries.length).toBe(2);
    expect(result.activeEntries.map((e) => e.unit_id)).toEqual(['unit_avail_1', 'unit_avail_2']);
  });

  it('resolves multi-candidate service choices on conflict days without silently dropping any', () => {
    // 17 Thout (Feast of the Cross) on a Sunday: 2026-09-27
    const crossSunday = new Date(2026, 8, 27);
    const candidates = resolver.getCandidateServices(crossSunday);

    expect(candidates.length).toBeGreaterThanOrEqual(2);
    const primary = candidates.find((c) => c.isPrimary);
    const alternatives = candidates.filter((c) => !c.isPrimary);

    expect(primary).toBeDefined();
    expect(primary?.id).toBe('dominical_feast');
    expect(primary?.label_ar).toContain('عيد الصليب المجيد');

    expect(alternatives.length).toBeGreaterThanOrEqual(1);
    expect(alternatives[0].id).toBe('sunday_katameros');
  });

  it('resolves dates accurately across multiple years (leap years and varying Easter dates)', () => {
    const testCases = [
      { date: new Date(2024, 4, 5), expectedSeason: 'pentecost' }, // Easter 2024 (May 5)
      { date: new Date(2025, 3, 20), expectedSeason: 'pentecost' }, // Easter 2025 (Apr 20)
      { date: new Date(2026, 3, 12), expectedSeason: 'pentecost' }, // Easter 2026 (Apr 12)
      { date: new Date(2027, 4, 2), expectedSeason: 'pentecost' }, // Easter 2027 (May 2)
      { date: new Date(2028, 3, 16), expectedSeason: 'pentecost' }, // Easter 2028 (Apr 16)
    ];

    for (const tc of testCases) {
      const res = resolver.resolveForDate(tc.date);
      expect(res.season).toBe(tc.expectedSeason);
    }
  });

  it('verifies manual browsing pickers for Coptic date and Sunday', () => {
    // 1 Thout (Nayrouz)
    const nayrouz = resolver.resolveForCopticDate(1, 1, 1742);
    expect(nayrouz.copticDay).toBe(1);
    expect(nayrouz.copticMonth).toBe(1);
    expect(nayrouz.copticMonthName).toBe('توت');
    expect(nayrouz.isDominicalFeast).toBe(true);

    // 2nd Sunday of Hathor (Month 3)
    const hathorSun2 = resolver.resolveForSunday(3, 2, 1742);
    expect(hathorSun2.copticMonth).toBe(3);
    expect(hathorSun2.copticMonthName).toBe('هاتور');
  });

  it('backward compatibility: converts extracted unit into presentation slides and splits gracefully', async () => {
    const unit: LiturgicalUnitJSON = {
      schemaVersion: '1.0.0',
      id: 'unit-pres-compat',
      family: 'liturgy',
      type: 'prayer',
      titles: { ar: 'صلاة طويلة للاختبار' },
      style: 1,
      intonation: 'سنوي',
      conclusion: 'آمين',
      has_coptic: true,
      content: [
        {
          speaker: 'الكاهن',
          text_ar: [
            'الرب مع جميعكم. ومع روحك أيضاً. ارفعوا قلوبكم. هي عند الرب. فلنشكر الرب. مستحق وعادل.',
            'مستحق وعادل، مستحق وعادل، بالحقيقة بالحقيقة مستحق وعادل، أيها السيد الرب الإله الحق الكائن قبل الدهور.',
          ],
          text_co: [
            'Ⲟⲩⲟϩ ⲛⲉⲙ ⲡⲉⲕⲡⲛⲉⲩⲙⲁ',
            'Ⲁⲝⲓⲟⲛ ⲕⲉ ⲇⲓⲕⲉⲟⲛ',
          ],
          text_ar_co: [],
        },
      ],
      lines: [
        { id: 0, lang_type: 'arabic', text: 'الرب مع جميعكم' },
        { id: 1, lang_type: 'coptic', text: 'Ⲟⲩⲟϩ ⲛⲉⲙ ⲡⲉⲕⲡⲛⲉⲩⲙⲁ' },
        { id: 2, lang_type: 'arabic', text: 'ارفعوا قلوبكم' },
        { id: 3, lang_type: 'arabic', text: 'مستحق وعادل' },
        { id: 4, lang_type: 'coptic', text: 'Ⲁⲝⲓⲟⲛ ⲕⲉ ⲇⲓⲕⲉⲟⲛ' },
      ],
    };

    const pres = loadPresentationFromUnit(unit, '01-01');
    expect(pres.slides.length).toBe(1);
    expect(pres.sections.length).toBe(1);

    // Pass through presentation pagination pipeline
    const mockMeasure = {
      arabicParagraph: () => 60,
      findBalancedRatios: () => [1, 1, 1],
      measureRowWithRatios: () => ({ height: 60, width: 600 }),
      splitFullRowSynchronizedWithRatios: () => null,
    };
    const result = await splitLargeSlides(pres.slides, 768, pres.defaultBaseFontSize, 800, mockMeasure as any);
    expect(result.slides.length).toBeGreaterThanOrEqual(1);
    expect(result.slides[0].title).toBe('صلاة طويلة للاختبار');
    expect(result.slides[0].has_coptic).toBe(true);
  });
});
