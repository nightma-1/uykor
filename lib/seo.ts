import { cache } from 'react';
import { publicClient } from './supabase';
import { aptPrice } from './shaxmatka';
import { mln, quarter } from './format';
import { SITE, lp, type Lang } from './i18n';

/**
 * Qidiruv so'rovlari uchun sahifalar (/samarqand/...): har biri jonli ma'lumotdan quriladi.
 * Mos xonadon bo'lmasa sahifa ham, sitemap yozuvi ham chiqmaydi (bo'sh sahifa qidiruvga yomon).
 */

export type SeoApt = {
  id: string; number: string; floor: number; rooms: number; area: number; price: number;
  block: string | null; complex: SeoComplex;
};
export type SeoComplex = {
  id: string; slug: string; name: string; district: string; address: string; price_m2: number;
  installment_months: number; first_payment_pct: number; kadastr_status: string; status: string;
  promised_date: string | null; cover_url: string | null; developer: string; lat: number; lng: number;
};

type Txt = { uz: string; ru: string };
export type Collection = {
  slug: string; // '' = asosiy sahifa (/samarqand)
  filter: (a: SeoApt) => boolean;
  h1: Txt; title: Txt; lead: Txt; // {n} — xonadonlar soni, {min} — eng arzon narx (mln), {cx} — majmualar soni
  what: Txt; // FAQ uchun: "2 xonali kvartira"
};

const P = (n: number) => n * 1_000_000;

export const COLLECTIONS: Collection[] = [
  {
    slug: '', filter: () => true,
    h1: { uz: "Samarqanddagi novostroykalar", ru: 'Новостройки Самарканда' },
    title: { uz: "Samarqanddagi novostroykalar: narxlar, bo'lib to'lash, maklersiz", ru: 'Новостройки Самарканда: цены, рассрочка, без маклеров' },
    lead: {
      uz: "Samarqanddagi yangi uylarda hozir {n} ta xonadon sotuvda, {cx} ta majmuada, narxi {min} mln so'mdan. Barcha xonadonlar to'g'ridan-to'g'ri quruvchidan: makler va komissiyasiz.",
      ru: 'В новостройках Самарканда сейчас в продаже {n} квартир в {cx} ЖК, цены от {min} млн сум. Все квартиры напрямую от застройщика: без маклеров и комиссии.',
    },
    what: { uz: 'novostroykadan kvartira', ru: 'квартира в новостройке' },
  },
  ...[1, 2, 3].map((r): Collection => ({
    slug: `${r}-xonali`, filter: (a) => a.rooms === r,
    h1: { uz: `Samarqandda ${r} xonali kvartira (novostroyka)`, ru: `${r}-комнатные квартиры в новостройках Самарканда` },
    title: { uz: `${r} xonali kvartira Samarqand: novostroyka, bo'lib to'lash`, ru: `${r}-комнатная квартира в Самарканде: новостройки, рассрочка` },
    lead: {
      uz: `Samarqand novostroykalarida ${r} xonali {n} ta kvartira sotuvda, narxi {min} mln so'mdan. Planirovka, qavat va narxni solishtiring, quruvchining o'zi bilan bog'laning.`,
      ru: `В новостройках Самарканда в продаже {n} ${r}-комнатных квартир, цены от {min} млн сум. Сравните планировки, этажи и цены и свяжитесь напрямую с застройщиком.`,
    },
    what: { uz: `${r} xonali kvartira`, ru: `${r}-комнатная квартира` },
  })),
  {
    slug: '4-xonali', filter: (a) => a.rooms >= 4,
    h1: { uz: "Samarqandda 4 va undan ko'p xonali kvartiralar", ru: '4-комнатные и большие квартиры в новостройках Самарканда' },
    title: { uz: "4 xonali kvartira Samarqand: novostroyka", ru: '4-комнатная квартира в Самарканде: новостройки' },
    lead: {
      uz: "Katta oilalar uchun: Samarqand novostroykalarida 4 va undan ko'p xonali {n} ta kvartira, narxi {min} mln so'mdan.",
      ru: 'Для больших семей: {n} квартир от 4 комнат в новостройках Самарканда, цены от {min} млн сум.',
    },
    what: { uz: '4 xonali kvartira', ru: '4-комнатная квартира' },
  },
  {
    slug: 'bolib-tolash', filter: (a) => a.complex.installment_months > 0,
    h1: { uz: "Samarqandda bo'lib to'lashga kvartira", ru: 'Квартиры в рассрочку в Самарканде' },
    title: { uz: "Bo'lib to'lashga kvartira Samarqand: novostroykalar, foizsiz", ru: 'Квартира в рассрочку в Самарканде: новостройки от застройщика' },
    lead: {
      uz: "Quruvchidan to'g'ridan-to'g'ri bo'lib to'lash: {n} ta xonadon, {cx} ta majmua, narxi {min} mln so'mdan. Har bir majmuaning muddati va boshlang'ich to'lovi quyida.",
      ru: 'Рассрочка напрямую от застройщика: {n} квартир в {cx} ЖК, цены от {min} млн сум. Сроки и первоначальный взнос по каждому ЖК указаны ниже.',
    },
    what: { uz: "bo'lib to'lashga kvartira", ru: 'квартира в рассрочку' },
  },
  ...[600, 800, 1000].map((m): Collection => {
    const label = m >= 1000 ? { uz: '1 mlrd', ru: '1 млрд' } : { uz: `${m} mln`, ru: `${m} млн` };
    return {
      slug: m >= 1000 ? '1-mlrd-gacha' : `${m}-mln-gacha`, filter: (a) => a.price <= P(m),
      h1: { uz: `Samarqandda ${label.uz} so'mgacha kvartira`, ru: `Квартиры в Самарканде до ${label.ru} сум` },
      title: { uz: `${label.uz} so'mgacha kvartira Samarqand: novostroykalar`, ru: `Квартира до ${label.ru} сум в Самарканде: новостройки` },
      lead: {
        uz: `Byudjetingiz ${label.uz} so'mgacha bo'lsa: Samarqand novostroykalarida {n} ta mos xonadon, eng arzoni {min} mln so'm.`,
        ru: `Если ваш бюджет до ${label.ru} сум: в новостройках Самарканда {n} подходящих квартир, самая доступная за {min} млн сум.`,
      },
      what: { uz: `${label.uz} so'mgacha kvartira`, ru: `квартира до ${label.ru} сум` },
    };
  }),
  {
    slug: 'kadastrli', filter: (a) => a.complex.kadastr_status === 'bor',
    h1: { uz: "Samarqandda kadastri bor novostroykalar", ru: 'Новостройки Самарканда с кадастром' },
    title: { uz: "Kadastrli novostroyka Samarqand: tayyor hujjatli kvartiralar", ru: 'Новостройки с кадастром в Самарканде' },
    lead: {
      uz: "Kadastri rasmiylashtirilgan majmualar: {n} ta xonadon, narxi {min} mln so'mdan.",
      ru: 'ЖК с оформленным кадастром: {n} квартир, цены от {min} млн сум.',
    },
    what: { uz: 'kadastrli kvartira', ru: 'квартира с кадастром' },
  },
];

export const getCollection = (slug: string) => COLLECTIONS.find((c) => c.slug === slug) ?? null;
export const collectionPath = (slug: string) => (slug ? `/samarqand/${slug}` : '/samarqand');

/** Sotuvdagi barcha xonadonlar (namunasiz, chop etilgan majmualar). Bir so'rovda bir marta. */
export const getSeoApartments = cache(async (): Promise<SeoApt[]> => {
  const sb = publicClient();
  const [{ data: cx }, { data: devs }] = await Promise.all([
    sb.from('complexes').select('id, slug, name, district, address, price_m2, installment_months, first_payment_pct, kadastr_status, status, promised_date, cover_url, developer_id, lat, lng').eq('published', true).eq('is_sample', false),
    sb.from('developers').select('id, name'),
  ]);
  const devName = new Map((devs || []).map((d) => [d.id as string, d.name as string]));
  const cmap = new Map<string, SeoComplex>();
  for (const c of cx || []) cmap.set(c.id as string, { ...(c as unknown as SeoComplex), developer: devName.get(c.developer_id as string) ?? '' });
  if (!cmap.size) return [];
  const { data: apts } = await sb
    .from('apartments')
    .select('id, number, floor, rooms, area, price, complex_id, block:complex_blocks(name)')
    .in('complex_id', [...cmap.keys()])
    .eq('status', 'sotuvda')
    .limit(5000);
  return (apts || []).map((a) => {
    const complex = cmap.get(a.complex_id as string)!;
    return {
      id: a.id as string, number: String(a.number), floor: Number(a.floor), rooms: Number(a.rooms), area: Number(a.area),
      price: aptPrice({ price: a.price == null ? null : Number(a.price), area: Number(a.area) }, Number(complex.price_m2)),
      block: (a.block as unknown as { name: string } | null)?.name ?? null, complex,
    };
  });
});

export function summarize(list: SeoApt[]) {
  const prices = list.map((a) => a.price);
  const cxs = [...new Map(list.map((a) => [a.complex.id, a.complex])).values()];
  const m2 = list.length ? list.reduce((s, a) => s + a.price / a.area, 0) / list.length : 0;
  return { n: list.length, min: Math.min(...prices), max: Math.max(...prices), m2, complexes: cxs };
}

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

/** Savol-javoblar: faqat jonli ma'lumotdan, o'ylab topilgan raqamsiz. */
export function faq(col: Collection, list: SeoApt[], lang: Lang) {
  const s = summarize(list);
  const ru = lang === 'ru';
  const what = col.what[lang];
  const inst = s.complexes.filter((c) => c.installment_months > 0);
  const due = s.complexes.filter((c) => c.promised_date);
  const out: { q: string; a: string }[] = [
    {
      q: ru ? `Сколько стоит ${what} в Самарканде?` : `Samarqandda ${what} narxi qancha?`,
      a: ru
        ? `Сейчас на Uykor в продаже ${s.n} вариантов: от ${mln(s.min, 0)} до ${mln(s.max, 0)} млн сум, в среднем ${mln(s.m2, 1)} млн сум за м². Цены обновляет сам застройщик.`
        : `Hozir Uykor'da ${s.n} ta variant sotuvda: ${mln(s.min, 0)} mln so'mdan ${mln(s.max, 0)} mln so'mgacha, 1 m² o'rtacha ${mln(s.m2, 1)} mln so'm. Narxlarni quruvchining o'zi yangilaydi.`,
    },
  ];
  if (inst.length) out.push({
    q: ru ? 'Можно ли купить в рассрочку?' : "Bo'lib to'lashga olsa bo'ladimi?",
    a: inst.map((c) => ru
      ? `${c.name}: рассрочка до ${c.installment_months} мес., первоначальный взнос от ${c.first_payment_pct}%.`
      : `${c.name}: ${c.installment_months} oygacha bo'lib to'lash, boshlang'ich to'lov ${c.first_payment_pct}% dan.`).join(' '),
  });
  if (due.length) out.push({
    q: ru ? 'Когда сдача домов?' : 'Uylar qachon topshiriladi?',
    a: due.map((c) => `${c.name}: ${quarter(c.promised_date, lang)}.`).join(' '),
  });
  out.push({
    q: ru ? 'Нужно ли платить маклеру?' : "Maklerga pul to'lash kerakmi?",
    a: ru
      ? 'Нет. На Uykor вы связываетесь напрямую с отделом продаж застройщика, без посредников и комиссии.'
      : "Yo'q. Uykor'da siz quruvchining sotuv bo'limi bilan to'g'ridan-to'g'ri bog'lanasiz, vositachi va komissiyasiz.",
  });
  return out;
}

export const abs = (lang: Lang, path: string) => `${SITE}${lp(lang, path)}`;

export function breadcrumbLd(lang: Lang, items: { name: string; path?: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, ...(it.path ? { item: abs(lang, it.path) } : {}) })),
  };
}
