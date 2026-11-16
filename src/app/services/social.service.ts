import { Injectable, Optional } from '@angular/core';
import { BehaviorSubject, Observable, map } from 'rxjs';
import { FeedItem, Friend, SharedProfile } from '../models/social.model';
import { isObject, loadJson, saveJson } from './storage';
import { SupabaseService } from './supabase.service';

const FRIENDS_KEY = 'marcador:amigos:v1';
const LIKES_KEY = 'marcador:curtidas-resenhas:v1';

/**
 * Amigos seguidos e curtidas em resenhas.
 * Sem conta: cada amigo é uma "foto" do perfil no momento em que compartilhou o link.
 * Com conta (Supabase): seguir fica salvo na nuvem e os perfis são recarregados com `refresh()`.
 */
@Injectable({ providedIn: 'root' })
export class SocialService {
  private readonly friends = new BehaviorSubject<Friend[]>(loadJson<Friend[]>(FRIENDS_KEY, []));
  private readonly likes = new BehaviorSubject<Set<string>>(new Set(loadJson<string[]>(LIKES_KEY, [])));

  readonly friends$: Observable<Friend[]> = this.friends.pipe(
    map((fs) => [...fs].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))),
  );

  readonly likes$ = this.likes.asObservable();

  /** Atividade de todos os amigos, mais recente primeiro. */
  readonly feed$: Observable<FeedItem[]> = this.friends.pipe(
    map((fs) =>
      fs
        .flatMap((f) => f.entries.map((entry) => ({ friendId: f.id, friendName: f.name, entry })))
        .sort((a, b) => b.entry.updatedAt.localeCompare(a.entry.updatedAt)),
    ),
  );

  constructor(@Optional() private cloud?: SupabaseService) {}

  /** Recarrega da nuvem os perfis e leituras de quem você segue. */
  async refresh(): Promise<void> {
    if (!this.cloud?.userId) return;
    try {
      const ids = await this.cloud.followingIds();
      const profiles = await this.cloud.fetchProfiles(ids);
      const followedAt = new Map(this.friends.value.map((f) => [f.id, f.followedAt]));
      this.commitFriends(profiles.map((p) => ({ ...p, followedAt: followedAt.get(p.id) ?? new Date().toISOString() })));
    } catch (e) {
      console.warn('[Bookverse] Não foi possível carregar os amigos:', e);
    }
  }

  friend$(id: string): Observable<Friend | undefined> {
    return this.friends.pipe(map((fs) => fs.find((f) => f.id === id)));
  }

  /** O que os amigos registraram sobre um livro específico. */
  activityFor$(bookId: string): Observable<FeedItem[]> {
    return this.feed$.pipe(map((items) => items.filter((i) => i.entry.book.id === bookId)));
  }

  all(): Friend[] {
    return this.friends.value;
  }

  likedReviews(): string[] {
    return [...this.likes.value];
  }

  isFollowing(id: string): boolean {
    return this.friends.value.some((f) => f.id === id);
  }

  /** Segue (ou atualiza) um amigo a partir de um perfil compartilhado. */
  follow(profile: SharedProfile): void {
    const current = this.friends.value.find((f) => f.id === profile.id);
    const friend: Friend = { ...profile, followedAt: current?.followedAt ?? new Date().toISOString() };
    this.commitFriends([...this.friends.value.filter((f) => f.id !== profile.id), friend]);
    this.cloud?.follow(profile.id);
  }

  unfollow(id: string): void {
    this.commitFriends(this.friends.value.filter((f) => f.id !== id));
    this.cloud?.unfollow(id);
  }

  isReviewLiked(friendId: string, bookId: string): boolean {
    return this.likes.value.has(`${friendId}:${bookId}`);
  }

  toggleReviewLike(friendId: string, bookId: string): void {
    const key = `${friendId}:${bookId}`;
    const next = new Set(this.likes.value);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.likes.next(next);
    saveJson(LIKES_KEY, [...next]);
    this.cloud?.setReviewLike(friendId, bookId, next.has(key));
  }

  /** Substitui amigos e curtidas (sincronização com a nuvem / sair da conta; não grava de volta). */
  replaceAll(friends: Friend[], likes: string[]): void {
    this.commitFriends(friends);
    this.likes.next(new Set(likes));
    saveJson(LIKES_KEY, likes);
  }

  /** Restaura amigos e curtidas de um backup. */
  merge(friends: unknown, likes: unknown): number {
    let count = 0;
    if (Array.isArray(friends)) {
      const valid = friends.filter(
        (f): f is Friend =>
          isObject(f) && typeof f['id'] === 'string' && typeof f['name'] === 'string' && Array.isArray(f['entries']),
      );
      const byId = new Map(this.friends.value.map((f) => [f.id, f]));
      valid.forEach((f) => byId.set(f.id, f));
      this.commitFriends([...byId.values()]);
      valid.forEach((f) => this.cloud?.follow(f.id));
      count = valid.length;
    }
    if (Array.isArray(likes)) {
      const incoming = likes.filter((l): l is string => typeof l === 'string' && !this.likes.value.has(l));
      incoming.forEach((k) => this.cloud?.setReviewLike(k.slice(0, k.lastIndexOf(':')), k.slice(k.lastIndexOf(':') + 1), true));
      const next = new Set([...this.likes.value, ...incoming]);
      this.likes.next(next);
      saveJson(LIKES_KEY, [...next]);
    }
    return count;
  }

  private commitFriends(fs: Friend[]): void {
    this.friends.next(fs);
    saveJson(FRIENDS_KEY, fs);
  }
}
