import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, catchError, combineLatest, distinctUntilChanged, from, map, of, startWith, switchMap } from 'rxjs';
import { I18nService } from '../../i18n/i18n.service';
import { Post } from '../../models/post.model';
import { FeedItem, SharedProfile, initials } from '../../models/social.model';
import { FeedService } from '../../services/feed.service';
import { LibraryService } from '../../services/library.service';
import { ProfileService } from '../../services/profile.service';
import { decodeProfile } from '../../services/share-codec';
import { SocialService } from '../../services/social.service';
import { SupabaseService } from '../../services/supabase.service';
import { ConfirmService } from '../../shared/confirm-dialog/confirm.service';

interface FriendView {
  loading: boolean;
  /** Chave de tradução do erro, ou '' */
  error: string;
  profile: SharedProfile | null;
  following: boolean;
  isMe: boolean;
  stats: { read: number; thisYear: number; reviews: number; liked: number };
  recent: FeedItem[];
  reviews: FeedItem[];
  /** Livros que os dois leram, para comparar gostos */
  inCommon: number;
}

const EMPTY_STATS = { read: 0, thisYear: 0, reviews: 0, liked: 0 };

/**
 * Perfil de um amigo. Funciona em dois modos:
 *  - /convite#codigo  → prévia de um link compartilhado (pode seguir dali)
 *  - /amigos/:id      → amigo já seguido, salvo localmente
 */
@Component({
    selector: 'app-friend',
    templateUrl: './friend.component.html',
    styleUrls: ['./friend.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class FriendComponent {
  readonly initials = initials;
  readonly mode = this.route.snapshot.data['mode'] as 'preview' | 'stored' | 'user';
  /** Página aberta por link (dá para seguir dali) */
  readonly preview = this.mode !== 'stored';

  private readonly profile$: Observable<{ loading: boolean; error: string; profile: SharedProfile | null }> =
    this.mode === 'user'
      ? this.route.paramMap.pipe(
          switchMap((p) =>
            from(this.cloud.enabled ? this.cloud.fetchProfiles([p.get('id') ?? '']) : Promise.resolve([])).pipe(
              map((list) => ({ loading: false, error: list[0] ? '' : 'friend.notFound', profile: list[0] ?? null })),
              catchError(() => of({ loading: false, error: 'friend.notFound', profile: null })),
              startWith({ loading: true, error: '', profile: null }),
            ),
          ),
        )
      : this.mode === 'preview'
      ? this.route.fragment.pipe(
          switchMap((code) =>
            !code
              ? of({ loading: false, error: 'friend.missingCode', profile: null })
              : from(decodeProfile(code)).pipe(
                  map((profile) => ({ loading: false, error: '', profile })),
                  catchError(() => of({ loading: false, error: 'friend.invalidLink', profile: null })),
                  startWith({ loading: true, error: '', profile: null }),
                ),
          ),
        )
      : this.route.paramMap.pipe(
          switchMap((p) => this.social.friend$(p.get('id') ?? '')),
          map((profile) => ({
            loading: false,
            error: profile ? '' : 'friend.notFollowing',
            profile: profile ?? null,
          })),
        );

  /** Só quem está logado pode seguir */
  readonly loggedIn$ = this.cloud.user$.pipe(map((u) => !!u));

  /** Foto do feed aberta em tamanho grande */
  openPost: Post | null = null;

  readonly vm$: Observable<FriendView> = combineLatest([
    this.profile$,
    this.social.friends$,
    this.library.map$,
  ]).pipe(
    map(([state, friends, myLibrary]) => {
      const p = state.profile;
      if (p) this.title.setTitle(`${p.name} · Bookverse`);
      const items: FeedItem[] = (p?.entries ?? [])
        .map((entry) => ({ friendId: p!.id, friendName: p!.name, entry }))
        .sort((a, b) => b.entry.updatedAt.localeCompare(a.entry.updatedAt));
      const read = items.filter((i) => i.entry.status === 'lido');
      const year = String(new Date().getFullYear());
      return {
        ...state,
        following: !!p && friends.some((f) => f.id === p.id),
        isMe: !!p && p.id === this.myProfile.value.id,
        stats: p
          ? {
              read: read.length,
              thisYear: read.filter((i) => i.entry.dateRead?.startsWith(year)).length,
              reviews: items.filter((i) => i.entry.review).length,
              liked: items.filter((i) => i.entry.liked).length,
            }
          : EMPTY_STATS,
        recent: read.slice(0, 12),
        reviews: items.filter((i) => i.entry.review).slice(0, 20),
        inCommon: read.filter((i) => myLibrary[i.entry.book.id]?.status === 'lido').length,
      };
    }),
  );

  /** Posts do feed desta pessoa (só perfis da nuvem). */
  readonly posts$: Observable<Post[] | null> = this.profile$.pipe(
    map((s) => s.profile?.id ?? ''),
    distinctUntilChanged(),
    switchMap((id) =>
      !id || !this.cloud.enabled
        ? of<Post[]>([])
        : from(this.feed.list({ onlyIds: [id] })).pipe(
            catchError(() => of<Post[]>([])),
            startWith(null),
          ),
    ),
  );

  constructor(
    private feed: FeedService,
    private route: ActivatedRoute,
    private router: Router,
    private title: Title,
    private social: SocialService,
    private library: LibraryService,
    private myProfile: ProfileService,
    private i18n: I18nService,
    private cloud: SupabaseService,
    private confirm: ConfirmService,
  ) {}

  follow(profile: SharedProfile): void {
    if (!this.cloud.user$.value) {
      this.router.navigate(['/entrar']);
      return;
    }
    this.social.follow(profile);
    if (this.preview) this.router.navigate(['/amigos', profile.id]);
  }

  async unfollow(profile: SharedProfile): Promise<void> {
    const ok = await this.confirm.ask({
      title: this.i18n.t('friend.confirmUnfollow', { name: profile.name }),
      message: this.i18n.t('friend.unfollowMsg'),
      confirmText: this.i18n.t('friend.unfollow'),
      cancelText: this.i18n.t('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    this.social.unfollow(profile.id);
    if (!this.preview) this.router.navigate(['/amigos']);
  }

  sharedAt(profile: SharedProfile): string {
    return this.i18n.date(profile.sharedAt, { day: 'numeric', month: 'long', year: 'numeric' });
  }
}
