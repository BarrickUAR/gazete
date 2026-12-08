-- Çetiner Çetin — veritabanı şeması (Supabase Postgres). Tek dosya, idempotent:
-- SQL Editor'e yapıştır → Run. Ardından başlangıç verisi: npm run seed (service_role ile REST üzerinden).
-- Tüm tablolarda RLS açık ve FORCE. Yazma işlemleri sunucu (service_role) ya da personel rolleriyle.

create extension if not exists pg_trgm;

-- ───────────────────────── Yetki yardımcıları ─────────────────────────
-- Rol, JWT app_metadata.role içinde (yalnızca sunucu/service_role yazar).
create or replace function public.app_role() returns text
language sql stable as $$ select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'anon') $$;

create or replace function public.is_staff() returns boolean
language sql stable as $$ select public.app_role() in ('admin', 'editor', 'author') $$;

create or replace function public.is_editor() returns boolean
language sql stable as $$ select public.app_role() in ('admin', 'editor') $$;

create or replace function public.is_admin() returns boolean
language sql stable as $$ select public.app_role() = 'admin' $$;

-- ───────────────────────── Tablolar ─────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text,
  role text not null default 'subscriber' check (role in ('admin', 'editor', 'author', 'subscriber')),
  locale text not null default 'tr' check (locale in ('tr', 'en', 'ar')),
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists avatar_url text;

create table if not exists public.authors (
  id text primary key default gen_random_uuid()::text,
  user_id uuid references auth.users (id) on delete set null,
  name text not null,
  role jsonb not null default '{}'::jsonb,       -- {tr, en, ar}
  avatar text,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id text primary key default gen_random_uuid()::text,
  theme text not null default 'default' check (theme in ('default', 'foreign')),
  sort int not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists public.category_translations (
  category_id text not null references public.categories (id) on delete cascade,
  locale text not null check (locale in ('tr', 'en', 'ar')),
  slug text not null,
  name text not null,
  primary key (category_id, locale),
  unique (locale, slug)
);
-- Bölüm hiyerarşisi: alt başlıklar (ör. Diplomasi ve Dış Politika › Orta Doğu) üst bölüme bağlanır;
-- üst menüde yalnız in_menu işaretli ana bölümler görünür (sıra: sort).
alter table public.categories add column if not exists parent_id text references public.categories (id) on delete set null;
alter table public.categories add column if not exists in_menu boolean not null default false;
create index if not exists categories_parent_idx on public.categories (parent_id);

create table if not exists public.tags (
  id text primary key default gen_random_uuid()::text,
  slug text not null unique,
  name jsonb not null default '{}'::jsonb          -- {tr, en, ar}
);

create table if not exists public.media (
  id text primary key default gen_random_uuid()::text,
  url text not null,
  alt text not null default '',
  caption text,
  credit text,
  width int,
  height int,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id text primary key default gen_random_uuid()::text,
  type text not null check (type in ('haber', 'kose', 'rapor')),
  status text not null default 'draft' check (status in ('draft', 'review', 'scheduled', 'published', 'archived')),
  category_id text not null references public.categories (id),
  author_id text not null references public.authors (id),
  cover_id text references public.media (id) on delete set null,
  is_premium boolean not null default false,
  publish_at timestamptz,                -- zamanlanmış yayın anı
  published_at timestamptz,              -- gerçek yayın anı (sıralama/arşiv)
  read_min int not null default 5,
  source_url text,
  report_pdf text,
  review_note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.post_translations (
  post_id text not null references public.posts (id) on delete cascade,
  locale text not null check (locale in ('tr', 'en', 'ar')),
  slug text not null,
  title text not null,
  dek text not null default '',
  kicker text,
  place text,
  body jsonb not null default '{"type":"doc","content":[]}'::jsonb,   -- herkese açık gövde (kilitli içerikte giriş)
  body_text text not null default '',                                  -- arama için düz metin
  seo_title text,
  seo_desc text,
  -- Dil ayarı sabit (literal) regconfig ile seçilir; metinden ::regconfig dönüşümü immutable değildir.
  search tsvector generated always as (
    case locale
      when 'tr' then setweight(to_tsvector('turkish'::regconfig, coalesce(title, '')), 'A') ||
      setweight(to_tsvector('turkish'::regconfig, coalesce(dek, '') || ' ' || coalesce(body_text, '')), 'B')
      when 'en' then setweight(to_tsvector('english'::regconfig, coalesce(title, '')), 'A') ||
      setweight(to_tsvector('english'::regconfig, coalesce(dek, '') || ' ' || coalesce(body_text, '')), 'B')
      else setweight(to_tsvector('simple'::regconfig, coalesce(title, '')), 'A') ||
      setweight(to_tsvector('simple'::regconfig, coalesce(dek, '') || ' ' || coalesce(body_text, '')), 'B')
    end
  ) stored,
  primary key (post_id, locale),
  unique (locale, slug)
);

-- Kilitli gövde: anon/abone okuyamaz; sunucu abonelik kontrolünden sonra service_role ile okur.
create table if not exists public.post_premium (
  post_id text not null references public.posts (id) on delete cascade,
  locale text not null check (locale in ('tr', 'en', 'ar')),
  body jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  primary key (post_id, locale)
);

create table if not exists public.post_tags (
  post_id text not null references public.posts (id) on delete cascade,
  tag_id text not null references public.tags (id) on delete cascade,
  primary key (post_id, tag_id)
);

create table if not exists public.revisions (
  id bigint generated always as identity primary key,
  post_id text not null references public.posts (id) on delete cascade,
  snapshot jsonb not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text,
  meta jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('iyzico', 'paytr', 'manual')),
  plan text not null default 'monthly' check (plan in ('monthly', 'yearly')),
  status text not null check (status in ('pending', 'trialing', 'active', 'past_due', 'canceled', 'expired')),
  trial_end timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  provider_customer text,
  provider_ref text,
  card_token text,                       -- PayTR: saklanan kart token'ı (kart verisi DEĞİL)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id bigint generated always as identity primary key,
  provider text not null,
  event_key text not null unique,        -- idempotency
  payload jsonb not null,
  processed boolean not null default false,
  received_at timestamptz not null default now()
);

create table if not exists public.social_posts (
  id bigint generated always as identity primary key,
  post_id text not null references public.posts (id) on delete cascade,
  network text not null check (network in ('x', 'instagram')),
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'skipped')),
  message text not null default '',
  external_id text,
  error text,
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (post_id, network)
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null
);

create table if not exists public.contact_messages (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('ihbar', 'basin', 'genel')),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter (
  email text primary key,
  locale text not null default 'tr',
  created_at timestamptz not null default now()
);

-- ───────────────────────── İndeksler ─────────────────────────
create index if not exists posts_feed_idx on public.posts (status, published_at desc);
create index if not exists posts_cat_idx on public.posts (category_id, published_at desc);
create index if not exists posts_type_idx on public.posts (type, published_at desc);
create index if not exists posts_sched_idx on public.posts (publish_at) where status = 'scheduled';
create index if not exists pt_search_idx on public.post_translations using gin (search);
create index if not exists pt_title_trgm_idx on public.post_translations using gin (title gin_trgm_ops);
create index if not exists post_tags_tag_idx on public.post_tags (tag_id);
create index if not exists subs_user_idx on public.subscriptions (user_id, status);
create index if not exists social_status_idx on public.social_posts (status, created_at);
create index if not exists revisions_post_idx on public.revisions (post_id, created_at desc);
-- Herkese açık akış: yalnız görünür durumlar (kısmi indeks, küçük ve sıcak kalır)
create index if not exists posts_public_feed_idx on public.posts (published_at desc, id) where status in ('published', 'scheduled');
create index if not exists posts_public_type_idx on public.posts (type, published_at desc) where status in ('published', 'scheduled');
create index if not exists posts_public_cat_idx on public.posts (category_id, published_at desc) where status in ('published', 'scheduled');
-- Yönetim listeleri ve yabancı anahtarlar (join / cascade için)
create index if not exists posts_admin_idx on public.posts (status, updated_at desc);
create index if not exists posts_updated_idx on public.posts (updated_at desc);
create index if not exists posts_author_idx on public.posts (author_id);
create index if not exists posts_cover_idx on public.posts (cover_id) where cover_id is not null;
create index if not exists posts_created_by_idx on public.posts (created_by);
create index if not exists pt_locale_slug_idx on public.post_translations (locale, slug);
create index if not exists media_created_idx on public.media (created_at desc);
create index if not exists audit_at_idx on public.audit_log (at desc);
create index if not exists audit_entity_idx on public.audit_log (entity, entity_id, at desc);
create index if not exists audit_actor_idx on public.audit_log (actor, at desc);
create index if not exists subs_user_created_idx on public.subscriptions (user_id, created_at desc);
create index if not exists social_post_idx on public.social_posts (post_id);
create index if not exists contact_created_idx on public.contact_messages (created_at desc);
create index if not exists newsletter_created_idx on public.newsletter (created_at desc);

-- ───────────────────────── Tetikleyiciler ─────────────────────────
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts for each row execute function public.touch_updated_at();
drop trigger if exists subs_touch on public.subscriptions;
create trigger subs_touch before update on public.subscriptions for each row execute function public.touch_updated_at();

-- Yayın yetkisi: yalnızca editör/admin (veya service_role) yayına alabilir ya da zamanlayabilir.
create or replace function public.guard_publish() returns trigger language plpgsql as $$
begin
  -- service_role (sunucu) ya da JWT'siz doğrudan veritabanı oturumu (SQL Editor, sahip) kısıtlanmaz;
  -- API üzerinden gelen her istek JWT taşır (anon dahil), bu yüzden bu yol dışarıdan açılamaz.
  if auth.role() = 'service_role' or auth.jwt() is null then
    if new.status = 'scheduled' then new.published_at := new.publish_at; end if;
    if new.status = 'published' and new.published_at is null then new.published_at := coalesce(new.publish_at, now()); end if;
    return new;
  end if;
  if new.status in ('published', 'scheduled', 'archived') and not public.is_editor() then
    if tg_op = 'INSERT' or old.status is distinct from new.status then
      raise exception 'Yayınlama yetkisi yok';
    end if;
  end if;
  -- Yazar yalnızca taslak/onay aşamasındaki kendi yazısını değiştirebilir
  if tg_op = 'UPDATE' and not public.is_editor() and old.status not in ('draft', 'review') then
    raise exception 'Yayındaki yazıyı yalnızca editör değiştirebilir';
  end if;
  if new.status = 'scheduled' then new.published_at := new.publish_at; end if;   -- sıralama/arşiv için
  if new.status = 'published' and new.published_at is null then new.published_at := coalesce(new.publish_at, now()); end if;
  return new;
end $$;

drop trigger if exists posts_guard on public.posts;
create trigger posts_guard before insert or update on public.posts for each row execute function public.guard_publish();

-- Yeni kullanıcı → profil. Google ile girişte ad/avatar full_name/name/avatar_url/picture alanlarından gelir.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name, locale, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), nullif(new.raw_user_meta_data ->> 'full_name', ''),
                  nullif(new.raw_user_meta_data ->> 'name', ''), split_part(coalesce(new.email, ''), '@', 1)), 120),
    case when new.raw_user_meta_data ->> 'locale' in ('tr', 'en', 'ar') then new.raw_user_meta_data ->> 'locale' else 'tr' end,
    left(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'), 500)
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ───────────────────────── Görünürlük ─────────────────────────
-- Zamanlanmış yazı, yayın anı geldiğinde cron beklemeden görünür olur.
create or replace function public.post_is_public(p_status text, p_published_at timestamptz, p_publish_at timestamptz) returns boolean
language sql stable as $$
  select (p_status = 'published' and coalesce(p_published_at, now()) <= now())
      or (p_status = 'scheduled' and p_publish_at is not null and p_publish_at <= now())
$$;

-- Arşiv kovaları (yıl/ay → yazı sayısı), belirli dil için
create or replace function public.archive_buckets(p_locale text)
returns table (year int, month int, count bigint)
language sql stable as $$
  select extract(year from coalesce(p.published_at, p.publish_at) at time zone 'Europe/Istanbul')::int,
         extract(month from coalesce(p.published_at, p.publish_at) at time zone 'Europe/Istanbul')::int,
         count(*)
  from public.posts p
  join public.post_translations t on t.post_id = p.id and t.locale = p_locale
  where public.post_is_public(p.status, p.published_at, p.publish_at)
  group by 1, 2
  order by 1 desc, 2 desc
$$;

-- Yönetim: kategori/etiket kullanım sayıları (tek sorguda; satırları istemciye taşımadan sayar)
create or replace function public.category_usage() returns table (category_id text, n bigint)
language sql stable as $$ select category_id, count(*) from public.posts group by category_id $$;
create or replace function public.tag_usage() returns table (tag_id text, n bigint)
language sql stable as $$ select tag_id, count(*) from public.post_tags group by tag_id $$;
-- Pano: durum başına yazı sayısı tek sorguda. security invoker → RLS uygulanır (yazar yalnız kendi yazılarını sayar).
create or replace function public.post_status_counts() returns table (status text, n bigint)
language sql stable security invoker as $$ select status, count(*) from public.posts group by status $$;
revoke execute on function public.post_status_counts() from anon;
revoke execute on function public.category_usage() from anon, authenticated;
revoke execute on function public.tag_usage() from anon, authenticated;

-- ───────────────────────── RLS ─────────────────────────
-- Not: yetki fonksiyonları ve auth.uid() "(select …)" içinde çağrılır; Postgres bunları sorgu başına bir kez
-- hesaplar (initPlan). Çıplak çağrı her satırda JWT'yi yeniden ayrıştırır ve büyük tablolarda yavaşlatır.
do $$
declare t text;
begin
  foreach t in array array['profiles','authors','categories','category_translations','tags','media','posts','post_translations',
    'post_premium','post_tags','revisions','audit_log','subscriptions','payment_events','social_posts','site_settings',
    'contact_messages','newsletter']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- Herkese açık referans verileri
drop policy if exists read_all on public.authors;              create policy read_all on public.authors for select using (true);
drop policy if exists read_all on public.categories;           create policy read_all on public.categories for select using (true);
drop policy if exists read_all on public.category_translations;create policy read_all on public.category_translations for select using (true);
drop policy if exists read_all on public.tags;                 create policy read_all on public.tags for select using (true);
drop policy if exists read_all on public.media;                create policy read_all on public.media for select using (true);
drop policy if exists read_all on public.site_settings;        create policy read_all on public.site_settings for select using (true);
drop policy if exists read_all on public.post_tags;            create policy read_all on public.post_tags for select using (true);

-- Personel yazma
drop policy if exists staff_write on public.media;      create policy staff_write on public.media for all using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists staff_write on public.post_tags;  create policy staff_write on public.post_tags for all using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists editor_write on public.tags;      create policy editor_write on public.tags for all using ((select public.is_editor())) with check ((select public.is_editor()));
drop policy if exists editor_write on public.categories;create policy editor_write on public.categories for all using ((select public.is_editor())) with check ((select public.is_editor()));
drop policy if exists editor_write on public.category_translations; create policy editor_write on public.category_translations for all using ((select public.is_editor())) with check ((select public.is_editor()));
drop policy if exists admin_write on public.authors;    create policy admin_write on public.authors for all using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists admin_write on public.site_settings; create policy admin_write on public.site_settings for all using ((select public.is_admin())) with check ((select public.is_admin()));

-- Yazılar: herkes yayındakini; editör hepsini; yazar kendi yazdığını görür
drop policy if exists posts_read on public.posts;
create policy posts_read on public.posts for select using (
  public.post_is_public(status, published_at, publish_at) or (select public.is_editor()) or ((select public.is_staff()) and created_by = (select auth.uid()))
);
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert with check ((select public.is_staff()) and created_by = (select auth.uid()));
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update using ((select public.is_editor()) or ((select public.is_staff()) and created_by = (select auth.uid())))
  with check ((select public.is_editor()) or ((select public.is_staff()) and created_by = (select auth.uid())));
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete using ((select public.is_editor()));

drop policy if exists pt_read on public.post_translations;
create policy pt_read on public.post_translations for select using (
  exists (select 1 from public.posts p where p.id = post_id)   -- posts RLS'i uygulanır
);
drop policy if exists pt_write on public.post_translations;
create policy pt_write on public.post_translations for all
  using (exists (select 1 from public.posts p where p.id = post_id and ((select public.is_editor()) or ((select public.is_staff()) and p.created_by = (select auth.uid())))))
  with check (exists (select 1 from public.posts p where p.id = post_id and ((select public.is_editor()) or ((select public.is_staff()) and p.created_by = (select auth.uid())))));

drop policy if exists premium_staff on public.post_premium;
create policy premium_staff on public.post_premium for all
  using (exists (select 1 from public.posts p where p.id = post_id and ((select public.is_editor()) or ((select public.is_staff()) and p.created_by = (select auth.uid())))))
  with check (exists (select 1 from public.posts p where p.id = post_id and ((select public.is_editor()) or ((select public.is_staff()) and p.created_by = (select auth.uid())))));

drop policy if exists rev_staff on public.revisions;
create policy rev_staff on public.revisions for select using ((select public.is_staff()));

drop policy if exists audit_editor on public.audit_log;
create policy audit_editor on public.audit_log for select using ((select public.is_editor()));

drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for select using (id = (select auth.uid()) or (select public.is_editor()));
-- Profil güncelleme yalnızca sunucu üzerinden (service_role). Kendi tablosunu sorgulayan bir kural
-- RLS'te sonsuz döngüye girer; rol değişikliği zaten yalnızca sunucuda yapılır.
drop policy if exists profiles_self_update on public.profiles;

drop policy if exists subs_self on public.subscriptions;
create policy subs_self on public.subscriptions for select using (user_id = (select auth.uid()) or (select public.is_editor()));

drop policy if exists social_editor on public.social_posts;
create policy social_editor on public.social_posts for select using ((select public.is_editor()));

drop policy if exists payments_admin on public.payment_events;
create policy payments_admin on public.payment_events for select using ((select public.is_admin()));

drop policy if exists contact_editor on public.contact_messages;
create policy contact_editor on public.contact_messages for select using ((select public.is_editor()));
drop policy if exists newsletter_editor on public.newsletter;
create policy newsletter_editor on public.newsletter for select using ((select public.is_editor()));
-- contact_messages / newsletter / subscriptions / payment_events / social_posts yazımı yalnızca sunucu (service_role, RLS'i atlar).

-- ───────────────────────── Okur etkileşimi: beğeni + yorum ─────────────────────────
-- Sayaçlar posts'ta DEĞİL, ayrı post_stats tablosunda: posts'un updated_at ve yayın-yetkisi tetikleyicileri
-- her beğenide çalışmasın (güncellenme tarihi/sitemap bozulmasın, okur JWT'si yayın korumasına takılmasın).
-- Tüm yazmalar sunucu aksiyonuyla (oturum + zod + hız sınırı, service_role); RLS istemciden doğrudan yazmayı kapatır.
create table if not exists public.post_stats (
  post_id text primary key references public.posts (id) on delete cascade,
  likes int not null default 0 check (likes >= 0),
  comments int not null default 0 check (comments >= 0)
);

create table if not exists public.post_likes (
  post_id text not null references public.posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)               -- hesap başına bir beğeni
);
create index if not exists post_likes_user_idx on public.post_likes (user_id);

create table if not exists public.comments (
  id bigint generated always as identity primary key,
  post_id text not null references public.posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  parent_id bigint references public.comments (id) on delete cascade,   -- tek seviye yanıt
  body text not null check (char_length(body) between 2 and 2000),
  status text not null default 'visible' check (status in ('visible', 'hidden')),
  edited_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at) where status = 'visible';
create index if not exists comments_parent_idx on public.comments (parent_id) where parent_id is not null;
create index if not exists comments_user_idx on public.comments (user_id);
create index if not exists comments_recent_idx on public.comments (created_at desc);

create or replace function public.stats_likes() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into post_stats (post_id, likes) values (new.post_id, 1)
      on conflict (post_id) do update set likes = post_stats.likes + 1;
  else
    update post_stats set likes = greatest(likes - 1, 0) where post_id = old.post_id;
  end if;
  return null;
end $$;
drop trigger if exists post_likes_stats on public.post_likes;
create trigger post_likes_stats after insert or delete on public.post_likes for each row execute function public.stats_likes();

-- Görünür yorum sayısı yeniden sayılır (gizle/göster/sil hepsinde doğru kalır; yazı başına indeksli sayım).
create or replace function public.stats_comments() returns trigger language plpgsql security definer set search_path = public as $$
declare pid text := coalesce(new.post_id, old.post_id);
begin
  -- Yazı silinirken (cascade) sayaç satırı yeniden yaratılmasın
  if not exists (select 1 from posts where id = pid) then return null; end if;
  insert into post_stats (post_id, comments)
    values (pid, (select count(*) from comments where post_id = pid and status = 'visible'))
    on conflict (post_id) do update set comments = excluded.comments;
  return null;
end $$;
drop trigger if exists comments_stats on public.comments;
create trigger comments_stats after insert or delete or update of status on public.comments for each row execute function public.stats_comments();

alter table public.post_stats enable row level security;   alter table public.post_stats force row level security;
alter table public.post_likes enable row level security;   alter table public.post_likes force row level security;
alter table public.comments enable row level security;     alter table public.comments force row level security;
drop policy if exists read_all on public.post_stats;       create policy read_all on public.post_stats for select using (true);
drop policy if exists likes_self on public.post_likes;     create policy likes_self on public.post_likes for select using (user_id = (select auth.uid()));
drop policy if exists comments_read on public.comments;
create policy comments_read on public.comments for select using (status = 'visible' or (select public.is_editor()));

-- ───────────────────────── Bildirimler ─────────────────────────
-- Kişi başına satır (alıcı = recipient). Panelde ekip (onaya gönderilen yazı, yeni yorum, mesaj, abonelik…),
-- sitede okur (yorumuna yanıt, abonelik durumu) bildirimleri. Yazma yalnız sunucuda (service_role, lib/notify.ts);
-- okuma/okundu işaretleme /api/bildirimler üzerinden, oturumdaki kullanıcının kendi satırlarıyla sınırlı.
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  recipient uuid not null references auth.users (id) on delete cascade,
  kind text not null,                    -- post.review, post.returned, post.published, comment.new, comment.reply, message.new, sub.new, sub.canceled, team.access …
  title text not null,
  body text,
  href text,                             -- tıklanınca gidilecek site içi yol
  actor uuid references auth.users (id) on delete set null,
  entity text,
  entity_id text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notif_inbox_idx on public.notifications (recipient, created_at desc);
create index if not exists notif_unread_idx on public.notifications (recipient) where read_at is null;
create index if not exists notif_created_idx on public.notifications (created_at);
alter table public.notifications enable row level security;  alter table public.notifications force row level security;
drop policy if exists notif_self on public.notifications;
create policy notif_self on public.notifications for select using (recipient = (select auth.uid()));

-- ───────────────────────── Menü bölümleri (varsayılan yapı) ─────────────────────────
-- Müşteri kararı: ana bölüm "Diplomasi ve Dış Politika" (+ alt başlıklar), ardından Siyaset, Ekonomi, Güncel Politika;
-- "Haberler" kodda sabit rota. Yalnız EKSİK kayıtlar eklenir (on conflict do nothing) → panelde yapılan
-- değişiklikler bu dosya yeniden çalıştırılınca ezilmez. Eski "Dış Haberler" adı bir kez yeni ada çevrilir.
insert into public.categories (id, theme, sort, parent_id, in_menu) values
  ('c-dis', 'foreign', 1, null, true),
  ('c-siyaset', 'default', 2, null, true),
  ('c-ekonomi', 'default', 3, null, true),
  ('c-guncel-politika', 'default', 4, null, true),
  ('c-orta-dogu', 'foreign', 11, 'c-dis', false),
  ('c-avrupa-nato', 'foreign', 12, 'c-dis', false),
  ('c-abd', 'foreign', 13, 'c-dis', false),
  ('c-rusya-ukrayna', 'foreign', 14, 'c-dis', false),
  ('c-kafkasya', 'foreign', 15, 'c-dis', false),
  ('c-asya-pasifik', 'foreign', 16, 'c-dis', false),
  ('c-afrika', 'foreign', 17, 'c-dis', false)
on conflict (id) do nothing;

-- Menü işareti hiç kullanılmamışsa (ilk geçiş) ana bölümler işaretlenir.
update public.categories set in_menu = true
where id in ('c-dis', 'c-siyaset', 'c-ekonomi', 'c-guncel-politika')
  and not exists (select 1 from public.categories where in_menu);

insert into public.category_translations (category_id, locale, slug, name) values
  ('c-dis', 'tr', 'diplomasi-ve-dis-politika', 'Diplomasi ve Dış Politika'),
  ('c-dis', 'en', 'diplomacy', 'Diplomacy & Foreign Policy'),
  ('c-dis', 'ar', 'diplomacy', 'الدبلوماسية والسياسة الخارجية'),
  ('c-ekonomi', 'tr', 'ekonomi', 'Ekonomi'), ('c-ekonomi', 'en', 'economy', 'Economy'), ('c-ekonomi', 'ar', 'economy', 'الاقتصاد'),
  ('c-guncel-politika', 'tr', 'guncel-politika', 'Güncel Politika'), ('c-guncel-politika', 'en', 'current-affairs', 'Current Affairs'), ('c-guncel-politika', 'ar', 'current-affairs', 'الشؤون الجارية'),
  ('c-orta-dogu', 'tr', 'orta-dogu', 'Orta Doğu'), ('c-orta-dogu', 'en', 'middle-east', 'Middle East'), ('c-orta-dogu', 'ar', 'middle-east', 'الشرق الأوسط'),
  ('c-avrupa-nato', 'tr', 'avrupa-ve-nato', 'Avrupa ve NATO'), ('c-avrupa-nato', 'en', 'europe-nato', 'Europe & NATO'), ('c-avrupa-nato', 'ar', 'europe-nato', 'أوروبا والناتو'),
  ('c-abd', 'tr', 'abd-ve-amerika', 'ABD ve Amerika'), ('c-abd', 'en', 'us-americas', 'US & Americas'), ('c-abd', 'ar', 'us-americas', 'الولايات المتحدة والأمريكتان'),
  ('c-rusya-ukrayna', 'tr', 'rusya-ve-ukrayna', 'Rusya ve Ukrayna'), ('c-rusya-ukrayna', 'en', 'russia-ukraine', 'Russia & Ukraine'), ('c-rusya-ukrayna', 'ar', 'russia-ukraine', 'روسيا وأوكرانيا'),
  ('c-kafkasya', 'tr', 'kafkasya-ve-orta-asya', 'Kafkasya ve Orta Asya'), ('c-kafkasya', 'en', 'caucasus-central-asia', 'Caucasus & Central Asia'), ('c-kafkasya', 'ar', 'caucasus-central-asia', 'القوقاز وآسيا الوسطى'),
  ('c-asya-pasifik', 'tr', 'asya-pasifik', 'Asya-Pasifik'), ('c-asya-pasifik', 'en', 'asia-pacific', 'Asia-Pacific'), ('c-asya-pasifik', 'ar', 'asia-pacific', 'آسيا والمحيط الهادئ'),
  ('c-afrika', 'tr', 'afrika', 'Afrika'), ('c-afrika', 'en', 'africa', 'Africa'), ('c-afrika', 'ar', 'africa', 'أفريقيا')
on conflict (category_id, locale) do update set slug = excluded.slug, name = excluded.name
  where public.category_translations.name in ('Dış Haberler', 'World', 'الأخبار الدولية');

-- ───────────────────────── Depolama ─────────────────────────
-- Şimdilik Supabase Storage (R2'ye geçişte yalnız app/actions/media.ts değişir):
--   media   → herkese açık kova; görseller tarayıcıda WebP'ye çevrilip en fazla 2000 px olarak yüklenir, yanında
--             480/960 px kopyaları (<id>_v480-960-w480.webp; srcset için, bkz. lib/media-url.ts),
--             Cache-Control 1 yıl (dosya adları benzersiz, üzerine yazılmaz).
--   avatars → herkese açık kova; profil fotoğrafları <kullanıcı-id>/<rastgele>.webp, tarayıcıda 256 px kareye kırpılır.
--   reports → ÖZEL kova; rapor PDF'leri. Yalnız sunucu (service_role) okur, /api/rapor/[id]/pdf abonelik kontrolüyle akıtır.
-- Kovalar ilk yüklemede sunucu tarafından oluşturulur. Storage nesnelerine istemciden yazma politikası yoktur:
-- tüm yüklemeler sunucu aksiyonu üzerinden (yetki + dosya türü/bayt doğrulaması) yapılır.
