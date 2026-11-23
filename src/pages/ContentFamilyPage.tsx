import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import HosLayout from '@/layouts/HosLayout';
import { Link } from '@/lib/router';

type NavItem = { id: string; title_ar: string; type?: string };
type NavGroup = { id: string; title_ar: string; parent: string | null; order: number; showOnHome: boolean; families: string[]; sequenceIds?: string[] };
type NavIndex = { families?: Record<string, NavItem[]>; groups?: NavGroup[] };

export default function ContentFamilyPage() {
  const { family = '' } = useParams<{ family: string }>();
  const [index, setIndex] = useState<NavIndex | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    window.electronAPI.content.getNavigationIndex().then((value) => {
      if (!value?.families) throw new Error('فهرس المحتوى غير متاح');
      setIndex(value as NavIndex);
    }).catch((e: unknown) => setError(e instanceof Error ? e.message : 'تعذر تحميل فهرس المحتوى'));
  }, []);
  const group = index?.groups?.find((item) => item.id === family);
  const items = index?.families?.[family] ?? [];
  const childFamilies = group?.families ?? [];
  return <HosLayout title={family}>
    <div className="space-y-4" dir="rtl">
      <h1 className="text-2xl font-bold">{group?.title_ar || items[0]?.title_ar || family}</h1>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {!error && index && !group && !index.families?.[family] && <p role="alert">هذه المجموعة غير موجودة في الفهرس.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {childFamilies.map((child) => <Link key={child} href={`/content/${encodeURIComponent(child)}`} className="rounded-xl border bg-card p-4 hover:border-primary">
          <span className="block font-semibold">{index?.families?.[child]?.[0]?.title_ar || child}</span>
        </Link>)}
        {(group?.sequenceIds || []).map((sequenceId) => <Link key={sequenceId} href={`/presentation/sequence/${encodeURIComponent(sequenceId)}`} className="rounded-xl border bg-card p-4 hover:border-primary">
          <span className="block font-semibold">{sequenceId.replaceAll('_', ' ')}</span>
        </Link>)}
        {items.map((item) => <Link key={item.id} href={`/presentation/unit/${encodeURIComponent(item.id)}`} className="rounded-xl border bg-card p-4 hover:border-primary">
          <span className="block font-semibold">{item.title_ar || item.id}</span>
          <span className="text-xs text-muted-foreground">{item.type || ''}</span>
        </Link>)}
      </div>
    </div>
  </HosLayout>;
}
