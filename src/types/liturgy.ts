// AlternativeItem كما يجيء من الـ backend في الـ sections
export interface AlternativeItem {
    label: string;
    title: string;
    style?: number;
    content?: any[];
    lines?: any[];
    has_coptic?: boolean;
}

// AlternativeItem كما يجيء في الـ slides (بعد تحويل الـ Controller)
export interface SlideAlternativeItem {
    label: string;
    title: string;
    lines: any[];
    has_coptic: boolean;
}

export interface RegularSection {
    id: string;
    code: string;
    name_ar: string;
    title?: string;
    style?: number;
    has_alternatives?: false;
    content?: any[];
    readings?: any[]; // For compatibility with Controller transformation
    [key: string]: unknown;
}

export interface AlternativeSection {
    id: string;
    code: string;
    name_ar: string;
    title?: string;
    style?: number;
    has_alternatives: true;
    active_index: number;
    alternatives: AlternativeItem[];
    readings?: any[];
    [key: string]: unknown;
}

export type LiturgySection = RegularSection | AlternativeSection;

export interface LiturgyRequestData {
  dayKey: number | string;
  dayName: string;
  season: string;
  popename?: string;
  patron?: string;
  diocesan_bishop?: {
    name?: string;
    role?: string;
    coRole?: string;
    DefNoun?: string;
  } | null;
  visiting_bishops?: Array<{
    name?: string;
    role?: string;
    coRole?: string;
    DefNoun?: string;
  }>;
  bishoprole?: string;
  bishopCoRole?: string;
  DefNoun?: string;
  bishopname?: string;
  [key: string]: unknown;
}

// نوع خاص بالـ Slide اللي فيها alternatives (بعد تحويل الـ Controller)
export interface SlideAlternativeSection {
    id: string;
    section_code: string;
    section_name: string;
    has_alternatives: true;
    active_index: number;
    alternatives: SlideAlternativeItem[];
}

export interface LiturgicalLine {
  id: number;
  lang_type: 'arabic' | 'coptic' | 'arabic_coptic' | 'english' | string;
  text: string;
  speaker?: string | null;
}

export interface LegacyLiturgicalContentBlock {
  speaker?: string | null;
  text_ar: string[];
  text_co: string[];
  text_ar_co: string[];
}

/** One source line, with each language explicitly attached to that row. */
export interface LiturgicalRow {
  id: string;
  co?: string;
  arCo?: string;
  ar?: string;
  role?: 'priest' | 'people' | 'deacon' | string;
  flags?: string[];
}

export interface LiturgicalContentBlock {
  speaker?: string | null;
  rows: LiturgicalRow[];
}

export type AnyLiturgicalContentBlock = LiturgicalContentBlock | LegacyLiturgicalContentBlock;

export interface LiturgicalTitles {
  ar?: string;
  co?: string;
  en?: string;
  [lang: string]: string | undefined;
}

export interface LiturgicalUnitJSON {
  schemaVersion: string;
  id: string;
  family: string;
  type: string;
  titles: LiturgicalTitles;
  speaker?: string | null;
  style: number;
  intonation?: string | null;
  conclusion?: string | null;
  has_coptic: boolean;
  content: AnyLiturgicalContentBlock[];
  lines: LiturgicalLine[];
}

export interface LiturgicalNavigationItem {
  id: string;
  title_ar: string;
  type: string;
  has_coptic: boolean;
}

export interface LiturgicalNavigationIndex {
  version: string;
  generated_at: string;
  total_units: number;
  families: Record<string, LiturgicalNavigationItem[]>;
  coptic_days?: Record<string, string[]>;
  coptic_sundays?: Record<string, string[]>;
}
