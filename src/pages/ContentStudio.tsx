import { useCallback, useEffect, useMemo, useState } from 'react';
import { Head } from '@/lib/router';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronLeft, ChevronRight, FilePlus, Folder, Save, Trash2, ArrowUp, ArrowDown, Plus, Search } from 'lucide-react';

/**
 * استوديو المحتوى: شجرة القطع على الشمال، ومحرّر القطعة على اليمين، وشاشة ترتيب القداس.
 *
 * Everything it writes is the same file the presentation reads: a piece under
 * resources/content/pieces with its key in pieces/index.json, and the mass order
 * in resources/content/liturgy/order/index.json.
 */

/** أسماء الفولدرات بالعربي: التخزين إنجليزي والعرض عربي. */
const FOLDER_LABELS: Record<string, string> = {
  absolutions: 'التحليل',
  agpeya: 'الأجبية',
  asbasmos: 'الإسبسمس',
  blessings: 'البركات',
  canons: 'القوانين',
  conclusions: 'الختامات',
  confessions: 'الاعترافات',
  doxologies: 'الذوكصولوجيات',
  fraction: 'القسمة',
  hymns: 'الألحان',
  incense: 'رفع البخور',
  introductions: 'المقدمات',
  litanies: 'الأواشي',
  mass: 'القداس',
  'mass/anaphora-and-sanctification': 'تقديس الحمل',
  'mass/conclusion-and-blessing': 'الختام والبركة',
  'mass/fraction-and-distribution': 'القسمة والتوزيع',
  'mass/litanies': 'أواشي القداس',
  'mass/readings': 'قراءات القداس',
  prayers: 'الصلوات',
  psalmody: 'التسبحة',
  psalms: 'المزامير',
  readings: 'القراءات',
  responses: 'المردات',
  sanctifications: 'التقديسات',
  signings: 'الرشومات',
  theotokias: 'الثيؤطوكسيات',
};

const label = (folder: string) => FOLDER_LABELS[folder] ?? folder.split('/').pop() ?? folder;

interface TreeNode { path: string; count: number; children: TreeNode[]; total: number }
interface PieceRow { path: string; title: string; entries: number }
interface Block { speaker?: string | null; text_ar?: string[]; text_ar_co?: string[]; text_co?: string[] }
interface Piece { code?: string; title?: string; style?: number; entries?: Record<string, any>; content?: Block[]; [key: string]: unknown }
interface OrderSection { key: string; value: unknown }
interface OrderFile { schemaVersion: number; note?: string; seasons: Record<string, { label: string; sections: Record<string, unknown> }>; prologues: unknown[] }

const api = () => (typeof window !== 'undefined' ? (window as any).electronAPI?.content?.studio : undefined);

function buildTree(rows: Array<{ path: string; count: number }>): TreeNode[] {
  const roots: TreeNode[] = [];
  const byPath = new Map<string, TreeNode>();
  const ensure = (path: string): TreeNode => {
    const found = byPath.get(path);
    if (found) return found;
    const node: TreeNode = { path, count: 0, children: [], total: 0 };
    byPath.set(path, node);
    const parentPath = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
    if (parentPath) ensure(parentPath).children.push(node);
    else roots.push(node);
    return node;
  };
  for (const row of rows) {
    const node = ensure(row.path);
    node.count = row.count;
  }
  const total = (node: TreeNode): number => {
    node.total = node.count + node.children.reduce((sum, child) => sum + total(child), 0);
    return node.total;
  };
  roots.forEach(total);
  const sort = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => a.path.localeCompare(b.path));
    nodes.forEach(node => sort(node.children));
  };
  sort(roots);
  return roots;
}

const linesToText = (lines?: string[]) => (lines ?? []).join('\n');
const textToLines = (text: string) => text.split('\n').map(line => line.trimEnd()).filter((line, index, all) => line.length > 0 || all.length > 1);

export default function ContentStudio() {
  const [tab, setTab] = useState<'pieces' | 'order'>('pieces');
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({});
  const [folderPieces, setFolderPieces] = useState<Record<string, PieceRow[]>>({});
  const [selected, setSelected] = useState<string>('');
  const [piece, setPiece] = useState<Piece | null>(null);
  const [dirty, setDirty] = useState(false);
  const [entry, setEntry] = useState<string>('');
  const [keys, setKeys] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState<OrderFile | null>(null);
  const [season, setSeason] = useState('annual');
  const [orderDirty, setOrderDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [blockedKeys, setBlockedKeys] = useState<string[] | null>(null);
  const [ask, setAsk] = useState<{ title: string; fields: string[]; submit: (values: string[]) => void } | null>(null);
  const [askValues, setAskValues] = useState<string[]>([]);

  /** بديل window.prompt: النسخة اللي على الديسكتوب مبتدعمهوش، فالسؤال بيظهر جوه الصفحة. */
  const askFor = (title: string, fields: Array<{ label: string; value: string }>, submit: (values: string[]) => void) => {
    setAskValues(fields.map(field => field.value));
    setAsk({ title, fields: fields.map(field => field.label), submit });
  };

  const canWrite = !!api();

  useEffect(() => {
    if (!canWrite) return;
    api().tree().then((rows: Array<{ path: string; count: number }>) => setTree(buildTree(rows)));
    api().readOrder().then((value: OrderFile | null) => setOrder(value));
  }, [canWrite]);

  const loadFolder = useCallback(async (folder: string) => {
    if (folderPieces[folder]) return;
    const rows = await api().pieces(folder);
    setFolderPieces(prev => ({ ...prev, [folder]: rows }));
  }, [folderPieces]);

  const toggle = async (node: TreeNode) => {
    const open = !openFolders[node.path];
    setOpenFolders(prev => ({ ...prev, [node.path]: open }));
    if (open) await loadFolder(node.path);
  };

  const openPiece = async (path: string) => {
    const value = await api().readPiece(path);
    setSelected(path);
    setPiece(value as Piece);
    setEntry('');
    setDirty(false);
    setKeys(await api().pieceKeys(path));
    setBlockedKeys(null);
    setMessage('');
  };

  const savePiece = async () => {
    if (!piece || !selected) return;
    await api().savePiece(selected, piece);
    setDirty(false);
    setKeys(await api().pieceKeys(selected));
    setMessage('تم الحفظ');
  };

  const renamePiece = async () => {
    if (!piece || !selected) return;
    const folder = selected.includes('/') ? selected.slice(0, selected.lastIndexOf('/')) : '';
    const current = selected.split('/').pop() ?? '';
    const stem = current.replace(/\.json$/, '');
    const oldKey = String((piece as Piece).code ?? keys[0] ?? '');
    const source = selected;
    askFor('تغيير اسم القطعة ومفتاحها', [
      { label: 'اسم الملف (بدون .json)', value: stem },
      { label: 'الكود اللي الخدمة بتنادي بيه القطعة', value: oldKey },
    ], async ([next, nextKey]) => {
      let target = source;
      const nameChanged = !!next && next !== stem;
      const keyChanged = !!nextKey && nextKey !== oldKey;
      if (!nameChanged && !keyChanged) return;
      if (nameChanged) {
        target = folder ? `${folder}/${next}.json` : `${next}.json`;
        await api().renamePiece(source, target);
      }
      let receipt: { updated: Array<{ file: string; count: number }>; aliasKept: boolean; sourceReferences: string[] } | null = null;
      if (keyChanged && oldKey) {
        receipt = await api().renameKey(target, oldKey, nextKey);
      }
      setSelected(target);
      setFolderPieces({});
      setTree(buildTree(await api().tree()));
      setKeys(await api().pieceKeys(target));
      setPiece(await api().readPiece(target) as Piece);
      const parts = [nameChanged ? 'اتغير الاسم' : '', keyChanged ? 'اتغير الكود' : ''].filter(Boolean);
      const moved = receipt ? receipt.updated.reduce((sum, row) => sum + row.count, 0) : 0;
      const files = receipt ? receipt.updated.length : 0;
      const tail = receipt && keyChanged
        ? ` · اتحدّث ${moved} مرجع في ${files} ملف`
        : '';
      const alias = receipt?.aliasKept
        ? ` · سبت الكود القديم كمرادف لأن ${receipt.sourceReferences.length} ملف في الكود لسه بيستخدمه`
        : '';
      setMessage(parts.join(' و ') + tail + alias);
    });
  };

  const deletePiece = async (force = false) => {
    if (!selected) return;
    const receipt = await api().deletePiece(selected, force);
    if (!receipt.deleted) {
      setKeys(receipt.keys);
      setBlockedKeys(receipt.keys);
      setMessage(`مش هينفع تتحذف: فيه ${receipt.keys.length} مفتاح بيشاور عليها.`);
      return;
    }
    setBlockedKeys(null);
    setSelected('');
    setPiece(null);
    setFolderPieces({});
    setTree(buildTree(await api().tree()));
    setMessage('تم الحذف');
  };

  const addPiece = async () => {
    const folder = Object.keys(openFolders).filter(path => openFolders[path]).pop() ?? '';
    if (!folder) {
      setMessage('افتح فولدر الأول، القطعة الجديدة بتتحط جواه.');
      return;
    }
    askFor('قطعة جديدة في ' + label(folder), [{ label: 'اسم الملف (بدون .json)', value: '' }, { label: 'المفتاح اللي الخدمة بتنادي بيه القطعة', value: '' }], async ([name, code]) => {
      if (!name || !code) return;
      const path = `${folder}/${name}.json`;
      await api().createPiece(path, { code, title: name, style: 1, content: [{ speaker: null, text_ar: [''], text_ar_co: [], text_co: [] }] }, code);
      setFolderPieces({});
      setTree(buildTree(await api().tree()));
      await openPiece(path);
    });
  };

  const currentBlocks = (): Block[] => {
    if (!piece) return [];
    if (entry && piece.entries) return (piece.entries[entry]?.content ?? []) as Block[];
    return (piece.content ?? []) as Block[];
  };

  const setBlocks = (blocks: Block[]) => {
    if (!piece) return;
    setDirty(true);
    if (entry && piece.entries) {
      setPiece({ ...piece, entries: { ...piece.entries, [entry]: { ...piece.entries[entry], content: blocks } } });
    } else {
      setPiece({ ...piece, content: blocks });
    }
  };

  const sections: OrderSection[] = useMemo(() => {
    const list = order?.seasons?.[season]?.sections ?? {};
    return Object.entries(list).map(([key, value]) => ({ key, value }));
  }, [order, season]);

  const setSections = (next: OrderSection[]) => {
    if (!order) return;
    const rebuilt: Record<string, unknown> = {};
    for (const section of next) rebuilt[section.key] = section.value;
    setOrder({ ...order, seasons: { ...order.seasons, [season]: { ...order.seasons[season], sections: rebuilt } } });
    setOrderDirty(true);
  };

  const move = (index: number, delta: number) => {
    const next = [...sections];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setSections(next);
  };

  const removeSection = (index: number) => setSections(sections.filter((_, i) => i !== index));

  const addSection = () => {
    askFor('قسم جديد في ترتيب القداس', [{ label: 'اسم القسم في الترتيب', value: '' }, { label: 'مفتاح القطعة اللي القسم ده بيطبعها', value: '' }], ([key, code]) => {
      if (!key || !code) return;
      setSections([...sections, { key, value: code }]);
    });
  };

  const saveOrder = async () => {
    if (!order) return;
    await api().saveOrder(order);
    setOrderDirty(false);
    setMessage('تم حفظ ترتيب القداس');
  };

  const filteredPieces = (rows: PieceRow[]) =>
    query.trim() ? rows.filter(row => row.title.includes(query) || row.path.includes(query)) : rows;

  if (!canWrite) {
    return (
      <div className="mx-auto max-w-xl px-6 py-16 text-center" dir="rtl">
        <Head title="استوديو المحتوى" />
        <h1 className="text-lg font-bold">الاستوديو بيكتب ملفات، فبيشتغل في نسخة سطح المكتب بس</h1>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      <Head title="استوديو المحتوى" />
      <header className="flex items-center justify-between border-b px-6 py-3">
        <div className="flex items-center gap-2">
          <Button variant={tab === 'pieces' ? 'default' : 'ghost'} className="rounded-full" onClick={() => { setTab('pieces'); setMessage(''); }}>القطع</Button>
          <Button variant={tab === 'order' ? 'default' : 'ghost'} className="rounded-full" onClick={() => { setTab('order'); setMessage(''); }}>القداس</Button>
        </div>
        <span className="text-xs text-muted-foreground">{message}</span>
      </header>

      {tab === 'pieces' ? (
        <div className="flex h-[calc(100vh-57px)]">
          <aside className="w-80 shrink-0 overflow-y-auto border-l p-3">
            <div className="mb-2 flex items-center gap-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input value={query} onChange={event => setQuery(event.target.value)} placeholder="بحث في القطع" className="w-full rounded-lg border px-2 py-1 text-sm" />
            </div>
            <ul className="space-y-0.5 text-sm">
              {tree.map(node => (
                <TreeBranch
                  key={node.path}
                  node={node}
                  depth={0}
                  openFolders={openFolders}
                  pieces={folderPieces}
                  selected={selected}
                  query={query}
                  onToggle={toggle}
                  onOpenPiece={openPiece}
                  filter={filteredPieces}
                />
              ))}
            </ul>
            <Button variant="ghost" size="sm" className="mt-2 w-full justify-start gap-1 text-xs" onClick={addPiece}>
              <FilePlus className="h-3.5 w-3.5" /> قطعة جديدة
            </Button>
          </aside>

          <main className="flex-1 overflow-y-auto p-4">
            {!piece ? (
              <p className="text-sm text-muted-foreground">اختار قطعة من الشجرة.</p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={piece.title ?? ''}
                    onChange={event => { setDirty(true); setPiece({ ...piece, title: event.target.value }); }}
                    className="min-w-[240px] flex-1 rounded-lg border px-3 py-1.5 text-lg font-bold"
                  />
                  <span className="rounded-full bg-muted px-3 py-1 text-xs">{selected}</span>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs">يستخدمها {keys.length} مفتاح</span>
                </div>

                {piece.entries && (
                  <div className="flex flex-wrap gap-1">
                    {Object.keys(piece.entries).map(name => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setEntry(entry === name ? '' : name)}
                        className={cn('rounded-full border px-3 py-1 text-xs', entry === name ? 'bg-primary text-primary-foreground' : 'bg-background')}
                      >
                        {name}
                      </button>
                    ))}
                    <button type="button" className="rounded-full border px-3 py-1 text-xs" onClick={() => setEntry('')}>القطعة كلها</button>
                  </div>
                )}

                <div className="space-y-2">
                  {currentBlocks().map((block, index) => (
                    <div key={index} className="rounded-xl border p-2">
                      <div className="mb-1 flex items-center gap-2">
                        <input
                          value={block.speaker ?? ''}
                          placeholder="المتكلم"
                          onChange={event => {
                            const next = [...currentBlocks()];
                            next[index] = { ...block, speaker: event.target.value };
                            setBlocks(next);
                          }}
                          className="w-40 rounded border px-2 py-0.5 text-xs"
                        />
                        <Button variant="ghost" size="sm" className="text-xs text-destructive" onClick={() => setBlocks(currentBlocks().filter((_, i) => i !== index))}>حذف السطر</Button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(['text_ar', 'text_ar_co', 'text_co'] as const).map(field => (
                          <textarea
                            key={field}
                            dir={field === 'text_co' ? 'ltr' : 'rtl'}
                            value={linesToText(block[field])}
                            onChange={event => {
                              const next = [...currentBlocks()];
                              next[index] = { ...block, [field]: textToLines(event.target.value) };
                              setBlocks(next);
                            }}
                            className="h-24 rounded border p-1 text-sm"
                            placeholder={field === 'text_ar' ? 'عربي' : field === 'text_ar_co' ? 'قبطي معرب' : 'قبطي'}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setBlocks([...currentBlocks(), { speaker: null, text_ar: [''], text_ar_co: [], text_co: [] }])}>
                    <Plus className="h-3.5 w-3.5" /> سطر
                  </Button>
                  <Button size="sm" onClick={savePiece} disabled={!dirty}><Save className="h-3.5 w-3.5" /> حفظ</Button>
                  <Button variant="outline" size="sm" onClick={renamePiece}>تغيير الاسم</Button>
                  <Button variant="destructive" size="sm" onClick={() => deletePiece(false)}><Trash2 className="h-3.5 w-3.5" /> حذف</Button>
                  {blockedKeys && (
                    <Button variant="destructive" size="sm" onClick={() => deletePiece(true)}>حذف بالرغم من {blockedKeys.length} مفتاح</Button>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      ) : (
        <div className="mx-auto max-w-3xl p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <select value={season} onChange={event => setSeason(event.target.value)} className="rounded-lg border px-3 py-1.5 text-sm">
              {Object.entries(order?.seasons ?? {}).map(([key, value]) => (
                <option key={key} value={key}>{value.label}</option>
              ))}
            </select>
            <Button size="sm" onClick={saveOrder} disabled={!orderDirty}><Save className="h-3.5 w-3.5" /> حفظ الترتيب</Button>
            <Button variant="secondary" size="sm" onClick={addSection}><Plus className="h-3.5 w-3.5" /> قسم</Button>
          </div>
          <ol className="space-y-1">
            {sections.map((section, index) => (
              <li key={section.key} className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm">
                <span className="w-8 text-xs text-muted-foreground">{index + 1}</span>
                <span className="flex-1 font-bold">{section.key}</span>
                <span className="max-w-[45%] truncate text-xs text-muted-foreground">
                  {Array.isArray(section.value) ? `بدائل: ${(section.value as any[]).map(v => v.label).join(' / ')}` : String(section.value)}
                </span>
                <Button variant="ghost" size="icon" className="h-7 w-7" disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" disabled={index === sections.length - 1} onClick={() => move(index, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeSection(index)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </li>
            ))}
          </ol>
        </div>
      )}

      {ask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-xl border bg-background p-4 shadow-lg">
            <p className="text-sm font-bold">{ask.title}</p>
            {ask.fields.map((field, index) => (
              <label key={field} className="block space-y-1">
                <span className="text-xs text-muted-foreground">{field}</span>
                <input
                  autoFocus={index === 0}
                  value={askValues[index] ?? ''}
                  onChange={event => setAskValues(prev => prev.map((value, i) => (i === index ? event.target.value : value)))}
                  className="w-full rounded-lg border px-2 py-1 text-sm"
                />
              </label>
            ))}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setAsk(null)}>إلغاء</Button>
              <Button size="sm" onClick={() => { const values = askValues.map(value => value.trim()); const submit = ask.submit; setAsk(null); submit(values); }}>تأكيد</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TreeBranch({ node, depth, openFolders, pieces, selected, query, onToggle, onOpenPiece, filter }: {
  node: TreeNode;
  depth: number;
  openFolders: Record<string, boolean>;
  pieces: Record<string, PieceRow[]>;
  selected: string;
  query: string;
  onToggle: (node: TreeNode) => void;
  onOpenPiece: (path: string) => void;
  filter: (rows: PieceRow[]) => PieceRow[];
}) {
  const open = !!openFolders[node.path];
  const rows = filter(pieces[node.path] ?? []);
  return (
    <li>
      <button
        type="button"
        onClick={() => onToggle(node)}
        className="flex w-full items-center gap-1 rounded px-1 py-1 text-right hover:bg-muted"
        style={{ paddingRight: depth * 12 + 4 }}
      >
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        <Folder className="h-3.5 w-3.5 text-primary" />
        <span className="flex-1 truncate font-bold">{label(node.path)}</span>
        <span className="rounded-full bg-muted px-2 text-[11px] text-muted-foreground">{node.total}</span>
      </button>
      {open && (
        <ul>
          {node.children.map(child => (
            <TreeBranch
              key={child.path}
              node={child}
              depth={depth + 1}
              openFolders={openFolders}
              pieces={pieces}
              selected={selected}
              query={query}
              onToggle={onToggle}
              onOpenPiece={onOpenPiece}
              filter={filter}
            />
          ))}
          {rows.map(row => (
            <li key={row.path}>
              <button
                type="button"
                onClick={() => onOpenPiece(row.path)}
                className={cn('flex w-full items-center gap-1 rounded px-1 py-1 text-right text-xs hover:bg-muted', selected === row.path && 'bg-primary/10 font-bold')}
                style={{ paddingRight: (depth + 1) * 12 + 4 }}
              >
                <ChevronRight className="h-3 w-3 opacity-40" />
                <span className="flex-1 truncate">{row.title}</span>
                {row.entries > 1 && <span className="rounded-full bg-muted px-1.5 text-[10px]">×{row.entries}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
