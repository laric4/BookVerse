import { Injectable } from '@angular/core';
import { User } from '@supabase/supabase-js';
import { distinctUntilChanged, map, skip } from 'rxjs';
import { LibraryEntry } from '../models/book.model';
import { BookList } from '../models/list.model';
import { Profile } from '../models/social.model';
import { LibraryService } from './library.service';
import { ListsService } from './lists.service';
import { ProfileService } from './profile.service';
import { SocialService } from './social.service';
import { loadJson, saveJson } from './storage';
import { SupabaseService } from './supabase.service';

/** De qual conta são os dados guardados neste navegador (null = visitante, sem conta). */
const OWNER_KEY = 'marcador:dono';

const newer = (a: { updatedAt: string }, b: { updatedAt: string }) => a.updatedAt > b.updatedAt;

/**
 * Liga o app à nuvem:
 *  - ao entrar: baixa tudo, mistura com o que já estava no navegador (o mais recente vence)
 *    e envia para a nuvem o que só existia aqui. Assim, quem já usava o site sem conta não perde nada;
 *  - ao sair: apaga os dados deste navegador (para a próxima pessoa não ver os seus).
 */
@Injectable({ providedIn: 'root' })
export class SyncService {
  private started = false;

  constructor(
    private cloud: SupabaseService,
    private library: LibraryService,
    private lists: ListsService,
    private profile: ProfileService,
    private social: SocialService,
  ) {}

  start(): void {
    if (this.started || !this.cloud.enabled) return;
    this.started = true;

    this.cloud.user$
      .pipe(
        map((u) => u?.id ?? null),
        distinctUntilChanged(),
      )
      .subscribe((id) => {
        const user = this.cloud.user$.value;
        if (id && user) void this.onSignIn(user);
      });

    // Saída da conta (não dispara no carregamento inicial)
    this.cloud.user$
      .pipe(
        map((u) => u?.id ?? null),
        distinctUntilChanged(),
        skip(1),
      )
      .subscribe((id) => {
        if (!id) this.clearLocal();
      });

    // Sessão expirada/encerrada em outra aba enquanto o site estava fechado
    this.cloud.ready$.subscribe((ready) => {
      if (ready && !this.cloud.user$.value && loadJson<string | null>(OWNER_KEY, null)) this.clearLocal();
    });
  }

  private async onSignIn(user: User): Promise<void> {
    const owner = loadJson<string | null>(OWNER_KEY, null);
    // Dados de outra conta neste navegador: descarta antes de baixar os seus
    if (owner && owner !== user.id) this.clearLocal();

    this.cloud.setStatus('syncing');
    try {
      const remote = await this.cloud.pullAll(user.id);
      this.mergeEntries(remote.entries);
      this.mergeLists(remote.lists);
      await this.mergeProfile(user, remote.profile);
      this.mergeSocial(remote.likes, remote.follows);
      saveJson(OWNER_KEY, user.id);
      await this.social.refresh();
      this.cloud.setStatus('ok');
    } catch (e) {
      console.warn('[Bookverse] Falha ao sincronizar com a nuvem:', e);
      this.cloud.setStatus('error');
    }
  }

  private mergeEntries(remote: LibraryEntry[]): void {
    const byId = new Map(remote.map((e) => [e.book.id, e]));
    const toPush: LibraryEntry[] = [];
    this.library.all().forEach((local) => {
      const r = byId.get(local.book.id);
      if (!r || newer(local, r)) {
        byId.set(local.book.id, local);
        toPush.push(local);
      }
    });
    this.library.replaceAll([...byId.values()]);
    this.cloud.saveEntries(toPush);
  }

  private mergeLists(remote: BookList[]): void {
    const byId = new Map(remote.map((l) => [l.id, l]));
    this.lists.all().forEach((local) => {
      const r = byId.get(local.id);
      if (!r || newer(local, r)) {
        byId.set(local.id, local);
        this.cloud.saveList(local);
      }
    });
    this.lists.replaceAll([...byId.values()]);
  }

  private async mergeProfile(user: User, remote: Awaited<ReturnType<SupabaseService['pullAll']>>['profile']): Promise<void> {
    const local = this.profile.value;
    const metaName = typeof user.user_metadata?.['name'] === 'string' ? (user.user_metadata['name'] as string) : '';
    const merged: Profile = {
      id: user.id,
      name: remote?.name || local.name || metaName,
      bio: remote?.bio || local.bio,
      goals: { ...local.goals, ...(remote?.goals ?? {}) },
      favorites: remote?.favorites?.length ? remote.favorites : local.favorites ?? [],
    };
    // O @ só existe na nuvem (é lá que se garante que ninguém repete)
    if (remote?.username) merged.username = remote.username;
    const plainName = remote?.plain_name ?? local.plainName;
    if (plainName) merged.plainName = true;
    const accent = remote?.accent || local.accent;
    if (accent) merged.accent = accent;

    // Imagem: a da nuvem vence; se só existir no navegador, envia para o Storage
    for (const kind of ['avatar', 'banner'] as const) {
      const remoteUrl = kind === 'avatar' ? remote?.avatar_url : remote?.banner_url;
      const localImg = local[kind];
      if (remoteUrl) merged[kind] = remoteUrl;
      else if (localImg?.startsWith('data:')) {
        try {
          merged[kind] = await this.cloud.uploadImage(kind, localImg);
        } catch {
          merged[kind] = localImg;
        }
      } else if (localImg) merged[kind] = localImg;
    }

    this.profile.replace(merged);
    const changed =
      !remote ||
      remote.name !== merged.name ||
      remote.bio !== merged.bio ||
      JSON.stringify(remote.goals) !== JSON.stringify(merged.goals) ||
      JSON.stringify(remote.favorites) !== JSON.stringify(merged.favorites) ||
      (remote.avatar_url ?? undefined) !== merged.avatar ||
      (remote.banner_url ?? undefined) !== merged.banner ||
      (remote.accent ?? undefined) !== merged.accent ||
      ('plain_name' in remote && !!remote.plain_name !== !!merged.plainName);
    if (changed) this.cloud.saveProfile(merged);
  }

  private mergeSocial(remoteLikes: string[], remoteFollows: string[]): void {
    const likes = new Set(remoteLikes);
    this.social.likedReviews().forEach((k) => {
      if (likes.has(k)) return;
      likes.add(k);
      const i = k.lastIndexOf(':');
      this.cloud.setReviewLike(k.slice(0, i), k.slice(i + 1), true);
    });
    // Amigos seguidos sem conta: tenta seguir de verdade (só funciona se a pessoa também tiver conta)
    this.social.all().forEach((f) => {
      if (!remoteFollows.includes(f.id)) this.cloud.follow(f.id);
    });
    this.social.replaceAll(this.social.all(), [...likes]);
  }

  private clearLocal(): void {
    this.library.replaceAll([]);
    this.lists.replaceAll([]);
    this.profile.reset();
    this.social.replaceAll([], []);
    saveJson(OWNER_KEY, null);
  }
}
