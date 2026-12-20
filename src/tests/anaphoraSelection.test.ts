import { describe, it, expect } from 'vitest';
import { alternativeIndex, anaphoraOf, carryAnaphora } from '@/pages/PresentationPage';

interface TestSlide {
  id: string;
  section_code: string;
  section_name: string;
  has_alternatives?: boolean;
  alternatives?: Array<{ label: string; title: string; has_coptic: boolean; lines: unknown[] }>;
}

const part = (section_code: string, labels: string[]): TestSlide => ({
  id: `slide-${section_code}`,
  section_code,
  section_name: section_code,
  has_alternatives: true,
  alternatives: labels.map(label => ({ label, title: label, has_coptic: false, lines: [] })),
});

const deck = [
  part('10_mostahiq_w_adeel', ['باسيلي', 'غريغوري', 'كيرلسي']),
  part('11_alaazy_yakif_amamh', ['باسيلي', 'غريغوري', 'كيرلسي']),
  part('12_agioas_agioas', ['باسيلي', 'غريغوري', 'كيرلسي']),
  part('13_tagasad_w_tanas', ['باسيلي', 'غريغوري']),
  part('14_alrshomat', ['باسيلي', 'غريغوري']),
  part('20_el_qisma', ['قسمة للآب سنوي', 'قسمة للإبن سنوي']),
  part('21_intro_qisma', ['باسيلي']),
] as unknown as Parameters<typeof carryAnaphora>[0];

describe('anaphora label identity', () => {
  it('reads the anaphora from the label', () => {
    expect(anaphoraOf('باسيلي')).toBe('basil');
    expect(anaphoraOf('غريغوري')).toBe('gregory');
    expect(anaphoraOf('كيرلسي')).toBe('cyril');
    expect(anaphoraOf('كيرلسي كامل بالترتيب')).toBe('cyril');
    expect(anaphoraOf('قسمة للآب سنوي')).toBeUndefined();
    // صلاة الصلح carries the anaphora inside its label
    expect(anaphoraOf('صلاة الصلح باسيلي')).toBe('basil');
    expect(anaphoraOf('صلاة صلح للابن(القداس الغريغوري)')).toBe('gregory');
    expect(anaphoraOf('كيرلسي 006 - مستحق وعادل')).toBe('cyril');
    // the patriarchs' peace prayers and the fractions name no anaphora
    expect(anaphoraOf('صلاة صلح للابن للبطريرك ساويرس')).toBeUndefined();
    expect(anaphoraOf('صلاة صلح ليوحنا المثلث الطوبي')).toBeUndefined();
    expect(anaphoraOf('قسمة للإبن سنوي (أيها الكائن الذي كان)')).toBeUndefined();
  });
});

describe('alternativeIndex', () => {
  it('defaults to Basil', () => {
    expect(alternativeIndex(deck[0], {})).toBe(0);
  });

  it('keeps each part on its own choice', () => {
    const prefs = { '13_tagasad_w_tanas': 1 };
    expect(alternativeIndex(deck[3], prefs)).toBe(1);
    expect(alternativeIndex(deck[4], prefs)).toBe(0);
  });

  it('ignores a choice that does not exist on the part', () => {
    expect(alternativeIndex(deck[5], { '20_el_qisma': 7 })).toBe(0);
  });
});

describe('carryAnaphora', () => {
  it('continues Gregory in the following parts only', () => {
    const prefs = carryAnaphora(deck, 2, { '12_agioas_agioas': 1 });
    expect(alternativeIndex(deck[2], prefs)).toBe(1);
    expect(alternativeIndex(deck[3], prefs)).toBe(1);
    expect(alternativeIndex(deck[4], prefs)).toBe(1);
    // parts before the switch keep what they had
    expect(alternativeIndex(deck[0], prefs)).toBe(0);
    expect(alternativeIndex(deck[1], prefs)).toBe(0);
  });

  it('carries Cyril the same way', () => {
    const prefs = carryAnaphora(deck, 0, { '10_mostahiq_w_adeel': 2 });
    expect(alternativeIndex(deck[1], prefs)).toBe(2);
    expect(alternativeIndex(deck[2], prefs)).toBe(2);
    // parts with no Cyril parallel are left alone
    expect(alternativeIndex(deck[3], prefs)).toBe(0);
    expect(alternativeIndex(deck[5], prefs)).toBe(0);
  });

  it('switching back to Basil at a later part restores Basil after it', () => {
    let prefs = carryAnaphora(deck, 2, { '12_agioas_agioas': 1 });
    expect(alternativeIndex(deck[4], prefs)).toBe(1);
    prefs = carryAnaphora(deck, 4, { ...prefs, '14_alrshomat': 0 });
    expect(alternativeIndex(deck[4], prefs)).toBe(0);
    expect(alternativeIndex(deck[5], prefs)).toBe(0);
  });

  it('does nothing when the part carries no anaphora label', () => {
    const prefs = carryAnaphora(deck, 5, { '20_el_qisma': 1 });
    expect(alternativeIndex(deck[6], prefs)).toBe(0);
    expect(prefs['21_intro_qisma']).toBeUndefined();
  });
});
