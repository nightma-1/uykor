import Link from 'next/link';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { requireUser } from '@/lib/supabase-server';
import { getLang } from '@/lib/i18n-server';
import { locale, T, type Lang } from '@/lib/i18n';
import { mln } from '@/lib/format';
import { statusText } from '@/components/shaxmatka/FloorPlanSvg';
import '@/app/shaxmatka.css';
import '@/app/stats.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return { title: T(await getLang())('Statistika') };
}

const DAYS = 30;
const TZ = 'Asia/Samarkand';
/** YYYY-MM-DD Samarqand vaqtida. */
const ymd = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

type Pt = { day: string; v: number };

function Bars({ lang, data, label, unit }: { lang: Lang; data: Pt[]; label: string; unit: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.v));
  const step = max <= 4 ? 1 : Math.ceil(max / 4 / Math.pow(10, Math.floor(Math.log10(max / 4)))) * Math.pow(10, Math.floor(Math.log10(max / 4)));
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
  const fmt = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(locale(lang), { day: 'numeric', month: 'short' });
  return (
    <figure className="st-chart" aria-label={label}>
      <div className="st-plot">
        <div className="st-grid" aria-hidden="true">
          {ticks.slice().reverse().map((v) => <div key={v}><span>{v}</span></div>)}
        </div>
        <div className="st-bars">
          {data.map((d) => (
            <div key={d.day} className="st-col" tabIndex={0} data-tip={`${fmt(d.day)}: ${unit(d.v)}`} aria-label={`${fmt(d.day)}: ${unit(d.v)}`}>
              <i style={{ height: `${(d.v / top) * 100}%` }} className={d.v ? '' : 'zero'} />
            </div>
          ))}
        </div>
      </div>
      <div className="st-x" aria-hidden="true">
        <span>{fmt(data[0].day)}</span><span>{fmt(data[Math.floor(data.length / 2)].day)}</span><span>{fmt(data[data.length - 1].day)}</span>
      </div>
    </figure>
  );
}

export default async function DevStats({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const lang = await getLang();
  const t = T(lang);
  const { sb, user } = await requireUser('/kabinet/quruvchi/statistika');

  const { data: mem } = await sb.from('developer_members').select('developer_id').eq('user_id', user.id);
  const devIds = (mem || []).map((m) => m.developer_id as string);
  if (!devIds.length) redirect('/kabinet/quruvchi');
  const { data: complexes } = await sb.from('complexes').select('id, name, slug, price_m2').in('developer_id', devIds).order('created_at', { ascending: false });
  const all = complexes || [];
  const sel = all.find((c) => c.id === sp.majmua);
  const cids = sel ? [sel.id] : all.map((c) => c.id);

  const today = new Date();
  const days = Array.from({ length: DAYS }, (_, i) => ymd(new Date(today.getTime() - (DAYS - 1 - i) * 86_400_000)));
  const since = days[0];

  type AptRow = { views: number; apartment: { id: string; number: string; floor: number; rooms: number; area: number; status: string; price: number | null; complex_id: string; block: { name: string } | null } | null };
  const [{ data: views }, { data: leads }, { data: topRaw }, { data: allLeads }] = cids.length
    ? await Promise.all([
        sb.from('complex_views').select('day, page_views, apt_views').in('complex_id', cids).gte('day', since),
        sb.from('leads').select('created_at, apartment_id').in('complex_id', cids).gte('created_at', `${since}T00:00:00+05:00`),
        sb.from('apartment_views').select('views, apartment:apartments(id, number, floor, rooms, area, status, price, complex_id, block:complex_blocks(name))').in('complex_id', cids).order('views', { ascending: false }).limit(10),
        sb.from('leads').select('apartment_id').in('complex_id', cids).not('apartment_id', 'is', null),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const pv = new Map<string, number>();
  const av = new Map<string, number>();
  for (const r of views || []) {
    pv.set(r.day as string, (pv.get(r.day as string) ?? 0) + Number(r.page_views));
    av.set(r.day as string, (av.get(r.day as string) ?? 0) + Number(r.apt_views));
  }
  const ld = new Map<string, number>();
  for (const l of leads || []) { const d = ymd(new Date(l.created_at as string)); ld.set(d, (ld.get(d) ?? 0) + 1); }

  const viewSeries = days.map((day) => ({ day, v: (pv.get(day) ?? 0) + (av.get(day) ?? 0) }));
  const leadSeries = days.map((day) => ({ day, v: ld.get(day) ?? 0 }));
  const sum = (s: Pt[], n = DAYS) => s.slice(-n).reduce((a, b) => a + b.v, 0);
  const pages30 = days.reduce((a, d) => a + (pv.get(d) ?? 0), 0);
  const apts30 = days.reduce((a, d) => a + (av.get(d) ?? 0), 0);
  const leads30 = sum(leadSeries);
  const conv = pages30 > 0 ? (leads30 / pages30) * 100 : null;
  const prev7 = viewSeries.slice(-14, -7).reduce((a, b) => a + b.v, 0);
  const last7 = sum(viewSeries, 7);
  const delta = prev7 > 0 ? Math.round(((last7 - prev7) / prev7) * 100) : null;

  const leadByApt = new Map<string, number>();
  for (const l of allLeads || []) leadByApt.set(l.apartment_id as string, (leadByApt.get(l.apartment_id as string) ?? 0) + 1);
  const priceOf = new Map(all.map((c) => [c.id, Number(c.price_m2)]));
  const top = ((topRaw || []) as unknown as AptRow[]).filter((r) => r.apartment);
  const nameOf = new Map(all.map((c) => [c.id, c.name]));
  const empty = pages30 + apts30 + leads30 === 0;

  return (
    <>
      <Header lang={lang} active="kabinet" />
      <main className="wrap" style={{ paddingTop: 28, paddingBottom: 48, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Link href="/kabinet/quruvchi" style={{ textDecoration: 'none', fontSize: 14 }}>{t('← Quruvchi kabineti')}</Link>
        <h1 className="display" style={{ margin: 0, fontSize: 30 }}>{t('Statistika')}</h1>
        <p className="muted" style={{ margin: 0 }}>{t("Oxirgi 30 kun: xaridorlar majmuangizni va xonadonlarni necha marta ko'rgani, nechta ariza qoldirgani. Sizning va jamoangizning ko'rishlari hisoblanmaydi.")}</p>

        {all.length > 1 && (
          <nav className="st-filter" aria-label={t('Majmua')}>
            <Link href="/kabinet/quruvchi/statistika" className="shx-tag" aria-pressed={!sel}>{t('Hammasi')}</Link>
            {all.map((c) => <Link key={c.id} href={`/kabinet/quruvchi/statistika?majmua=${c.id}`} className="shx-tag" aria-pressed={sel?.id === c.id}>{c.name}</Link>)}
          </nav>
        )}

        {empty && <div className="notice">{t("Hozircha ma'lumot yo'q. Statistika shu kundan boshlab yig'ilmoqda: xaridorlar sahifani ochganda shu yerda ko'rinadi.")}</div>}

        <div className="st-tiles">
          <div className="card st-tile">
            <span className="eyebrow">{t("Ko'rishlar, 7 kun")}</span>
            <b className="num">{last7}</b>
            <span className="muted">{delta == null ? t("o'tgan hafta bilan solishtirib bo'lmaydi") : t("{d} o'tgan haftaga nisbatan", { d: `${delta > 0 ? '+' : ''}${delta}%` })}</span>
          </div>
          <div className="card st-tile">
            <span className="eyebrow">{t('Majmua sahifasi, 30 kun')}</span>
            <b className="num">{pages30}</b>
            <span className="muted">{t('{n} marta xonadon kartasi ochilgan', { n: apts30 })}</span>
          </div>
          <div className="card st-tile">
            <span className="eyebrow">{t('Arizalar, 30 kun')}</span>
            <b className="num">{leads30}</b>
            <span className="muted">{conv == null ? '—' : t("100 ko'rishdan {n} ta ariza", { n: conv.toFixed(1) })}</span>
          </div>
        </div>

        <section className="card section">
          <h2 className="h2">{t("Kunlik ko'rishlar")}</h2>
          <Bars lang={lang} data={viewSeries} label={t("Kunlik ko'rishlar")} unit={(n) => t("{n} ko'rish", { n })} />
        </section>

        <section className="card section">
          <h2 className="h2">{t('Kunlik arizalar')}</h2>
          <Bars lang={lang} data={leadSeries} label={t('Kunlik arizalar')} unit={(n) => t('{n} ta ariza', { n })} />
        </section>

        <section className="card section">
          <h2 className="h2">{t("Eng ko'p ko'rilgan xonadonlar")}</h2>
          <span className="muted" style={{ fontSize: 13 }}>{t("Ko'p ko'rilib, ariza kam bo'lsa — narx yoki planirovka rasmini tekshirib ko'ring. Tez sotilayotgan turdagi xonadonlar narxini oshirish mumkin.")}</span>
          <div className="table-wrap">
            <table className="t">
              <thead><tr>{!sel && all.length > 1 && <th>{t('Majmua')}</th>}<th>{t('Xonadon')}</th><th>{t('Narx')}</th><th>{t('Holati')}</th><th style={{ textAlign: 'right' }}>{t("Ko'rishlar")}</th><th style={{ textAlign: 'right' }}>{t('Arizalar')}</th></tr></thead>
              <tbody>
                {top.length === 0 && <tr><td colSpan={6} className="muted">{t("Hali hech bir xonadon kartasi ochilmagan.")}</td></tr>}
                {top.map(({ views: n, apartment: a }) => (
                  <tr key={a!.id}>
                    {!sel && all.length > 1 && <td>{nameOf.get(a!.complex_id)}</td>}
                    <td>{a!.block?.name ? `${a!.block.name} · ` : ''}{t('{n}-qavat', { n: a!.floor })} · № {a!.number}<div className="muted" style={{ fontSize: 12 }}>{a!.rooms}x · {Number(a!.area)} m²</div></td>
                    <td className="num">{mln(a!.price ?? Number(a!.area) * (priceOf.get(a!.complex_id) ?? 0), 1)} {t("mln so'm")}</td>
                    <td>{t(statusText(a!.status))}</td>
                    <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>{n}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{leadByApt.get(a!.id) ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <Footer lang={lang} />
    </>
  );
}
