import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Book } from '../models/book.model';
import { MAX_FAVORITES, Profile } from '../models/social.model';
import { isObject, loadJson, saveJson, uid } from './storage';

const KEY = 'marcador:perfil:v1';

function isImage(v: unknown): v is string {
  return typeof v === 'string' && v.startsWith('data:image/');
}

function isBook(v: unknown): v is Book {
  return isObject(v) && typeof v['id'] === 'string' && typeof v['title'] === 'string' && Array.isArray(v['authors']);
}

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly state = new BehaviorSubject<Profile>(this.load());
  readonly profile$ = this.state.asObservable();

  get value(): Profile {
    return this.state.value;
  }

  update(patch: Partial<Pick<Profile, 'name' | 'bio'>>): void {
    this.commit({ ...this.state.value, ...patch });
  }

  /** Foto de perfil ou banner; `null` remove. */
  setImage(kind: 'avatar' | 'banner', dataUrl: string | null): void {
    const next = { ...this.state.value };
    if (dataUrl) next[kind] = dataUrl;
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
      id: data['id'],
      name: typeof data['name'] === 'string' ? data['name'] : '',
      bio: typeof data['bio'] === 'string' ? data['bio'] : '',
      goals,
    };
    if (isImage(data['avatar'])) p.avatar = data['avatar'];
    if (isImage(data['banner'])) p.banner = data['banner'];
    if (Array.isArray(data['favorites'])) p.favorites = data['favorites'].filter(isBook).slice(0, MAX_FAVORITES);
    this.commit(p);
    return true;
  }

  private commit(p: Profile): void {
    this.state.next(p);
    saveJson(KEY, p);
  }

  private load(): Profile {
    const stored = loadJson<Profile | null>(KEY, null);
    if (stored?.id) return { ...stored, goals: stored.goals ?? {} };
    const fresh: Profile = { id: uid(), name: '', bio: '', goals: {} };
    saveJson(KEY, fresh);
    return fresh;
  }
}
