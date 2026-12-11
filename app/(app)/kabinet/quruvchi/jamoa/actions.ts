'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/supabase-server';

const BASE = '/kabinet/quruvchi/jamoa';
const uuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);
function str(f: FormData, k: string) { return String(f.get(k) ?? '').trim(); }

const ERR: Record<string, string> = {
  'last owner': "Kompaniyada kamida bitta egasi qolishi kerak",
  'not allowed': "Buning uchun ruxsat yo'q",
};
const fail = (msg?: string) => redirect(`${BASE}?xato=${encodeURIComponent(ERR[msg ?? ''] ?? "Bajarib bo'lmadi")}`);

/** Yangi taklif havolasi (7 kun, bir marta ishlatiladi). */
export async function createInvite(f: FormData) {
  const { sb, user } = await requireUser(BASE);
  const did = str(f, 'developer_id');
  const role = str(f, 'role') === 'owner' ? 'owner' : 'member';
  if (!uuid(did)) fail();
  const { data, error } = await sb.from('developer_invites').insert({ developer_id: did, created_by: user.id, role }).select('token').single();
  if (error || !data) fail();
  revalidatePath(BASE);
  redirect(`${BASE}?yangi=${data!.token}`);
}

export async function deleteInvite(f: FormData) {
  const { sb } = await requireUser(BASE);
  await sb.from('developer_invites').delete().eq('token', str(f, 'token'));
  revalidatePath(BASE);
  redirect(BASE);
}

/** Rolni o'zgartirish yoki jamoadan chiqarish (role bo'sh bo'lsa). */
export async function setMember(f: FormData) {
  const { sb, user } = await requireUser(BASE);
  const did = str(f, 'developer_id');
  const uid = str(f, 'user_id');
  const role = str(f, 'role');
  if (!uuid(did) || !uuid(uid)) fail();
  const { error } = await sb.rpc('set_developer_member', { did, uid, new_role: role === 'owner' || role === 'member' ? role : null });
  if (error) fail(error.message);
  revalidatePath('/kabinet/quruvchi', 'layout');
  if (uid === user.id && !role) redirect('/kabinet');
  redirect(`${BASE}?saqlandi=1`);
}

export async function acceptInvite(f: FormData) {
  const token = str(f, 'token');
  const { sb } = await requireUser(`/kabinet/quruvchi/taklif/${token}`);
  const { error } = await sb.rpc('accept_developer_invite', { tok: token });
  if (error) redirect(`/kabinet/quruvchi/taklif/${token}?xato=1`);
  revalidatePath('/kabinet/quruvchi', 'layout');
  redirect('/kabinet/quruvchi?qoshildi=1');
}
