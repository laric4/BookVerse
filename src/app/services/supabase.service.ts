import { Injectable, NgZone } from '@angular/core';
import { AuthError, SupabaseClient, User, createClient } from '@supabase/supabase-js';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';
import { Book, LibraryEntry } from '../models/book.model';
import { BookList } from '../models/list.model';
import { FriendEntry, PersonResult, Profile, SharedProfile } from '../models/social.model';

const BUCKET = 'profile-images';

export type SyncStatus = 'off' | 'syncing' | 'ok' | 'error';

interface ProfileRow {
  id: string;
  name: string;
  bio: string;
  avatar_url: string | null;
  banner_url: string | null;
  goals: Record<string, number>;
  favorites: Book[];
  username?: string | null;
  /** Cor do perfil (#rrggbb); coluna adicionada depois, pode não existir em bancos antigos */
  accent?: string | null;
  plain_name?: boolean;
  updated_at: string;
}

interface EntryRow {
  user_id: string;
  book_id: string;
  book: Book;
  status: LibraryEntry['status'];
  rating: number;
  liked: boolean;
  spice: number;
  review: string;
  date_read: string | null;
  added_at: string;
  updated_at: string;
}

interface ListRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  ranked: boolean;
  books: Book[];
  created_at: string;
  updated_at: string;
}

/** Datas do Postgres ("...+00:00", microssegundos) no mesmo formato que o app usa (toISOString). */
function iso(value: string): string {
  const d = new Date(value);
  return isNaN(d.getTime()) ? value : d.toISOString();
}

function entryFromRow(r: EntryRow): LibraryEntry {
  return {
    book: r.book,
    status: r.status,
    rating: Number(r.rating) || 0,
    liked: r.liked,
    spice: r.spice || 0,
    review: r.review ?? '',
    dateRead: r.date_read,
    addedAt: iso(r.added_at),
    updatedAt: iso(r.updated_at),
  };
}

function listFromRow(r: ListRow): BookList {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    ranked: r.ranked,
    books: r.books ?? [],
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  };
}

export interface RemoteData {
  profile: ProfileRow | null;
  entries: LibraryEntry[];
  lists: BookList[];
  likes: string[];
  follows: string[];
}

/**
 * Conexão com o Supabase: login e leitura/gravação dos dados na nuvem.
 * Se o environment não tiver URL/chave, tudo aqui vira "desligado" e o app usa só o navegador.
 */
function rank(p: { username?: string; name: string }, term: string): number {
  if (p.username === term) return 0;
  if (p.username?.startsWith(term)) return 1;
  if (p.name.toLowerCase().startsWith(term)) return 2;
  return 3;
}

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient | null;
  readonly user$ = new BehaviorSubject<User | null>(null);
  /** true depois que a sessão salva no navegador foi verificada. */
  readonly ready$ = new BehaviorSubject(false);
  readonly status$ = new BehaviorSubject<SyncStatus>('off');

  constructor(private zone: NgZone) {
    const { supabaseUrl, supabaseAnonKey } = environment;
    this.client =
      supabaseUrl && supabaseAnonKey
        ? createClient(supabaseUrl, supabaseAnonKey, {
            auth: {
              persistSession: true,
              autoRefreshToken: true,
              detectSessionInUrl: true,
              // O lock padrão (navigator.locks) trava com o zone.js do Angular
              lock: async (_name, _timeout, fn) => fn(),
            },
          })
        : null;

    if (!this.client) {
      this.ready$.next(true);
      return;
    }
    this.client.auth.onAuthStateChange((_event, session) => {
      this.zone.run(() => {
        const user = session?.user ?? null;
        if (user?.id !== this.user$.value?.id) this.user$.next(user);
        if (!this.ready$.value) this.ready$.next(true);
      });
    });
  }

  get enabled(): boolean {
    return !!this.client;
  }

  get userId(): string | null {
    return this.user$.value?.id ?? null;
  }

  // ---------------------------------------------------------------- login

  async signUp(email: string, password: string, name: string, username: string): Promise<{ error: AuthError | null; needsConfirmation: boolean }> {
    const { data, error } = await this.db.auth.signUp({
      email,
      password,
      options: { data: { name, username }, emailRedirectTo: location.origin + '/perfil' },
    });
    return { error, needsConfirmation: !error && !data.session };
  }

  async signIn(email: string, password: string): Promise<AuthError | null> {
    const { error } = await this.db.auth.signInWithPassword({ email, password });
    return error;
  }

  async sendMagicLink(email: string): Promise<AuthError | null> {
    const { error } = await this.db.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: location.origin + '/perfil' },
    });
    return error;
  }

  async signOut(): Promise<void> {
    await this.db.auth.signOut();
  }

  // ---------------------------------------------------------------- leitura

  async pullAll(userId: string): Promise<RemoteData> {
    const [profile, entries, lists, likes, follows] = await Promise.all([
      this.db.from('profiles').select('*').eq('id', userId).maybeSingle(),
      this.db.from('entries').select('*').eq('user_id', userId),
      this.db.from('lists').select('*').eq('user_id', userId),
      this.db.from('review_likes').select('author_id, book_id').eq('user_id', userId),
      this.db.from('follows').select('followee').eq('follower', userId),
    ]);
    const err = profile.error ?? entries.error ?? lists.error ?? likes.error ?? follows.error;
    if (err) throw err;
    return {
      profile: profile.data as ProfileRow | null,
      entries: (entries.data as EntryRow[]).map(entryFromRow),
      lists: (lists.data as ListRow[]).map(listFromRow),
      likes: (likes.data as { author_id: string; book_id: string }[]).map((l) => `${l.author_id}:${l.book_id}`),
      follows: (follows.data as { followee: string }[]).map((f) => f.followee),
    };
  }

  async followingIds(): Promise<string[]> {
    const uid = this.userId;
    if (!uid) return [];
    const { data, error } = await this.db.from('follows').select('followee').eq('follower', uid);
    if (error) throw error;
    return (data as { followee: string }[]).map((f) => f.followee);
  }

  /** Perfis e estantes de várias pessoas (amigos), no formato que as telas já usam. */
  async fetchProfiles(ids: string[]): Promise<SharedProfile[]> {
    if (!ids.length) return [];
    const [profiles, entries] = await Promise.all([
      // "*" para não quebrar se o banco ainda não tiver alguma coluna nova
      this.db.from('profiles').select('*').in('id', ids),
      this.db
        .from('entries')
        .select('user_id, book, status, rating, liked, spice, review, date_read, updated_at')
        .in('user_id', ids)
        .order('updated_at', { ascending: false })
        .limit(3000),
    ]);
    if (profiles.error) throw profiles.error;
    if (entries.error) throw entries.error;
    const rows = entries.data as Pick<EntryRow, 'user_id' | 'book' | 'status' | 'rating' | 'liked' | 'spice' | 'review' | 'date_read' | 'updated_at'>[];
    return (profiles.data as ProfileRow[]).map((p) => ({
      id: p.id,
      name: p.name || (p.username ? '@' + p.username : 'Leitor anônimo'),
      username: p.username ?? undefined,
      bio: p.bio,
      avatar: p.avatar_url ?? undefined,
      banner: p.banner_url ?? undefined,
      accent: p.accent ?? undefined,
      plainName: !!p.plain_name,
      sharedAt: iso(p.updated_at),
      entries: rows
        .filter((r) => r.user_id === p.id)
        .map(
          (r): FriendEntry => ({
            book: r.book,
            status: r.status,
            rating: Number(r.rating) || 0,
            liked: r.liked,
            spice: r.spice || 0,
            review: r.review ?? '',
            dateRead: r.date_read,
            updatedAt: iso(r.updated_at),
          }),
        ),
    }));
  }

  /** Procura pessoas pelo @ ou pelo nome (não inclui você). */
  async searchPeople(query: string): Promise<PersonResult[]> {
    // Só caracteres seguros para o filtro da API (vírgulas, parênteses e % quebrariam a consulta)
    const term = query.trim().replace(/^@+/, '').replace(/[^\p{L}\p{N} _.'-]/gu, '').slice(0, 40);
    if (term.length < 2) return [];
    let req = this.db
      .from('profiles')
      .select('id, name, username, bio, avatar_url')
      .or(`username.ilike."%${term.toLowerCase()}%",name.ilike."%${term}%"`)
      .limit(20);
    if (this.userId) req = req.neq('id', this.userId);
    const { data, error } = await req;
    if (error) throw error;
    const lower = term.toLowerCase();
    return (data as Pick<ProfileRow, 'id' | 'name' | 'username' | 'bio' | 'avatar_url'>[])
      .map((p) => ({
        id: p.id,
        name: p.name || (p.username ? '@' + p.username : 'Leitor anônimo'),
        username: p.username ?? undefined,
        bio: p.bio,
        avatar: p.avatar_url ?? undefined,
      }))
      // Quem tem o @ exatamente igual ou começando pelo termo aparece primeiro
      .sort((a, b) => rank(a, lower) - rank(b, lower) || a.name.localeCompare(b.name, 'pt-BR'));
  }

  /** true se ninguém usa esse @ ainda. */
  async usernameAvailable(username: string): Promise<boolean> {
    const { data, error } = await this.db.from('profiles').select('id').eq('username', username).maybeSingle();
    if (error) throw error;
    return !data || (data as { id: string }).id === this.userId;
  }

  /** Grava o seu @. 'taken' = outra pessoa já usa. */
  async setUsername(username: string | null): Promise<'ok' | 'taken' | 'error'> {
    const uid = this.userId;
    if (!uid) return 'error';
    const { error } = await this.db.from('profiles').update({ username }).eq('id', uid);
    if (!error) return 'ok';
    console.warn('[Bookverse] Falha ao salvar o nome de usuário:', error);
    return error.code === '23505' ? 'taken' : 'error';
  }

  // ---------------------------------------------------------------- escrita
  // Gravações são "dispare e esqueça": o app já mudou na tela; aqui só espelhamos na nuvem.

  saveEntry(e: LibraryEntry): void {
    const uid = this.userId;
    if (!uid) return;
    const row: EntryRow = {
      user_id: uid,
      book_id: e.book.id,
      book: e.book,
      status: e.status,
      rating: e.rating,
      liked: e.liked,
      spice: e.spice ?? 0,
      review: e.review,
      date_read: e.dateRead,
      added_at: e.addedAt,
      updated_at: e.updatedAt,
    };
    this.run(this.db.from('entries').upsert(row));
  }

  saveEntries(entries: LibraryEntry[]): void {
    entries.forEach((e) => this.saveEntry(e));
  }

  deleteEntry(bookId: string): void {
    const uid = this.userId;
    if (uid) this.run(this.db.from('entries').delete().eq('user_id', uid).eq('book_id', bookId));
  }

  saveList(l: BookList): void {
    const uid = this.userId;
    if (!uid) return;
    const row: ListRow = {
      id: l.id,
      user_id: uid,
      name: l.name,
      description: l.description,
      ranked: l.ranked,
      books: l.books,
      created_at: l.createdAt,
      updated_at: l.updatedAt,
    };
    this.run(this.db.from('lists').upsert(row));
  }

  deleteList(id: string): void {
    const uid = this.userId;
    if (uid) this.run(this.db.from('lists').delete().eq('user_id', uid).eq('id', id));
  }

  saveProfile(p: Profile): void {
    const uid = this.userId;
    if (!uid) return;
    const row: Partial<ProfileRow> = {
      id: uid,
      name: p.name.slice(0, 40),
      bio: p.bio.slice(0, 300),
      goals: p.goals,
      favorites: p.favorites ?? [],
      updated_at: new Date().toISOString(),
    };
    // Imagens só vão para o banco quando já estão no Storage (link http)
    if (!p.avatar || p.avatar.startsWith('http')) row.avatar_url = p.avatar ?? null;
    if (!p.banner || p.banner.startsWith('http')) row.banner_url = p.banner ?? null;
    row.accent = p.accent ?? null;
    row.plain_name = !!p.plainName;
    // Se o banco ainda não tem as colunas novas (schema.sql antigo), salva o resto mesmo assim
    const save = async () => {
      const res = await this.db.from('profiles').upsert(row);
      if (res.error && /accent|plain_name/i.test(res.error.message)) {
        const { accent: _a, plain_name: _p, ...rest } = row;
        return this.db.from('profiles').upsert(rest);
      }
      return res;
    };
    this.run(save());
  }

  /** Envia a imagem (data URL) para o Storage e devolve o link público. */
  async uploadImage(kind: 'avatar' | 'banner', dataUrl: string, previousUrl?: string): Promise<string> {
    const uid = this.userId;
    if (!uid) throw new Error('not signed in');
    const blob = await (await fetch(dataUrl)).blob();
    const type = /^data:(image\/(?:jpeg|png|webp|gif))/.exec(dataUrl)?.[1] ?? 'image/jpeg';
    const ext = type === 'image/jpeg' ? 'jpg' : type.split('/')[1];
    const path = `${uid}/${kind}-${Date.now()}.${ext}`;
    const { error } = await this.db.storage.from(BUCKET).upload(path, blob, { contentType: type, cacheControl: '31536000' });
    if (error) throw error;
    this.removeImage(previousUrl);
    return this.db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  /** Apaga do Storage uma imagem antiga deste usuário (ignora links de fora). */
  removeImage(url?: string): void {
    const uid = this.userId;
    const marker = `/object/public/${BUCKET}/`;
    if (!uid || !url?.includes(marker)) return;
    const path = decodeURIComponent(url.split(marker)[1].split('?')[0]);
    if (path.startsWith(uid + '/')) this.run(this.db.storage.from(BUCKET).remove([path]));
  }

  follow(id: string): void {
    if (this.userId && id !== this.userId) this.run(this.db.from('follows').upsert({ follower: this.userId, followee: id }), true);
  }

  unfollow(id: string): void {
    if (this.userId) this.run(this.db.from('follows').delete().eq('follower', this.userId).eq('followee', id));
  }

  setReviewLike(authorId: string, bookId: string, liked: boolean): void {
    const uid = this.userId;
    if (!uid) return;
    this.run(
      liked
        ? this.db.from('review_likes').upsert({ user_id: uid, author_id: authorId, book_id: bookId })
        : this.db.from('review_likes').delete().eq('user_id', uid).eq('author_id', authorId).eq('book_id', bookId),
    );
  }

  // ----------------------------------------------------------------

  private get db(): SupabaseClient {
    if (!this.client) throw new Error('Supabase não configurado (src/environments/environment.ts)');
    return this.client;
  }

  private pending = 0;

  /** Executa uma gravação e atualiza o indicador de sincronização. `quiet` ignora erros esperados. */
  private run(op: PromiseLike<{ error: unknown }>, quiet = false): void {
    this.pending++;
    this.status$.next('syncing');
    Promise.resolve(op).then(
      ({ error }) => this.done(error && !quiet ? error : null),
      (error: unknown) => this.done(quiet ? null : error),
    );
  }

  private done(error: unknown): void {
    this.pending--;
    if (error) {
      console.warn('[Bookverse] Falha ao salvar na nuvem:', error);
      this.status$.next('error');
    } else if (this.pending === 0 && this.status$.value !== 'error') {
      this.status$.next('ok');
    }
  }

  /** Usado pela sincronização para marcar início/fim de um carregamento completo. */
  setStatus(s: SyncStatus): void {
    this.status$.next(s);
  }
}
