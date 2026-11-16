import { Injectable, Optional } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Book } from '../models/book.model';
import { MAX_FAVORITES, Profile, USERNAME_PATTERN, normalizeUsername } from '../models/social.model';
import { isObject, loadJson, saveJson, uid } from './storage';
import { SupabaseService } from './supabase.service';

const KEY = 'marcador:perfil:v1';

function isImage(v: unknown): v is string {
  return typeof v === 'string' && (v.startsWith('data:image/') || v.startsWith('https://'));
}

export function isColor(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
}

function isBook(v: unknown): v is Book {
  return isObject(v) && typeof v['id'] === 'string' && typeof v['title'] === 'string' && Array.isArray(v['authors']);
}

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly state = new BehaviorSubject<Profile>(this.load());
  readonly profile$ = this.state.asObservable();

  constructor(@Optional() private cloud?: SupabaseService) {}

  get value(): Profile {
    return this.state.value;
  }

  update(patch: Partial<Pick<Profile, 'name' | 'bio' | 'plainName'>>): void {
    const next = { ...this.state.value, ...patch };
    if (!next.plainName) delete next.plainName;
    this.commit(next);
  }

  /**
   * Troca o @ (precisa de conta). Retorna a chave de erro do dicionário, ou '' se deu certo.
   */
  async setUsername(raw: string): Promise<string> {
    const username = normalizeUsername(raw);
    if (username === (this.state.value.username ?? '')) return '';
    if (!this.cloud?.userId) return 'username.needAccount';
    if (!USERNAME_PATTERN.test(username)) return 'username.invalid';
    const result = await this.cloud.setUsername(username);
    if (result === 'taken') return 'username.taken';
    if (result === 'error') return 'username.error';
    this.commit({ ...this.state.value, username }, false);
    return '';
  }

  /** Cor da página de perfil; `null` volta para a cor padrão do site. */
  setAccent(color: string | null): void {
    const next = { ...this.state.value };
    if (color && isColor(color)) next.accent = color.toLowerCase();
    else delete next.accent;
    this.commit(next);
  }

  /**
   * Foto de perfil ou banner; `null` remove.
   * Com conta, a imagem vai para o Storage do Supabase e o perfil guarda só o link.
   */
  async setImage(kind: 'avatar' | 'banner', dataUrl: string | null): Promise<void> {
    const previous = this.state.value[kind];
    let value = dataUrl;
    if (dataUrl && this.cloud?.userId) value = await this.cloud.uploadImage(kind, dataUrl, previous);
    else if (!dataUrl) this.cloud?.removeImage(previous);

    const next = { ...this.state.value };
    if (value) next[kind] = value;
    else delete next[kind];
    this.commit(next);
  }

  /** Adiciona ou tira um livro dos favoritos. */
  toggleFavorite(book: Book): void {
    const favs = this.state.value.favorites ?? [];
    if (favs.some((b) => b.id === book.id)) {
      this.commit({ ...this.state.value, favorites: favs.filter((b) => b.id !== book.id) });
    } else if (favs.length < MAX_FAVORITES) {
      this.commit({ ...this.state.value, favorites: [...favs, book] });
    }
  }

  moveFavorite(index: number, delta: number): void {
    const favs = [...(this.state.value.favorites ?? [])];
    const to = index + delta;
    if (to < 0 || to >= favs.length) return;
    [favs[index], favs[to]] = [favs[to], favs[index]];
    this.commit({ ...this.state.value, favorites: favs });
  }

  /** Define a meta de um ano; 0 remove a meta. */
  setGoal(year: number, target: number): void {
    const goals = { ...this.state.value.goals };
    if (target > 0) goals[String(year)] = Math.min(999, Math.floor(target));
    else delete goals[String(year)];
    this.commit({ ...this.state.value, goals });
  }

  /** Restaura um perfil vindo de backup (mantém o id, para os amigos continuarem reconhecendo). */
  restore(data: unknown): boolean {
    if (!isObject(data) || typeof data['id'] !== 'string') return false;
    const goals = isObject(data['goals']) ? (data['goals'] as Record<string, number>) : {};
    const p: Profile = {
      // Com conta, o id é sempre o da conta (é por ele que os amigos te encontram)
      id: this.cloud?.userId ?? data['id'],
      name: typeof data['name'] === 'string' ? data['name'] : '',
      bio: typeof data['bio'] === 'string' ? data['bio'] : '',
      goals,
    };
    if (isImage(data['avatar'])) p.avatar = data['avatar'];
    if (isImage(data['banner'])) p.banner = data['banner'];
    if (isColor(data['accent'])) p.accent = data['accent'];
    if (data['plainName'] === true) p.plainName = true;
    if (typeof data['username'] === 'string' && USERNAME_PATTERN.test(data['username'])) p.username = data['username'];
    if (Array.isArray(data['favorites'])) p.favorites = data['favorites'].filter(isBook).slice(0, MAX_FAVORITES);
    this.commit(p);
    return true;
  }

  /** Substitui o perfil (usado pela sincronização com a nuvem; não grava de volta). */
  replace(p: Profile): void {
    this.commit(p, false);
  }

  /** Volta a um perfil vazio (ao sair da conta). */
  reset(): void {
    this.commit({ id: uid(), name: '', bio: '', goals: {} }, false);
  }

  private commit(p: Profile, push = true): void {
    this.state.next(p);
    saveJson(KEY, p);
    if (push) this.cloud?.saveProfile(p);
  }

  private load(): Profile {
    const stored = loadJson<Profile | null>(KEY, null);
    if (stored?.id) return { ...stored, goals: stored.goals ?? {} };
    const fresh: Profile = { id: uid(), name: '', bio: '', goals: {} };
    saveJson(KEY, fresh);
    return fresh;
  }
}
