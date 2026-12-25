-- MJ Anniversary — Kenangan Bogor
-- Jalankan SQL ini satu kali di Supabase Dashboard -> SQL Editor -> New Query

-- 1. Tabel settings (baris tunggal id = 1)
create table if not exists public.settings (
  id integer primary key default 1 check (id = 1),
  unlock_at_iso text not null default '2026-12-31T00:00:00+07:00',
  event_date_label text not null default '1 Januari 2027',
  event_date_iso text not null default '2027-01-01',
  test_mode boolean not null default false,
  require_pin boolean not null default true,
  access_pin text not null default '010127',
  admin_password text not null default 'admin123',
  anniversary_title text not null default 'Happy Anniversary!',
  anniversary_date_range text not null default '1 Januari 2025 - 1 Januari 2027',
  anniversary_message text not null default E'Terima kasih karena pada tanggal 01 januari 2025 tepatnya di Coffeeshop Humaira kawasan cisarua puncak, kamu sudaa pernah mau denganku. kamu menyatakan bahwa kamu mau berpacaran denganku.\naku punya banyak harapan, cita cita, dan doa yang besar untuk kita berdua.\nhal hal yang bersifat penting lainnya, kita bahas secara lebih mendalam.\nAku sayang kamu!',
  anniversary_signature text not null default '-Iyay',
  music_enabled boolean not null default true,
  music_url text not null default '',
  updated_at timestamptz not null default now()
);

-- 2. Tabel places (daftar lokasi perjalanan Bogor)
create table if not exists public.places (
  id text primary key,
  sort_order integer not null,
  visit_time text not null,
  name text not null,
  region text not null,
  address text not null default '',
  lat double precision not null,
  lng double precision not null,
  gmaps_url text not null,
  message text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists places_sort_order_idx on public.places (sort_order);

-- 3. Tabel progress (status step-by-step tiap tempat)
create table if not exists public.progress (
  place_id text primary key references public.places(id) on delete cascade,
  status text not null check (status in ('locked', 'active', 'done')),
  completed_at timestamptz
);

-- 4. Tabel photos (metadata foto kenangan; file disimpan di Supabase Storage bucket 'memories')
create table if not exists public.photos (
  id uuid primary key,
  place_id text not null references public.places(id) on delete cascade,
  filename text not null,
  thumb_filename text not null,
  caption text not null default '',
  uploaded_at timestamptz not null default now(),
  size_bytes bigint not null default 0,
  mime_type text not null default 'image/jpeg'
);

create index if not exists photos_place_id_idx on public.photos (place_id);
create index if not exists photos_uploaded_at_idx on public.photos (uploaded_at);

-- Keamanan: Aktifkan RLS & cabut akses langsung dari role publik (anon/authenticated)
-- Semua akses hanya lewat backend server Next.js menggunakan Secret Key.
alter table public.settings enable row level security;
alter table public.places enable row level security;
alter table public.progress enable row level security;
alter table public.photos enable row level security;

revoke all on table public.settings from anon, authenticated;
revoke all on table public.places from anon, authenticated;
revoke all on table public.progress from anon, authenticated;
revoke all on table public.photos from anon, authenticated;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.settings, public.places, public.progress, public.photos to service_role;

-- Seed awal settings
insert into public.settings (id)
values (1)
on conflict (id) do nothing;

-- Seed awal 3 tempat contoh di Bogor (bisa diubah kapan saja lewat /admin)
insert into public.places (id, sort_order, visit_time, name, region, address, lat, lng, gmaps_url, message)
values
  (
    'place-1',
    1,
    '15.00 WIB',
    'Kopi Nako Kebon Jati',
    'Kota Bogor',
    'Jl. Pajajaran Indah V No.7, Baranangsiang, Kota Bogor',
    -6.6039,
    106.8099,
    'https://maps.google.com/?q=Kopi+Nako+Kebon+Jati+Bogor',
    'Mulai sore kita dengan kopi hangat dan cerita tentang dua tahun yang sudah kita lewati.'
  ),
  (
    'place-2',
    2,
    '18.30 WIB',
    'Taman Budaya Sentul City',
    'Kabupaten Bogor',
    'Jl. Siliwangi No.1, Sumur Batu, Babakan Madang, Kab. Bogor',
    -6.5656,
    106.8543,
    'https://maps.google.com/?q=Taman+Budaya+Sentul+City+Bogor',
    'Jalan santai menikmati udara sore Kabupaten Bogor sebelum makan malam spesial.'
  ),
  (
    'place-3',
    3,
    '21.00 WIB',
    'Rainforest Garden Resto',
    'Kabupaten Bogor',
    'Kawasan Puncak / Cisarua, Kabupaten Bogor',
    -6.6665,
    106.9052,
    'https://maps.google.com/?q=Cisarua+Puncak+Bogor',
    'Penutup malam 1 Januari 2027 — makan malam romantis untuk merayakan kita berdua.'
  )
on conflict (id) do nothing;

insert into public.progress (place_id, status, completed_at)
values
  ('place-1', 'active', null),
  ('place-2', 'locked', null),
  ('place-3', 'locked', null)
on conflict (place_id) do nothing;
