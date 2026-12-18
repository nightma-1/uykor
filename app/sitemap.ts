import type { MetadataRoute } from 'next';
import { publicClient } from '@/lib/supabase';
import { SITE } from '@/lib/i18n';
import { COLLECTIONS, collectionPath, getSeoApartments } from '@/lib/seo';

export const revalidate = 3600;

type Entry = { path: string; lastModified?: string; changeFrequency: 'daily' | 'weekly' | 'monthly'; priority: number };

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sb = publicClient();
  const [{ data: cx }, { data: devs }, { data: ls }, { data: ms }, { data: apts }] = await Promise.all([
    sb.from('complexes').select('slug, created_at').eq('published', true).eq('is_sample', false),
    sb.from('developers').select('slug, created_at').eq('is_sample', false),
    sb.from('listings').select('id, updated_at').eq('status', 'faol').limit(5000),
    sb.from('masters').select('id, updated_at').eq('status', 'faol').limit(5000),
    sb.from('apartments').select('id, updated_at, complex:complexes!inner(slug, published, is_sample)').eq('status', 'sotuvda').eq('complex.published', true).eq('complex.is_sample', false).limit(5000),
  ]);
  const seoApts = await getSeoApartments();
  const seo = COLLECTIONS.filter((c) => seoApts.some(c.filter)).map((c) => ({ path: collectionPath(c.slug), changeFrequency: 'daily' as const, priority: c.slug ? 0.8 : 0.9 }));
  const entries: Entry[] = [
    { path: '/', changeFrequency: 'daily', priority: 1 },
    { path: '/ijara', changeFrequency: 'daily', priority: 0.8 },
    { path: '/kunlik', changeFrequency: 'daily', priority: 0.8 },
    { path: '/sotuv', changeFrequency: 'daily', priority: 0.8 },
    { path: '/ustalar', changeFrequency: 'daily', priority: 0.8 },
    { path: '/quruvchilar', changeFrequency: 'weekly', priority: 0.7 },
    { path: '/quruvchilarga', changeFrequency: 'monthly', priority: 0.5 },
    ...seo,
    ...(cx || []).map((c) => ({ path: `/jk/${c.slug}`, lastModified: c.created_at, changeFrequency: 'weekly' as const, priority: 0.9 })),
    ...(devs || []).map((d) => ({ path: `/quruvchi/${d.slug}`, lastModified: d.created_at, changeFrequency: 'monthly' as const, priority: 0.6 })),
    ...(ls || []).map((l) => ({ path: `/elon/${l.id}`, lastModified: l.updated_at, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...(ms || []).map((m) => ({ path: `/usta/${m.id}`, lastModified: m.updated_at, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...((apts || []) as unknown as { id: string; updated_at: string; complex: { slug: string } }[]).map((a) => ({ path: `/jk/${a.complex.slug}/xonadon/${a.id}`, lastModified: a.updated_at, changeFrequency: 'weekly' as const, priority: 0.5 })),
  ];
  const url = (lang: 'uz' | 'ru', p: string) => (lang === 'uz' ? `${SITE}${p === '/' ? '' : p}` : `${SITE}/ru${p === '/' ? '' : p}`);
  return entries.flatMap((e) =>
    (['uz', 'ru'] as const).map((lang) => ({
      url: url(lang, e.path),
      lastModified: e.lastModified,
      changeFrequency: e.changeFrequency,
      priority: lang === 'uz' ? e.priority : Math.max(0.1, e.priority - 0.1),
      alternates: { languages: { uz: url('uz', e.path), ru: url('ru', e.path) } },
    })),
  );
}
