import Link from 'next/link';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CopyLink from '@/components/CopyLink';
import { requireUser } from '@/lib/supabase-server';
import { getLang } from '@/lib/i18n-server';
import { locale, SITE, T, tMsg } from '@/lib/i18n';
import { createInvite, deleteInvite, setMember } from './actions';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return { title: T(await getLang())('Jamoa') };
}

type Member = { user_id: string; name: string | null; phone: string | null; via_telegram: boolean; role: 'owner' | 'member'; joined_at: string; is_me: boolean };
type Invite = { token: string; developer_id: string; role: string; created_at: string; expires_at: string; used_at: string | null };

const inviteUrl = (token: string) => `${SITE}/kabinet/quruvchi/taklif/${token}`;

export default async function Team({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const lang = await getLang();
  const t = T(lang);
  const { sb, user } = await requireUser('/kabinet/quruvchi/jamoa');

  const { data: mem } = await sb.from('developer_members').select('role, developers(id, name)').eq('user_id', user.id);
  const devs = (mem || []).map((m) => ({ ...(m.developers as unknown as { id: string; name: string }), myRole: m.role as string })).filter((d) => d.id);
  if (!devs.length) redirect('/kabinet/quruvchi');

  const teams = await Promise.all(devs.map(async (d) => {
    const [{ data: members }, { data: invites }] = await Promise.all([
      sb.rpc('developer_team', { did: d.id }),
      d.myRole === 'owner'
        ? sb.from('developer_invites').select('token, developer_id, role, created_at, expires_at, used_at').eq('developer_id', d.id).is('used_at', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false })
        : Promise.resolve({ data: [] as Invite[] }),
    ]);
    return { ...d, members: (members || []) as Member[], invites: (invites || []) as Invite[] };
  }));

  const dt = (iso: string) => new Date(iso).toLocaleDateString(locale(lang), { timeZone: 'Asia/Samarkand', day: 'numeric', month: 'long' });

  return (
    <>
      <Header lang={lang} active="kabinet" />
      <main className="wrap" style={{ paddingTop: 28, paddingBottom: 48, display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 900 }}>
        <Link href="/kabinet/quruvchi" style={{ textDecoration: 'none', fontSize: 14 }}>{t('← Quruvchi kabineti')}</Link>
        <h1 className="display" style={{ margin: 0, fontSize: 30 }}>{t('Jamoa')}</h1>
        <p className="muted" style={{ margin: 0 }}>{t("Sotuv bo'limi xodimlarini o'zingiz qo'shing: havola yuborasiz, xodim Uykor'ga kirib havolani ochadi va kompaniyangiz kabinetiga ulanadi. Har bir xodim yangi arizalarni Telegram'da oladi.")}</p>
        {sp.saqlandi && <div className="success">{t('Saqlandi.')}</div>}
        {sp.xato && <div className="error" role="alert">{tMsg(t, sp.xato)}</div>}

        {teams.map((d) => {
          const owner = d.myRole === 'owner';
          const fresh = sp.yangi && d.invites.find((i) => i.token === sp.yangi);
          return (
            <section key={d.id} className="card section" style={{ gap: 16 }}>
              <h2 className="h2">{d.name}</h2>

              {fresh && (
                <div className="success" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                  <span>{t("Havola tayyor. Uni xodimga Telegram'da yuboring: 7 kun amal qiladi va faqat bir kishi ulana oladi.")}</span>
                  <CopyLink url={inviteUrl(fresh.token)} copyLabel={t('Nusxalash')} copiedLabel={t('Nusxalandi ✓')} shareLabel={t("Telegram'da yuborish")} shareText={t("{c} kompaniyasining Uykor kabinetiga taklif", { c: d.name })} />
                </div>
              )}

              <div className="table-wrap">
                <table className="t" style={{ minWidth: 600 }}>
                  <thead><tr><th>{t('Xodim')}</th><th>{t('Roli')}</th><th>{t('Qo\'shilgan')}</th><th /></tr></thead>
                  <tbody>
                    {d.members.map((m) => (
                      <tr key={m.user_id}>
                        <td>
                          <strong>{m.name || t('Foydalanuvchi')}</strong>{m.is_me && <span className="muted"> ({t('siz')})</span>}
                          <div className="muted" style={{ fontSize: 12 }}>{[m.phone, m.via_telegram ? t('Telegram orqali kiradi') : t("Telegram ulanmagan — arizalar xabari kelmaydi")].filter(Boolean).join(' · ')}</div>
                        </td>
                        <td>
                          {owner && !m.is_me ? (
                            <form action={setMember} style={{ display: 'flex', gap: 6 }}>
                              <input type="hidden" name="developer_id" value={d.id} />
                              <input type="hidden" name="user_id" value={m.user_id} />
                              <select name="role" defaultValue={m.role} className="input" style={{ height: 36, width: 'auto' }} aria-label={t('Roli')}>
                                <option value="member">{t('Xodim')}</option>
                                <option value="owner">{t('Egasi')}</option>
                              </select>
                              <button className="btn small ghost" type="submit">{t('Saqlash')}</button>
                            </form>
                          ) : (
                            <span className={`chip ${m.role === 'owner' ? 'blue' : 'gray'}`}>{m.role === 'owner' ? t('Egasi') : t('Xodim')}</span>
                          )}
                        </td>
                        <td className="muted">{dt(m.joined_at)}</td>
                        <td style={{ textAlign: 'right' }}>
                          {(owner || m.is_me) && (
                            <form action={setMember}>
                              <input type="hidden" name="developer_id" value={d.id} />
                              <input type="hidden" name="user_id" value={m.user_id} />
                              <button className="btn small ghost" type="submit" style={{ color: 'var(--danger)' }}>{m.is_me ? t('Chiqish') : t('Chiqarish')}</button>
                            </form>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <span className="muted" style={{ fontSize: 13 }}>{t("Egasi — xodim qo'shadi va chiqaradi. Xodim — majmualar, narxlar, xonadon holatlari va arizalar bilan ishlaydi.")}</span>

              {owner ? (
                <>
                  <form action={createInvite} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input type="hidden" name="developer_id" value={d.id} />
                    <select name="role" defaultValue="member" className="input" style={{ width: 'auto' }} aria-label={t('Roli')}>
                      <option value="member">{t('Xodim sifatida')}</option>
                      <option value="owner">{t('Egasi sifatida')}</option>
                    </select>
                    <button className="btn" type="submit">{t('+ Taklif havolasi yaratish')}</button>
                  </form>
                  {d.invites.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <h3 style={{ margin: 0, fontSize: 15 }}>{t('Faol havolalar')}</h3>
                      {d.invites.map((i) => (
                        <div key={i.token} style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 10, borderBottom: '1px solid var(--line)' }}>
                          <span className="muted" style={{ fontSize: 13 }}>{i.role === 'owner' ? t('Egasi') : t('Xodim')} · {t('{d} gacha amal qiladi', { d: dt(i.expires_at) })}</span>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                            <div style={{ flex: '1 1 420px' }}>
                              <CopyLink url={inviteUrl(i.token)} copyLabel={t('Nusxalash')} copiedLabel={t('Nusxalandi ✓')} shareLabel={t("Telegram'da yuborish")} shareText={t("{c} kompaniyasining Uykor kabinetiga taklif", { c: d.name })} />
                            </div>
                            <form action={deleteInvite}>
                              <input type="hidden" name="token" value={i.token} />
                              <button className="btn small ghost" type="submit" style={{ color: 'var(--danger)' }}>{t('Bekor qilish')}</button>
                            </form>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <span className="muted" style={{ fontSize: 13 }}>{t("Yangi xodim qo'shish uchun kompaniya egasiga murojaat qiling.")}</span>
              )}
            </section>
          );
        })}
      </main>
      <Footer lang={lang} />
    </>
  );
}
