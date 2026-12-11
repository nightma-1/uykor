'use client';

import { useEffect } from 'react';
import { createBrowserClient } from '@supabase/ssr';

let client: ReturnType<typeof createBrowserClient> | null = null;
const sb = () => (client ??= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!));

/**
 * Quruvchi statistikasi uchun ko'rishni hisoblaydi: bir brauzerda bir kunda bir marta.
 * Quruvchining o'zi va adminlar bazada hisobga olinmaydi (track_view).
 */
export function trackView(complexId: string, apartmentId?: string) {
  if (typeof window === 'undefined' || /bot|crawl|spider|preview/i.test(navigator.userAgent)) return;
  const key = `uykor:v:${complexId}:${apartmentId ?? ''}:${new Date().toDateString()}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch {
    // Saqlash ishlamasa ham hisoblaymiz.
  }
  sb().rpc('track_view', { cid: complexId, apt: apartmentId ?? null }).then(() => undefined, () => undefined);
}

export default function ViewTracker({ complexId, apartmentId }: { complexId: string; apartmentId?: string }) {
  useEffect(() => { trackView(complexId, apartmentId); }, [complexId, apartmentId]);
  return null;
}
