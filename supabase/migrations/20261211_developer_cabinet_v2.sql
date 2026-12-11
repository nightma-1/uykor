-- Quruvchi kabineti v2: statistika (ko'rishlar), jamoa (taklif havolasi).

-- ---------- Statistika ----------
-- Kunlik hisoblagich: majmua sahifasi va xonadon kartasi ko'rishlari (Samarqand vaqti bo'yicha kun).
create table public.complex_views (
  complex_id uuid not null references public.complexes(id) on delete cascade,
  day date not null,
  page_views integer not null default 0,
  apt_views integer not null default 0,
  primary key (complex_id, day)
);
-- Har bir xonadon necha marta ochilgani (eng qiziqarli xonadonlar).
create table public.apartment_views (
  apartment_id uuid primary key references public.apartments(id) on delete cascade,
  complex_id uuid not null references public.complexes(id) on delete cascade,
  views integer not null default 0
);
create index apartment_views_complex on public.apartment_views (complex_id, views desc);

alter table public.complex_views enable row level security;
alter table public.apartment_views enable row level security;
create policy "member read" on public.complex_views for select to authenticated
  using ((select public.is_admin()) or (select public.is_complex_member(complex_id)));
create policy "member read" on public.apartment_views for select to authenticated
  using ((select public.is_admin()) or (select public.is_complex_member(complex_id)));
-- Yozish faqat track_view() orqali.

create or replace function public.track_view(cid uuid, apt uuid default null)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare d date := (now() at time zone 'Asia/Samarkand')::date;
begin
  if not exists (select 1 from public.complexes where id = cid and published) then return; end if;
  -- Quruvchining o'zi va adminlar hisobga olinmaydi.
  if public.is_admin() or public.is_complex_member(cid) then return; end if;
  if apt is not null then
    if not exists (select 1 from public.apartments where id = apt and complex_id = cid) then return; end if;
    insert into public.apartment_views (apartment_id, complex_id, views) values (apt, cid, 1)
      on conflict (apartment_id) do update set views = public.apartment_views.views + 1;
  end if;
  insert into public.complex_views (complex_id, day, page_views, apt_views)
    values (cid, d, case when apt is null then 1 else 0 end, case when apt is null then 0 else 1 end)
    on conflict (complex_id, day) do update set
      page_views = public.complex_views.page_views + excluded.page_views,
      apt_views = public.complex_views.apt_views + excluded.apt_views;
end $$;
revoke all on function public.track_view(uuid, uuid) from public;
grant execute on function public.track_view(uuid, uuid) to anon, authenticated;

-- ---------- Jamoa ----------
alter table public.developer_members add column role text not null default 'owner' check (role in ('owner', 'member'));

create or replace function public.is_developer_member(did uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.developer_members where developer_id = did and user_id = (select auth.uid()));
$$;
create or replace function public.is_developer_owner(did uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.developer_members where developer_id = did and user_id = (select auth.uid()) and role = 'owner');
$$;

create table public.developer_invites (
  token text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  developer_id uuid not null references public.developers(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz
);
create index developer_invites_dev on public.developer_invites (developer_id, created_at desc);
alter table public.developer_invites enable row level security;
create policy "owner read" on public.developer_invites for select to authenticated
  using ((select public.is_admin()) or (select public.is_developer_owner(developer_id)));
create policy "owner create" on public.developer_invites for insert to authenticated
  with check ((select public.is_developer_owner(developer_id)) and created_by = (select auth.uid()) and used_by is null);
create policy "owner delete" on public.developer_invites for delete to authenticated
  using ((select public.is_admin()) or (select public.is_developer_owner(developer_id)));

-- Havola egasi uchun: qaysi kompaniya, hali amal qiladimi (kirish talab qilinadi).
create or replace function public.invite_info(tok text)
returns table (developer_name text, valid boolean, already_member boolean)
language sql stable security definer set search_path to '' as $$
  select d.name,
         i.used_at is null and i.expires_at > now(),
         exists (select 1 from public.developer_members m where m.developer_id = i.developer_id and m.user_id = (select auth.uid()))
  from public.developer_invites i join public.developers d on d.id = i.developer_id
  where i.token = tok and (select auth.uid()) is not null;
$$;

create or replace function public.accept_developer_invite(tok text)
returns uuid
language plpgsql security definer set search_path to '' as $$
declare inv public.developer_invites; uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'login required'; end if;
  select * into inv from public.developer_invites where token = tok for update;
  if not found then raise exception 'invite not found'; end if;
  if exists (select 1 from public.developer_members where developer_id = inv.developer_id and user_id = uid) then
    return inv.developer_id;
  end if;
  if inv.used_at is not null or inv.expires_at <= now() then raise exception 'invite expired'; end if;
  insert into public.developer_members (developer_id, user_id, role) values (inv.developer_id, uid, inv.role);
  update public.developer_invites set used_by = uid, used_at = now() where token = tok;
  begin
    perform public.tg_developer(inv.developer_id, 'Uykor: jamoaga yangi xodim qo''shildi (taklif havolasi orqali). Kabinet: https://uykor.uz/kabinet/quruvchi/jamoa');
  exception when others then null;
  end;
  return inv.developer_id;
end $$;

-- Jamoa ro'yxati (faqat shu kompaniya a'zolariga).
create or replace function public.developer_team(did uuid)
returns table (user_id uuid, name text, phone text, via_telegram boolean, role text, joined_at timestamptz, is_me boolean)
language sql stable security definer set search_path to '' as $$
  select m.user_id,
         coalesce(nullif(p.full_name, ''), split_part(u.email, '@', 1)),
         p.phone,
         coalesce(u.email like '%@telegram.uykor.uz', false),
         m.role, m.created_at, m.user_id = (select auth.uid())
  from public.developer_members m
  left join public.profiles p on p.id = m.user_id
  left join auth.users u on u.id = m.user_id
  where m.developer_id = did and (public.is_developer_member(did) or public.is_admin())
  order by m.role = 'owner' desc, m.created_at;
$$;

-- Egasi xodimni chiqaradi yoki rolini o'zgartiradi; har kim o'zi chiqib keta oladi. Oxirgi egani olib bo'lmaydi.
create or replace function public.set_developer_member(did uuid, uid uuid, new_role text)
returns void
language plpgsql security definer set search_path to '' as $$
declare me uuid := (select auth.uid());
begin
  if new_role is not null and new_role not in ('owner', 'member') then raise exception 'bad role'; end if;
  if not (public.is_developer_owner(did) or public.is_admin() or (uid = me and new_role is null)) then
    raise exception 'not allowed';
  end if;
  if (new_role is null or new_role = 'member')
     and exists (select 1 from public.developer_members where developer_id = did and user_id = uid and role = 'owner')
     and (select count(*) from public.developer_members where developer_id = did and role = 'owner') <= 1 then
    raise exception 'last owner';
  end if;
  if new_role is null then
    delete from public.developer_members where developer_id = did and user_id = uid;
  else
    update public.developer_members set role = new_role where developer_id = did and user_id = uid;
  end if;
end $$;

revoke all on function public.invite_info(text), public.accept_developer_invite(text), public.developer_team(uuid), public.set_developer_member(uuid, uuid, text) from public, anon;
grant execute on function public.invite_info(text), public.accept_developer_invite(text), public.developer_team(uuid), public.set_developer_member(uuid, uuid, text) to authenticated;
grant execute on function public.is_developer_member(uuid), public.is_developer_owner(uuid) to authenticated;

-- ---------- Narxlarni foizga o'zgartirish ----------
-- SECURITY INVOKER: RLS (admin yoki majmua a'zosi) amal qiladi.
create or replace function public.scale_apartment_prices(ids uuid[], pct numeric)
returns integer
language plpgsql
security invoker
set search_path to ''
as $$
declare n integer;
begin
  if pct is null or pct = 0 or abs(pct) > 50 then raise exception 'bad pct'; end if;
  if coalesce(array_length(ids, 1), 0) = 0 or array_length(ids, 1) > 2000 then raise exception 'bad ids'; end if;
  update public.apartments a
     set price = (round(coalesce(a.price, a.area * c.price_m2) * (1 + pct / 100) / 10000) * 10000)::bigint
    from public.complexes c
   where c.id = a.complex_id and a.id = any(ids) and coalesce(a.price, a.area * c.price_m2) > 0;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.scale_apartment_prices(uuid[], numeric) from public, anon;
grant execute on function public.scale_apartment_prices(uuid[], numeric) to authenticated;
