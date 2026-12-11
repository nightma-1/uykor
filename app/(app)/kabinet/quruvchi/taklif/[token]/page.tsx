import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { requireUser } from '@/lib/supabase-server';
import { getLang } from '@/lib/i18n-server';
import { T } from '@/lib/i18n';
import { acceptInvite } from '../../jamoa/actions';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return { title: T(await getLang())('Jamoaga taklif') };
}

export default async function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string>> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f]{64}$/.test(token)) notFound();
  const lang = await getLang();
  const t = T(lang);
  const { sb, user } = await requireUser(`/kabinet/quruvchi/taklif/${token}`);
  const { data } = await sb.rpc('invite_info', { tok: token });
  const info = (data as { developer_name: string; valid: boolean; already_member: boolean }[] | null)?.[0];
  if (info?.already_member) redirect('/kabinet/quruvchi');
  const tg = user.email?.endsWith('@telegram.uykor.uz');

  return (
    <>
      <Header lang={lang} active="kabinet" />
      <main className="wrap" style={{ paddingTop: 40, paddingBottom: 48, maxWidth: 560 }}>
        <div className="card section" style={{ gap: 16 }}>
          {!info || !info.valid ? (
            <>
              <h1 className="h2" style={{ margin: 0 }}>{t('Havola eskirgan')}</h1>
              <span className="muted">{t("Bu taklif havolasi ishlatilgan, bekor qilingan yoki muddati o'tgan. Kompaniya egasidan yangi havola so'rang.")}</span>
              <div><Link href="/kabinet" className="btn ghost">{t('← Kabinet')}</Link></div>
            </>
          ) : (
            <>
              <span className="eyebrow">{t('Jamoaga taklif')}</span>
              <h1 className="display" style={{ margin: 0, fontSize: 26 }}>{info.developer_name}</h1>
              <span>{t("Sizni shu kompaniyaning Uykor kabinetiga taklif qilishdi. Qo'shilgach, majmualar, narxlar, xonadon holatlari va xaridorlar arizalari bilan ishlaysiz.")}</span>
              {sp.xato && <div className="error" role="alert">{t("Qo'shilib bo'lmadi. Havola eskirgan bo'lishi mumkin.")}</div>}
              {!tg && <div className="notice"><span>{t("Siz Telegram orqali kirmagansiz, shuning uchun yangi arizalar haqida Telegram xabari kelmaydi. Xohlasangiz, avval chiqib, \"Telegram orqali kirish\" bilan kiring va havolani qayta oching.")}</span></div>}
              <form action={acceptInvite}>
                <input type="hidden" name="token" value={token} />
                <button type="submit" className="btn">{t("Jamoaga qo'shilish")}</button>
              </form>
            </>
          )}
        </div>
      </main>
      <Footer lang={lang} />
    </>
  );
}
