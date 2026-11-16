-- =====================================================================
-- Bookverse: banco de dados no Supabase
-- Cole tudo no painel do Supabase → SQL Editor → New query → Run.
-- Pode rodar de novo sem problema (tudo usa "if not exists"/"or replace").
-- =====================================================================

-- ---------- Perfis (um por conta) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '' check (char_length(name) <= 40),
  bio         text not null default '' check (char_length(bio) <= 300),
  avatar_url  text,
  banner_url  text,
  goals       jsonb not null default '{}'::jsonb,   -- { "2026": 24 }
  favorites   jsonb not null default '[]'::jsonb,   -- livros favoritos, em ordem
  updated_at  timestamptz not null default now()
);

-- Cor escolhida para a página de perfil (coluna nova; "if not exists" atualiza bancos antigos)
alter table public.profiles add column if not exists accent text
  check (accent is null or accent ~ '^#[0-9a-fA-F]{6}$');

-- Nome em letra cursiva no perfil (a pessoa pode desligar)
alter table public.profiles add column if not exists plain_name boolean not null default false;

-- Nome de usuário (@): único, minúsculo, 3 a 20 letras/números/_/. — é por ele que os amigos te acham
alter table public.profiles add column if not exists username text;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9_.]{3,20}$');
create unique index if not exists profiles_username_key on public.profiles (username);
create index if not exists profiles_name_idx on public.profiles (lower(name));

-- ---------- Estante: um registro por livro de cada pessoa ----------
create table if not exists public.entries (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id     text not null,                         -- id da obra na Open Library, ex.: OL45883W
  book        jsonb not null,                        -- título, autores, capa, ano, páginas
  status      text check (status in ('quero-ler', 'lendo', 'lido')),
  rating      numeric(2, 1) not null default 0 check (rating between 0 and 5),
  liked       boolean not null default false,
  spice       smallint not null default 0 check (spice between 0 and 5),
  review      text not null default '',
  date_read   date,
  added_at    timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, book_id)
);
create index if not exists entries_updated_idx on public.entries (user_id, updated_at desc);

-- ---------- Listas ----------
create table if not exists public.lists (
  id          text primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null,
  description text not null default '',
  ranked      boolean not null default false,
  books       jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists lists_user_idx on public.lists (user_id);

-- ---------- Quem segue quem ----------
create table if not exists public.follows (
  follower    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee    uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);

-- ---------- Curtidas em resenhas ----------
create table if not exists public.review_likes (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_id   uuid not null,
  book_id     text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, author_id, book_id)
);

-- =====================================================================
-- Segurança (RLS): cada pessoa só altera os próprios dados.
-- Perfis e estantes podem ser lidos por qualquer um (é assim que os amigos veem).
-- Listas e curtidas são privadas.
-- =====================================================================
alter table public.profiles     enable row level security;
alter table public.entries      enable row level security;
alter table public.lists        enable row level security;
alter table public.follows      enable row level security;
alter table public.review_likes enable row level security;

drop policy if exists "perfis: todos leem"        on public.profiles;
drop policy if exists "perfis: dono cria"         on public.profiles;
drop policy if exists "perfis: dono edita"        on public.profiles;
create policy "perfis: todos leem"  on public.profiles for select using (true);
create policy "perfis: dono cria"   on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "perfis: dono edita"  on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "estante: todos leem"       on public.entries;
drop policy if exists "estante: dono escreve"     on public.entries;
create policy "estante: todos leem"   on public.entries for select using (true);
create policy "estante: dono escreve" on public.entries for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "listas: só o dono"         on public.lists;
create policy "listas: só o dono" on public.lists for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "seguir: envolvidos leem"   on public.follows;
drop policy if exists "seguir: dono segue"        on public.follows;
drop policy if exists "seguir: dono deixa"        on public.follows;
create policy "seguir: envolvidos leem" on public.follows for select to authenticated
  using ((select auth.uid()) in (follower, followee));
create policy "seguir: dono segue" on public.follows for insert to authenticated with check ((select auth.uid()) = follower);
create policy "seguir: dono deixa" on public.follows for delete to authenticated using ((select auth.uid()) = follower);

drop policy if exists "curtidas: só o dono"       on public.review_likes;
create policy "curtidas: só o dono" on public.review_likes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- =====================================================================
-- Cria o perfil automaticamente quando alguém se cadastra
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  display text := left(coalesce(new.raw_user_meta_data ->> 'name', ''), 40);
begin
  if wanted !~ '^[a-z0-9_.]{3,20}$' then
    wanted := null;
  end if;
  begin
    insert into public.profiles (id, name, username)
    values (new.id, display, wanted)
    on conflict (id) do nothing;
  exception when unique_violation then
    -- O @ foi pego por outra pessoa no mesmo instante: cria sem @ (dá para escolher outro no perfil)
    insert into public.profiles (id, name)
    values (new.id, display)
    on conflict (id) do nothing;
  end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- Fotos de perfil e banners (Storage)
-- Banners podem ser GIF animado (até 5 MB). Bucket público para leitura; cada pessoa só mexe na própria pasta (<id da conta>/...).
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-images', 'profile-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "imagens: dono lê a pasta"    on storage.objects;
drop policy if exists "imagens: dono envia"         on storage.objects;
drop policy if exists "imagens: dono apaga"         on storage.objects;
create policy "imagens: dono lê a pasta" on storage.objects for select to authenticated
  using (bucket_id = 'profile-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "imagens: dono envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "imagens: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'profile-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =====================================================================
-- Feed de fotos
-- A foto vai primeiro para um bucket PRIVADO ("post-pending"). A função "moderate-post"
-- (supabase/functions/moderate-post) analisa com IA: se for imprópria, apaga; se estiver ok,
-- move para o bucket público ("post-images") e marca o post como aprovado.
-- Assim nenhuma foto imprópria fica visível, nem por um segundo.
-- =====================================================================
create table if not exists public.posts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  caption       text not null default '' check (char_length(caption) <= 500),
  pending_path  text,                                   -- caminho no bucket privado enquanto é analisada
  image_url     text,                                   -- link público, só depois de aprovada
  status        text not null default 'pending' check (status in ('pending', 'approved')),
  report_count  integer not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists posts_feed_idx on public.posts (status, created_at desc);
create index if not exists posts_user_idx on public.posts (user_id, created_at desc);

create table if not exists public.post_reports (
  post_id     uuid not null references public.posts (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (post_id, user_id)
);

alter table public.posts        enable row level security;
alter table public.post_reports enable row level security;

-- Todo mundo vê posts aprovados com menos de 3 denúncias; o dono vê os próprios (inclusive "em análise")
drop policy if exists "posts: leitura"     on public.posts;
drop policy if exists "posts: dono cria"   on public.posts;
drop policy if exists "posts: dono apaga"  on public.posts;
create policy "posts: leitura" on public.posts for select
  using ((status = 'approved' and report_count < 3) or (select auth.uid()) = user_id);
-- Só dá para criar como "pending" e sem imagem pública: quem aprova é a função de moderação
create policy "posts: dono cria" on public.posts for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'pending' and image_url is null and report_count = 0);
create policy "posts: dono apaga" on public.posts for delete to authenticated
  using ((select auth.uid()) = user_id);
-- (sem política de update: ninguém altera status/denúncias pelo site)

drop policy if exists "denúncias: dono cria" on public.post_reports;
drop policy if exists "denúncias: dono lê"   on public.post_reports;
create policy "denúncias: dono cria" on public.post_reports for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "denúncias: dono lê" on public.post_reports for select to authenticated
  using ((select auth.uid()) = user_id);

-- Cada denúncia soma 1; com 3 o post some do feed (continua no banco para revisão)
create or replace function public.count_post_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.posts set report_count = report_count + 1 where id = new.post_id;
  return new;
end;
$$;

drop trigger if exists on_post_reported on public.post_reports;
create trigger on_post_reported
  after insert on public.post_reports
  for each row execute function public.count_post_report();

-- Buckets: "post-pending" é privado (só o dono envia); "post-images" é público (só a função escreve)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-pending', 'post-pending', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "posts: dono envia para análise" on storage.objects;
drop policy if exists "posts: dono apaga a foto"       on storage.objects;
drop policy if exists "posts: dono lê as fotos"        on storage.objects;
create policy "posts: dono envia para análise" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-pending' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "posts: dono apaga a foto" on storage.objects for delete to authenticated
  using (bucket_id in ('post-pending', 'post-images') and (storage.foldername(name))[1] = (select auth.uid())::text);
-- (apagar pelo app também exige poder "ler" o arquivo)
create policy "posts: dono lê as fotos" on storage.objects for select to authenticated
  using (bucket_id in ('post-pending', 'post-images') and (storage.foldername(name))[1] = (select auth.uid())::text);
