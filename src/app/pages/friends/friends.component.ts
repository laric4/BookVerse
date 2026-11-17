import { Component, ChangeDetectionStrategy } from '@angular/core';
import { FormControl } from '@angular/forms';
import { Observable, catchError, debounceTime, distinctUntilChanged, from, map, of, startWith, switchMap } from 'rxjs';
import { PersonResult, initials } from '../../models/social.model';
import { ProfileService } from '../../services/profile.service';
import { SocialService } from '../../services/social.service';
import { SupabaseService } from '../../services/supabase.service';
import { I18nService } from '../../i18n/i18n.service';
import { ConfirmService } from '../../shared/confirm-dialog/confirm.service';

interface SearchView {
  /** Termo curto demais: não mostra nada */
  idle: boolean;
  loading: boolean;
  error: boolean;
  people: PersonResult[];
}

@Component({
    selector: 'app-friends',
    templateUrl: './friends.component.html',
    styleUrls: ['./friends.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class FriendsComponent {
  readonly initials = initials;
  readonly profile$ = this.profile.profile$;
  readonly friends$ = this.social.friends$;
  readonly feed$ = this.social.feed$.pipe(map((items) => items.slice(0, 40)));

  readonly search = new FormControl('', { nonNullable: true });
  /** Quem está sendo seguido agora (mostra "…" no botão) */
  busyId = '';

  /** Procura pessoas pelo @ ou pelo nome enquanto digita. */
  readonly results$: Observable<SearchView> = this.search.valueChanges.pipe(
    map((q) => q.trim()),
    debounceTime(300),
    distinctUntilChanged(),
    switchMap((q): Observable<SearchView> => {
      if (q.replace(/^@+/, '').length < 2) return of({ idle: true, loading: false, error: false, people: [] });
      return from(this.cloud.searchPeople(q)).pipe(
        map((people): SearchView => ({ idle: false, loading: false, error: false, people })),
        catchError(() => of<SearchView>({ idle: false, loading: false, error: true, people: [] })),
        startWith<SearchView>({ idle: false, loading: true, error: false, people: [] }),
      );
    }),
    startWith<SearchView>({ idle: true, loading: false, error: false, people: [] }),
  );

  constructor(
    private profile: ProfileService,
    private social: SocialService,
    readonly cloud: SupabaseService,
    private confirm: ConfirmService,
    private i18n: I18nService,
  ) {
    // Com conta, traz as leituras mais recentes de quem você segue
    void this.social.refresh();
  }

  isFollowing(id: string): boolean {
    return this.social.isFollowing(id);
  }

  /** Segue alguém da busca: carrega a estante da pessoa e já mostra no feed. */
  async follow(person: PersonResult): Promise<void> {
    this.busyId = person.id;
    try {
      const [profile] = await this.cloud.fetchProfiles([person.id]);
      if (profile) this.social.follow(profile);
    } catch (e) {
      console.warn('[Bookverse] Não foi possível seguir:', e);
    } finally {
      this.busyId = '';
    }
  }

  async unfollow(person: PersonResult): Promise<void> {
    const ok = await this.confirm.ask({
      title: this.i18n.t('friend.confirmUnfollow', { name: person.name }),
      message: this.i18n.t('friend.unfollowMsg'),
      confirmText: this.i18n.t('friend.unfollow'),
      cancelText: this.i18n.t('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    this.social.unfollow(person.id);
  }
}
