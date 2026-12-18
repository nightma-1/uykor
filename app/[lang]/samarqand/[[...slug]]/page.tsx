import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import JsonLd from '@/components/JsonLd';
import { alternates, langFrom, lp, type Lang } from '@/lib/i18n';
import { mln, quarter } from '@/lib/format';
import { COLLECTIONS, breadcrumbLd, collectionPath, faq, fill, getCollection, getSeoApartments, summarize, abs } from '@/lib/seo';

export const revalidate = 3600;

type Params = { params: Promise<{ lang: string; slug?: string[] }> };

async function load(params: Params['params']) {
  const lang = await langFrom(params);
  const { slug } = await params;
  if (slug && slug.length > 1) return null;
  const col = getCollection(slug?.[0] ?? '');
  if (!col) return null;
  const all = await getSeoApartments();
  const list = all.filter(col.filter).sort((a, b) => a.price - b.price);
  if (!list.length) return null;
  return { lang, col, list, all };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const d = await load(params);
  if (!d) return { title: 'Uykor', robots: { index: false } };
  const s = summarize(d.list);
  return {
    title: { absolute: `${d.col.title[d.lang]} · Uykor` },
    description: fill(d.col.lead[d.lang], { n: s.n, min: mln(s.min, 0), cx: s.complexes.length }).slice(0, 300),
    alternates: alternates(d.lang, collectionPath(d.col.slug)),
  };
}

export default async function SeoCollection({ params }: Params) {
  const d = await load(params);
  if (!d) notFound();
  const { lang, col, list, all } = d;
  const ru = lang === 'ru';
  const L = (uz: string, r: string) => (ru ? r : uz);
  const s = summarize(list);
  const path = collectionPath(col.slug);
  const qa = faq(col, list, lang);
  const others = COLLECTIONS.filter((c) => c.slug !== col.slug && all.some(c.filter));
  const shown = list.slice(0, 40);
  const crumbs = [
    { name: L('Novostroykalar', 'Новостройки'), path: '/' },
    { name: L('Samarqand', 'Самарканд'), path: col.slug ? '/samarqand' : undefined },
    ...(col.slug ? [{ name: col.h1[lang] }] : []),
  ];

  return (
    <>
      <JsonLd data={[
        breadcrumbLd(lang, crumbs),
        {
          '@context': 'https://schema.org', '@type': 'FAQPage',
          mainEntity: qa.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })),
        },
        {
          '@context': 'https://schema.org', '@type': 'ItemList', name: col.h1[lang], numberOfItems: list.length,
          itemListElement: shown.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(lang, `/jk/${a.complex.slug}/xonadon/${a.id}`) })),
        },
      ]} />
      <Header lang={lang} active="novostroyka" />
      <main className="wrap" style={{ paddingTop: 20, paddingBottom: 48, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <nav aria-label={L("Yo'l", 'Навигация')} className="muted" style={{ fontSize: 13, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {crumbs.map((c, i) => (
            <span key={i} style={{ display: 'inline-flex', gap: 6 }}>
              {c.path ? <Link href={lp(lang, c.path)} style={{ textDecoration: 'none' }}>{c.name}</Link> : <span style={{ color: 'var(--ink)' }}>{c.name}</span>}
              {i < crumbs.length - 1 && <span aria-hidden="true">/</span>}
            </span>
          ))}
        </nav>

        <header style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 820 }}>
          <h1 className="display" style={{ margin: 0, fontSize: 32 }}>{col.h1[lang]}</h1>
          <p style={{ margin: 0, fontSize: 16 }}>{fill(col.lead[lang], { n: s.n, min: mln(s.min, 0), cx: s.complexes.length })}</p>
        </header>

        {others.length > 0 && (
          <nav aria-label={L('Boshqa tanlovlar', 'Другие подборки')} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {others.map((c) => (
              <Link key={c.slug} href={lp(lang, collectionPath(c.slug))} className="chip blue" style={{ textDecoration: 'none', fontSize: 13, padding: '6px 10px' }}>{c.h1[lang]}</Link>
            ))}
          </nav>
        )}

        <section className="card section">
          <h2 className="h2">{L('Majmualar', 'Жилые комплексы')}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
            {s.complexes.map((c) => {
              const mine = list.filter((a) => a.complex.id === c.id);
              return (
                <Link key={c.id} href={lp(lang, `/jk/${c.slug}`)} className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6, textDecoration: 'none', color: 'var(--ink)' }}>
                  {c.cover_url && <img src={c.cover_url} alt={c.name} loading="lazy" style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 10 }} />}
                  <strong style={{ fontSize: 17 }}>{c.name}</strong>
                  <span className="muted" style={{ fontSize: 13 }}>{c.developer}{c.district ? ` · ${c.district}` : ''}</span>
                  <span>{L('{n} ta xonadon, {p} mln so\'mdan', '{n} квартир, от {p} млн сум').replace('{n}', String(mine.length)).replace('{p}', mln(Math.min(...mine.map((a) => a.price)), 0))}</span>
                  <span className="muted" style={{ fontSize: 13 }}>
                    {[c.installment_months ? L(`${c.installment_months} oygacha bo'lib to'lash`, `рассрочка до ${c.installment_months} мес.`) : '', c.promised_date ? `${L('topshirish', 'сдача')}: ${quarter(c.promised_date, lang)}` : ''].filter(Boolean).join(' · ')}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="card section">
          <h2 className="h2">{L('Sotuvdagi xonadonlar', 'Квартиры в продаже')}</h2>
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>{L('Majmua', 'ЖК')}</th><th>{L('Xonadon', 'Квартира')}</th><th>{L('Xonalar', 'Комнат')}</th><th>{L('Maydon', 'Площадь')}</th><th style={{ textAlign: 'right' }}>{L('Narx', 'Цена')}</th></tr></thead>
              <tbody>
                {shown.map((a) => (
                  <tr key={a.id}>
                    <td>{a.complex.name}</td>
                    <td><Link href={lp(lang, `/jk/${a.complex.slug}/xonadon/${a.id}`)}>{a.block ? `${a.block}, ` : ''}{L(`${a.floor}-qavat`, `${a.floor} этаж`)}, № {a.number}</Link></td>
                    <td>{a.rooms}</td>
                    <td className="num">{a.area} m²</td>
                    <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>{mln(a.price, 0)} {L("mln so'm", 'млн сум')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {list.length > shown.length && (
            <span className="muted" style={{ fontSize: 13 }}>
              {L(`Eng arzon ${shown.length} tasi ko'rsatildi, jami ${list.length} ta. Hammasini majmua sahifasidagi shaxmatkada ko'ring.`, `Показаны ${shown.length} самых доступных из ${list.length}. Все квартиры — в шахматке на странице ЖК.`)}
            </span>
          )}
        </section>

        <section className="card section">
          <h2 className="h2">{L('Savol-javob', 'Вопросы и ответы')}</h2>
          {qa.map((x) => (
            <details key={x.q} style={{ borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
              <summary style={{ fontWeight: 600, cursor: 'pointer' }}>{x.q}</summary>
              <p style={{ margin: '8px 0 0' }}>{x.a}</p>
            </details>
          ))}
        </section>
      </main>
      <Footer lang={lang} />
    </>
  );
}
