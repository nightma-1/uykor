import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getShaxmatka, type Apt, type AptStatus } from '@/lib/api';
import { mln, som } from '@/lib/format';
import { useLang } from '@/lib/i18n';
import { C, R } from '@/lib/theme';
import { useLoad } from '@/lib/useLoad';
import LeadForm from './LeadForm';
import { Btn, Card, Chip, F, H2, Txt } from './ui';

// Saytdagi shaxmatka bilan bir xil ranglar.
const BG: Record<AptStatus, string> = { sotuvda: '#2F9E6B', bron: '#D89A22', sotilgan: '#A8B1B0', yopiq: '#C9CED6' };
const INK: Record<AptStatus, string> = { sotuvda: '#FFFFFF', bron: '#FFFFFF', sotilgan: '#14213D', yopiq: '#3D4657' };
const LABEL: Record<AptStatus, string> = { sotuvda: 'Sotuvda', bron: 'Bron', sotilgan: 'Sotilgan', yopiq: 'Sotuvda emas' };
const ROOMS = [0, 1, 2, 3, 4];

/** Xonadon tanlash: blok → qavatlar (yuqoridan pastga) → xonadon kartasi va ariza. */
export default function AptGrid({ complexId, priceM2 }: { complexId: string; priceM2: number }) {
  const { t } = useLang();
  const { data } = useLoad(() => getShaxmatka(complexId), [complexId]);
  const [blockId, setBlockId] = useState<string | null>(null);
  const [rooms, setRooms] = useState(0);
  const [onlyFree, setOnlyFree] = useState(false);
  const [open, setOpen] = useState<Apt | null>(null);

  const blocks = data?.blocks ?? [];
  const block = blocks.find((b) => b.id === blockId) ?? blocks[0] ?? null;
  const price = (a: Apt) => a.price ?? Math.round(a.area * priceM2);

  const floors = useMemo(() => {
    const list = (data?.apartments ?? []).filter((a) => !block || a.block_id === block.id);
    const by = new Map<number, Apt[]>();
    for (const a of list) by.set(a.floor, [...(by.get(a.floor) ?? []), a]);
    return [...by.entries()].sort((x, y) => y[0] - x[0]).map(([floor, apts]) => ({ floor, apts: apts.sort((x, y) => x.ord - y.ord) }));
  }, [data, block]);

  if (!data || data.apartments.length === 0) return null;
  const free = data.apartments.filter((a) => a.status === 'sotuvda');
  const match = (a: Apt) => (!rooms || (rooms === 4 ? a.rooms >= 4 : a.rooms === rooms)) && (!onlyFree || a.status === 'sotuvda');

  return (
    <Card>
      <H2>{t('Xonadon tanlash')}</H2>
      <Txt size={13} muted>{t("{n} ta xonadon sotuvda · {p} mln so'mdan", { n: free.length, p: free.length ? mln(Math.min(...free.map(price))) : '—' })}</Txt>

      {blocks.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {blocks.map((b) => (
            <Btn key={b.id} small kind={b.id === block?.id ? 'primary' : 'ghost'} title={t('Blok {n}', { n: b.name })} onPress={() => setBlockId(b.id)} />
          ))}
        </ScrollView>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {ROOMS.map((r) => (
          <Btn key={r} small kind={r === rooms ? 'primary' : 'ghost'} title={r === 0 ? t('Hammasi') : r === 4 ? '4+' : String(r)} onPress={() => setRooms(r)} />
        ))}
        <Btn small kind={onlyFree ? 'primary' : 'ghost'} title={t('Faqat sotuvdagilar')} onPress={() => setOnlyFree((v) => !v)} />
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ paddingBottom: 4 }}>
        <View style={{ gap: 4 }}>
          {floors.map(({ floor, apts }) => (
            <View key={floor} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Txt size={12} muted style={{ width: 22, textAlign: 'right' }}>{floor}</Txt>
              {apts.map((a) => {
                const on = match(a);
                return (
                  <Pressable
                    key={a.id}
                    onPress={() => setOpen(a)}
                    accessibilityRole="button"
                    accessibilityLabel={`№ ${a.number}, ${t('{n} xonali', { n: a.rooms })}, ${a.area} m², ${t(LABEL[a.status])}`}
                    style={{ width: 52, height: 48, borderRadius: 8, backgroundColor: BG[a.status], opacity: on ? 1 : 0.25, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Txt size={11} color={INK[a.status]} style={{ fontFamily: F.semi }}>{a.rooms}x · {a.area}</Txt>
                    {a.status === 'sotuvda' && <Txt size={11} color={INK[a.status]}>{mln(price(a))}</Txt>}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {(Object.keys(LABEL) as AptStatus[]).map((s) => (
          <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: BG[s] }} />
            <Txt size={12} muted>{t(LABEL[s])}</Txt>
          </View>
        ))}
      </View>

      <Modal visible={!!open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(null)}>
        {open && (
          <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt size={20} weight="bold">№ {open.number}</Txt>
                <Btn small kind="ghost" title={t('Yopish')} onPress={() => setOpen(null)} />
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Chip kind={open.status === 'sotuvda' ? 'ok' : open.status === 'bron' ? 'warn' : 'gray'} label={t(LABEL[open.status])} />
              </View>
              <Card style={{ gap: 6, borderRadius: R.lg }}>
                <Txt>{t('{n} xonali', { n: open.rooms })} · {open.area} m² · {t('{n}-qavat', { n: open.floor })}{block ? ` · ${t('Blok {n}', { n: block.name })}` : ''}</Txt>
                <Txt size={24} weight="bold">{som(price(open))} {t("so'm")}</Txt>
              </Card>
              {open.status === 'sotuvda' || open.status === 'bron' ? (
                <Card><LeadForm complexId={complexId} apartmentId={open.id} /></Card>
              ) : (
                <Txt muted>{t("Bu xonadon sotilgan. Shu qavatdagi yoki boshqa qavatdagi sotuvdagi xonadonlarni ko'ring.")}</Txt>
              )}
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </Card>
  );
}
