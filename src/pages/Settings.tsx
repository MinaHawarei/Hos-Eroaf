import { normalizeChromaBackground } from '@/core/presentation/chromaBackground';
import HosLayout from '@/layouts/HosLayout';
import { useAppearance } from '@/composables/useAppearance';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Info,
  Languages,
  Monitor,
  Pencil,
  RefreshCw,
  Settings as SettingsIcon,
  Trash2,
  Type,
  User,
  Users,
  Plus,
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { router, useForm } from '@/lib/router';
import { GitHubSyncService, SyncProgress } from '@/services/GitHubSyncService';
import { settingsManager } from '@/services/settingsService';
import { DEFAULT_PATRONS_LIST } from '@/core/settings/defaultChurchConfig';
import {
  LANGUAGE_COLUMNS,
  LANGUAGE_LABELS,
  languageLimit,
  type LanguageColumn,
} from '@/core/settings/settingsManager';
import { useIsMobile } from '@/hooks/use-mobile';
import { PageHeader, StatRow } from '@/components/ui/page-header';
import { Panel, PanelHeader } from '@/components/ui/panel';
import { Field, SelectInput, TextInput } from '@/components/ui/field';
import { CheckRow, Segmented, ToggleRow } from '@/components/ui/choice';
import { Button } from '@/components/ui/button';

/**
 * Represents a member of the Coptic Clergy (Bishop or Metropolitan).
 * Used for dynamic text replacement in liturgical prayers (e.g., Diptych).
 */
type Bishop = {
  /** The name of the bishop (e.g., "Mina") */
  name: string;
  /** Arabic role title: 'أسقف' (Bishop) or 'مطران' (Metropolitan) */
  role: string;
  /** Coptic-derived role title: 'أبيسكوبوس' or 'متروبوليتيس' */
  coRole: string;
  /** Definite noun/article used in liturgical phrasing (e.g., 'ان' or 'ام') */
  DefNoun: string;
};

type Props = {
  lastUpdated: string | null;
  appVersion: string;
  currentReadingsVersion: string | null;
  initialChurchData?: any; // البيانات المخزنة مسبقاً من السيرفر
  patronsList?: string[];
};

/** The three language columns, each with the sample line the reader will see. */
const LANGUAGE_SAMPLES: Record<LanguageColumn, string> = {
  ar: 'نسجد لآب النور وإبنه الوحيد',
  ar_co: 'تين أوأوشت إم إفيوت',
  co: 'Ⲧⲉⲛⲟⲩⲱϣⲧ ⲙⲪⲓⲱⲧ',
};

const SECTIONS = [
  { id: 'church', label: 'الكنيسة والكهنوت' },
  { id: 'display', label: 'العرض واللغة' },
  { id: 'studio', label: 'استوديو المحتوى' },
  { id: 'updates', label: 'تحديث المحتوى' },
  { id: 'about', label: 'عن التطبيق' },
];

export default function Settings(props: Partial<Props>) {
  const { appearance, updateAppearance } = useAppearance();
  const isMobile = useIsMobile();
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateResult, setUpdateResult] = useState<'none' | 'available' | 'error' | 'syncing' | 'completed' | null>(null);
  const [syncProgress, setSyncProgress] = useState<SyncProgress>({ total: 0, current: 0, currentFile: '', status: 'checking' });
  const [localVersionInfo, setLocalVersionInfo] = useState<{ version: string, last_updated: string } | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [appVersion, setAppVersion] = useState(props.appVersion || '0.1.0');
  const [activeSection, setActiveSection] = useState('church');

  const storedSettings = settingsManager.getSettings();
  const [chromaBackground, setChromaBackground] = useState(storedSettings.chromaBackground);
  const [languages, setLanguages] = useState<LanguageColumn[]>(storedSettings.languages);
  const [appLanguage, setAppLanguage] = useState(storedSettings.language);
  const churchData = props.initialChurchData || storedSettings.church;
  const patrons = props.patronsList && props.patronsList.length > 0 ? props.patronsList : DEFAULT_PATRONS_LIST;
  // Writing the downloaded content needs the desktop app; the browser keeps a published copy.
  const canSyncContent = typeof window === 'undefined' || !!window.electronAPI?.content?.saveFile;
  const lastUpdated = props.lastUpdated || storedSettings.lastContentUpdate;
  const currentReadingsVersion = props.currentReadingsVersion || storedSettings.readingsVersion;
  const limit = languageLimit(isMobile);

  useEffect(() => {
    const stored = localStorage.getItem('app_content_version');
    if (stored) {
      setLocalVersionInfo(JSON.parse(stored));
    }
    if (typeof window !== 'undefined' && window.electronAPI?.app?.getVersion) {
      window.electronAPI.app.getVersion().then((v) => { if (v) setAppVersion(v); });
    }
  }, []);

  const { data, setData } = useForm({
    patron: churchData?.patron || 'العذراء مريم',
    popename: churchData?.popename || 'تواضروس الثاني',
    diocesan_bishop: churchData?.diocesan_bishop || {
      name: '',
      role: 'أسقف',
      coRole: 'أبيسكوبوس',
      DefNoun: 'ان ',
    },
    hasVisitingBishops: (churchData?.visiting_bishops?.length || 0) > 0,
    visiting_bishops: churchData?.visiting_bishops || ([] as Bishop[]),
    baseFontSize: storedSettings.baseFontSize || 28
  });

  /**
   * Maps the Arabic role to its Coptic-derived equivalent.
   * @param role - 'مطران' (Metropolitan) or 'أسقف' (Bishop)
   */
  const getCoRole = (role: string) => {
    if (role === 'مطران') return 'متروبوليتيس';
    return 'أبيسكوبوس';
  };

  /**
   * Determines the liturgical definite noun suffix based on the role.
   * Used for grammatical correctness in prayers.
   */
  const getDefNoun = (role: string) => {
    if (role === 'مطران') return 'ام';
    return 'ان ';
  };

  const handleDiocesanRoleChange = (role: string) => {
    setData('diocesan_bishop', {
      ...data.diocesan_bishop,
      role,
      coRole: getCoRole(role),
      DefNoun: getDefNoun(role),
    });
  };

  /**
   * Persists church settings (Clergy names, Patron) for every component that
   * needs them while the presentation is open.
   */
  const handleSaveChurchData = (e: React.FormEvent) => {
    e.preventDefault();

    const dataToSave = {
      patron: data.patron,
      popename: data.popename,
      diocesan_bishop: data.diocesan_bishop,
      visiting_bishops: data.hasVisitingBishops ? data.visiting_bishops : [],
    };

    settingsManager.saveChurchSettings(dataToSave);
    settingsManager.saveSettings({ baseFontSize: data.baseFontSize });

    setData('visiting_bishops', dataToSave.visiting_bishops);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const addVisitingBishop = () => {
    setData('visiting_bishops', [...data.visiting_bishops, { name: '', role: 'أسقف', coRole: 'أبيسكوبوس', DefNoun: 'ان ' }]);
  };

  const removeVisitingBishop = (index: number) => {
    setData('visiting_bishops', data.visiting_bishops.filter((_: Bishop, i: number) => i !== index));
  };

  const updateVisitingBishop = (index: number, field: keyof Bishop, value: string) => {
    const newBishops = [...data.visiting_bishops];
    newBishops[index] = { ...newBishops[index], [field]: value };
    if (field === 'role') {
      newBishops[index].coRole = getCoRole(value);
      newBishops[index].DefNoun = getDefNoun(value);
    }
    setData('visiting_bishops', newBishops);
  };

  /**
   * Ticks or unticks one language column. The limit is enforced here, so a
   * fourth language on a phone waits until one of the three is unticked.
   */
  const toggleLanguage = (column: LanguageColumn) => {
    const ticked = languages.includes(column);
    if (!ticked && languages.length >= limit) return;
    const next = ticked ? languages.filter((item) => item !== column) : [...languages, column];
    const ordered = LANGUAGE_COLUMNS.filter((item) => next.includes(item));
    setLanguages(ordered);
    settingsManager.saveSettings({ languages: ordered });
  };

  /**
   * Connects to GitHubSyncService to check for and apply content updates.
   */
  const checkForUpdates = async () => {
    setCheckingUpdates(true);
    setUpdateResult(null);
    try {
      const syncService = new GitHubSyncService();

      syncService.onProgress = (progress) => {
        if (progress.status === 'downloading') {
          setUpdateResult('syncing');
          setSyncProgress(progress);
        }
      };

      const hasUpdates = await syncService.checkForUpdates();

      if (!hasUpdates) {
        setUpdateResult('none');
        setCheckingUpdates(false);
        return;
      }

      setUpdateResult('syncing');
      const updatedVersion = await syncService.performSync();
      setLocalVersionInfo(updatedVersion);
      setUpdateResult('completed');
    } catch (error) {
      console.error('Update failed:', error);
      setUpdateResult('error');
    } finally {
      setCheckingUpdates(false);
    }
  };

  const percent = Math.round((syncProgress.current / (syncProgress.total || 1)) * 100);
  const rail = useMemo(() => SECTIONS, []);

  return (
    <HosLayout title="الإعدادات">
      <div className="page-wrap">
        <PageHeader
          icon={<SettingsIcon className="h-5 w-5" />}
          title="الإعدادات"
          subtitle="بيانات الكنيسة، ولغات العرض، ولغة التطبيق"
        />

        <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
          {/* Section rail (desktop) */}
          <aside className="settings-rail hidden lg:flex" aria-label="أقسام الإعدادات">
            {rail.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                aria-current={activeSection === section.id ? 'true' : undefined}
                onClick={() => setActiveSection(section.id)}
              >
                {section.label}
              </a>
            ))}
            <span className="mt-2 flex items-center gap-1.5 px-3 text-[11px] text-muted-foreground">
              <Languages className="h-3.5 w-3.5" />
              {`${languages.length.toLocaleString('ar-EG')}/${limit.toLocaleString('ar-EG')} لغات`}
            </span>
          </aside>
          <div className="space-y-4">
            {/* الكنيسة والكهنوت */}
            <Panel id="church">
              <PanelHeader
                icon={<User className="h-4 w-4" />}
                title="الكنيسة والكهنوت"
                hint="بيتظهر في القداس"
              />

              <form onSubmit={handleSaveChurchData} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="شفيق الكنيسة">
                    <SelectInput value={data.patron} onChange={e => setData('patron', e.target.value)}>
                      {patrons.map(patron => (
                        <option key={patron} value={patron}>{patron}</option>
                      ))}
                    </SelectInput>
                  </Field>

                  <Field label="اسم البطريرك">
                    <TextInput
                      value={data.popename}
                      onChange={e => setData('popename', e.target.value)}
                      placeholder="مثال: تواضروس الثاني"
                    />
                  </Field>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="اسم الأب الأسقف">
                    <TextInput
                      value={data.diocesan_bishop.name}
                      onChange={e => setData('diocesan_bishop', { ...data.diocesan_bishop, name: e.target.value })}
                      placeholder="مثال: مينا"
                    />
                  </Field>

                  <Field label="الرتبة" hint={`اللقب الكنسي: ${data.diocesan_bishop.coRole}`}>
                    <SelectInput
                      value={data.diocesan_bishop.role}
                      onChange={e => handleDiocesanRoleChange(e.target.value)}
                    >
                      <option value="أسقف">أسقف</option>
                      <option value="مطران">مطران</option>
                    </SelectInput>
                  </Field>
                </div>

                <ToggleRow
                  checked={data.hasVisitingBishops}
                  onToggle={() => setData('hasVisitingBishops', !data.hasVisitingBishops)}
                  label="آباء ضيوف حاضرون"
                  hint="إضافة الآباء الآخرين الحاضرين للخدمة"
                  icon={<Users className="h-4 w-4 text-muted-foreground" />}
                />

                {data.hasVisitingBishops && (
                  <div className="space-y-3 pt-1">
                    {data.visiting_bishops.map((bishop: Bishop, index: number) => (
                      <div
                        key={index}
                        className="animate-in fade-in zoom-in-95 space-y-3 rounded-[12px] border border-dashed border-border p-3 duration-200"
                      >
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label="الرتبة">
                            <SelectInput
                              value={bishop.role}
                              onChange={e => updateVisitingBishop(index, 'role', e.target.value)}
                            >
                              <option value="أسقف">أسقف</option>
                              <option value="مطران">مطران</option>
                            </SelectInput>
                          </Field>
                          <Field label="اللقب الكنسي">
                            <TextInput value={bishop.coRole} disabled readOnly />
                          </Field>
                        </div>
                        <Field label="اسم الأب الضيف">
                          <div className="flex gap-2">
                            <TextInput
                              value={bishop.name}
                              onChange={e => updateVisitingBishop(index, 'name', e.target.value)}
                              placeholder="الاسم"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => removeVisitingBishop(index)}
                              aria-label="حذف الأب الضيف"
                              className="h-[42px] w-[42px] shrink-0 text-accent"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </Field>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={addVisitingBishop}
                      className="flex w-full items-center justify-center gap-2 rounded-[12px] border border-dashed border-primary/40 py-2.5 text-sm text-primary transition-colors hover:bg-primary/5"
                    >
                      <Plus className="h-4 w-4" />
                      إضافة أب ضيف
                    </button>
                  </div>
                )}

                <Button type="submit" disabled={savedSuccess} className="mt-1 w-full rounded-[12px] py-5 text-sm font-bold">
                  {savedSuccess ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      تم الحفظ
                    </>
                  ) : (
                    'حفظ بيانات الكنيسة'
                  )}
                </Button>
              </form>
            </Panel>

            {/* العرض واللغة */}
            <Panel id="display">
              <PanelHeader icon={<Type className="h-4 w-4" />} title="العرض واللغة" />

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">أعمدة اللغات في العرض</p>
                {LANGUAGE_COLUMNS.map((column) => {
                  const ticked = languages.includes(column);
                  const atLimit = !ticked && languages.length >= limit;
                  return (
                    <CheckRow
                      key={column}
                      checked={ticked}
                      onToggle={() => toggleLanguage(column)}
                      label={LANGUAGE_LABELS[column]}
                      sample={
                        <span className={column === 'co' ? 'font-coptic' : undefined}>
                          {LANGUAGE_SAMPLES[column]}
                        </span>
                      }
                      meta={ticked ? 'مفعّل' : atLimit ? `الحد ${limit.toLocaleString('ar-EG')}` : 'مخفي'}
                      disabled={atLimit}
                    />
                  );
                })}
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {`${limit.toLocaleString('ar-EG')} لغات كحد أقصى ${isMobile ? 'على الموبايل' : 'على الديسكتوب'} — استعدادًا للغات الجديدة.`}
                </p>
              </div>

              <div className="mt-5 space-y-2">
                <p className="text-xs font-medium text-muted-foreground">لغة التطبيق</p>
                <Segmented
                  label="لغة التطبيق"
                  value={appLanguage}
                  onChange={(value) => {
                    setAppLanguage(value);
                    settingsManager.saveSettings({ language: value });
                  }}
                  options={[
                    { value: 'ar', label: 'العربية' },
                    { value: 'en', label: 'English' },
                  ]}
                />
                <p className="text-xs text-muted-foreground">
                  لغة الواجهة نفسها؛ لغات أخرى هتتضاف هنا.
                </p>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">خلفية شاشة الكروما</p>
                  <Segmented
                    label="خلفية شاشة الكروما"
                    value={chromaBackground}
                    onChange={(value) => {
                      const next = normalizeChromaBackground(value);
                      setChromaBackground(next);
                      settingsManager.saveSettings({ chromaBackground: next });
                      void window.electronAPI?.window?.setChromaBackground?.(next).catch(console.error);
                    }}
                    options={[
                      { value: 'green', label: 'أخضر' },
                      { value: 'black', label: 'أسود' },
                    ]}
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>حجم النص الأساسي</span>
                    <span className="rounded-md bg-primary/10 px-1.5 py-0.5 font-bold text-primary">
                      {data.baseFontSize}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min="20"
                    max="80"
                    step="2"
                    value={data.baseFontSize}
                    aria-label="حجم النص الأساسي"
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setData('baseFontSize', val);
                      settingsManager.saveSettings({ baseFontSize: val });
                    }}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-secondary accent-primary"
                  />
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>صغير ٢٠</span>
                    <span>كبير ٨٠</span>
                  </div>
                </div>
              </div>

              <div
                className="mt-4 rounded-[12px] border border-dashed border-border px-4 py-3.5 text-center font-serif text-foreground"
                style={{ fontSize: `${Math.min(data.baseFontSize, 34)}px` }}
              >
                نسجد لآب النور، وإبنه الوحيد، والروح المعزي
              </div>
            </Panel>

            {/* استوديو المحتوى */}
            <Panel id="studio">
                <PanelHeader
                    icon={<Pencil className="h-5 w-5" />}
                    title="استوديو المحتوى"
                    hint="تعديل كل قطعة وترتيب القداس من غير كود"
                />
                <p className="mb-3 text-sm text-muted-foreground">
                    شجرة فولدرات القطع زي ما هي على الديسك، ومحرّر لكل قطعة، وشاشة ترتيب القداس لكل موسم. كل تعديل بيتحفظ في نفس الملفات اللي العرض بيقرأها.
                </p>
                <Button className="rounded-full" onClick={() => router.visit('/studio')}>
                    افتح الاستوديو
                </Button>
            </Panel>

            {/* تحديث المحتوى */}
            <Panel id="updates">
              <PanelHeader
                icon={<Download className="h-4 w-4" />}
                title="تحديث المحتوى"
                hint={canSyncContent ? undefined : 'سطح المكتب فقط'}
              />

              <StatRow icon={<Clock className="h-4 w-4" />} label="آخر تحديث" value={localVersionInfo?.last_updated || lastUpdated || 'لم يتم التحديث بعد'} />
              <StatRow icon={<BookOpen className="h-4 w-4" />} label="إصدار القراءات" value={localVersionInfo?.version || currentReadingsVersion || '—'} />

              <Button
                onClick={checkForUpdates}
                disabled={!canSyncContent || checkingUpdates || updateResult === 'syncing'}
                className="mt-3 w-full rounded-[12px] py-5 text-sm font-semibold"
              >
                <RefreshCw className={`h-4 w-4 ${checkingUpdates || updateResult === 'syncing' ? 'animate-spin' : ''}`} />
                {updateResult === 'syncing' ? 'جاري التحديث…' : checkingUpdates ? 'جاري التحقق…' : 'التحقق من التحديثات'}
              </Button>

              {!canSyncContent && (
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  تحديث المحتوى بينزّل الملفات ويحفظها على القرص، وده متاح في نسخة سطح المكتب فقط. المحتوى اللي بيتعرض في المتصفح هو نسخة ثابتة من وقت النشر.
                </p>
              )}

              {updateResult === 'syncing' && (
                <div className="animate-in fade-in mt-3 space-y-2 rounded-[12px] bg-primary/8 px-4 py-3">
                  <div className="flex items-center justify-between text-sm font-medium text-primary">
                    <span>جاري تحديث الملفات… ({syncProgress.current} من {syncProgress.total})</span>
                    <span className="text-xs">{percent}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-primary/20">
                    <div className="h-1.5 rounded-full bg-primary transition-all duration-300" style={{ width: `${percent}%` }} />
                  </div>
                  <p className="truncate text-[10px] text-muted-foreground" dir="ltr">{syncProgress.currentFile}</p>
                </div>
              )}

              {updateResult === 'completed' && (
                <div className="animate-in fade-in mt-3 flex items-center gap-2 rounded-[12px] bg-primary/8 px-4 py-3">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium text-foreground">تم التحديث بنجاح إلى إصدار {localVersionInfo?.version}</span>
                </div>
              )}

              {updateResult === 'none' && (
                <div className="animate-in fade-in mt-3 flex items-center gap-2 rounded-[12px] bg-primary/8 px-4 py-3">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium text-foreground">لا توجد تحديثات جديدة</span>
                </div>
              )}

              {updateResult === 'error' && (
                <div className="animate-in fade-in mt-3 flex items-center gap-2 rounded-[12px] bg-accent/10 px-4 py-3">
                  <AlertCircle className="h-4 w-4 text-accent" />
                  <span className="text-sm font-medium text-foreground">حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة.</span>
                </div>
              )}
            </Panel>

            {/* عن التطبيق */}
            <Panel id="about">
              <PanelHeader icon={<Info className="h-4 w-4" />} title="عن التطبيق" />
              <StatRow label="الاسم" value="هوس إيروف" />
              <StatRow label="الإصدار" value={appVersion} />
              <StatRow label="المظهر" value={<span className="capitalize">{appearance}</span>} />
            </Panel>
          </div>

        </div>
      </div>
    </HosLayout>
  );
}
