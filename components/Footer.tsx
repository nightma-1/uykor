import Link from 'next/link';
import { Wordmark } from './Logo';
import { lp, T, type Lang } from '@/lib/i18n';

export default function Footer({ lang }: { lang: Lang }) {
  const t = T(lang);
  const l = (p: string) => lp(lang, p);
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Wordmark size={18} />
          <span>{t("Samarqanddagi yangi uylar. Vositachisiz, to'g'ridan-to'g'ri quruvchidan.")}</span>
        </div>
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'center' }}>
          <Link href={l('/')}>{t('Novostroykalar')}</Link>
          <Link href={l('/ijara')}>{t('Ijara')}</Link>
          <Link href={l('/sotuv')}>{t('Sotuv')}</Link>
          <Link href={l('/ustalar')}>{t('Ustalar')}</Link>
          <Link href={l('/quruvchilar')}>{t('Quruvchilar reytingi')}</Link>
          <Link href={l('/quruvchilarga')}>{t('Quruvchilar uchun')}</Link>
        </div>
        <nav aria-label={t('Ommabop qidiruvlar')} style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13, width: '100%' }}>
          <Link href={l('/samarqand')}>{t('Samarqanddagi novostroykalar')}</Link>
          <Link href={l('/samarqand/1-xonali')}>{t('1 xonali kvartira')}</Link>
          <Link href={l('/samarqand/2-xonali')}>{t('2 xonali kvartira')}</Link>
          <Link href={l('/samarqand/3-xonali')}>{t('3 xonali kvartira')}</Link>
          <Link href={l('/samarqand/bolib-tolash')}>{t("Bo'lib to'lashga kvartira")}</Link>
          <Link href={l('/samarqand/800-mln-gacha')}>{t("800 mln so'mgacha")}</Link>
        </nav>
      </div>
    </footer>
  );
}
