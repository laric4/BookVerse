import { Component, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormControl } from '@angular/forms';
import { Subject, catchError, combineLatest, debounceTime, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { Book } from '../../models/book.model';
import { MAX_FAVORITES, initials } from '../../models/social.model';
import { LibraryService } from '../../services/library.service';
import { BookTitleService } from '../../services/book-title.service';
import { OpenLibraryService } from '../../services/open-library.service';
import { ProfileService } from '../../services/profile.service';
import { SupabaseService } from '../../services/supabase.service';
import { readGif, resizeImage } from '../../shared/image';
import { UsernameStatus, usernameStatus$ } from '../../shared/username-status';

@Component({
    selector: 'app-profile',
    templateUrl: './profile.component.html',
    styleUrls: ['./profile.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ProfileComponent {
  readonly initials = initials;
  readonly maxFavorites = MAX_FAVORITES;
  readonly libraryMap$ = this.library.map$;

  /** Cores prontas para a página de perfil (o seletor ao lado aceita qualquer outra). */
  readonly accents = ['#a3243f', '#d01f2f', '#d63a7a', '#7b3fc4', '#2f6fd6', '#1f8a8a', '#1f8a5c', '#c08a1e'];

  /** Modo de edição: aberto pelo menu da foto no canto (/perfil?editar=1) */
  editing = false;
  /** Caixa de configurações: aberta pelo mesmo menu (/perfil?config=1) */
  settingsOpen = false;
  pickingColor = false;
  readonly usernameTyped$ = new Subject<string>();
  usernameStatus: UsernameStatus = '';
  saving = false;
  /** Chave de tradução do erro ao salvar nome/@/bio */
  saveError = '';
  /** Chave de tradução do erro de imagem ('' = sem erro) */
  imageErrorKey = '';
  pickingFavorites = false;
  /** Qual imagem está sendo enviada para a nuvem */
  uploading: 'avatar' | 'banner' | null = null;
  readonly search = new FormControl('', { nonNullable: true });

  readonly vm$ = combineLatest([this.profile.profile$, this.library.entries$]).pipe(
    map(([profile, entries]) => {
      const year = String(new Date().getFullYear());
      const read = entries
        .filter((e) => e.status === 'lido')
        .sort((a, b) => (b.dateRead ?? '').localeCompare(a.dateRead ?? '') || b.updatedAt.localeCompare(a.updatedAt));
      return {
        profile,
        favorites: profile.favorites ?? [],
        read,
        stats: {
          read: read.length,
          thisYear: read.filter((e) => e.dateRead?.startsWith(year)).length,
          reviews: entries.filter((e) => e.review.trim()).length,
        },
      };
    }),
  );

  /** Busca primeiro na estante do usuário; com 2+ letras, completa com a Open Library. */
  readonly results$ = this.search.valueChanges.pipe(
    debounceTime(350),
    map((q) => q.trim()),
    distinctUntilChanged(),
    switchMap((q) => {
      const own = this.ownMatches(q);
      if (q.length < 2) return of({ loading: false, books: own });
      return this.openLibrary.search(q).pipe(
        map((remote) => ({
          loading: false,
          books: [...own, ...remote.filter((b) => !own.some((o) => o.id === b.id))].slice(0, 10),
        })),
        catchError(() => of({ loading: false, books: own })),
        startWith({ loading: true, books: own }),
      );
    }),
    startWith({ loading: false, books: this.ownMatches('') }),
  );

  constructor(
    private profile: ProfileService,
    private library: LibraryService,
    private openLibrary: OpenLibraryService,
    private titles: BookTitleService,
    readonly cloud: SupabaseService,
    private route: ActivatedRoute,
    private router: Router,
  ) {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      this.editing = q.has('editar');
      this.settingsOpen = q.has('config');
      if (!this.editing) this.pickingColor = false;
      this.usernameStatus = this.saveError = '';
    });
    usernameStatus$(this.usernameTyped$, this.cloud, () => this.profile.value.username ?? '')
      .pipe(takeUntilDestroyed())
      .subscribe((s) => (this.usernameStatus = s));
  }

  closeEditor(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { editar: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  closeSettings(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { config: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  signOut(): void {
    void this.cloud.signOut();
  }

  async saveProfile(name: string, bio: string, username: string, plainName: boolean): Promise<void> {
    this.saving = true;
    this.saveError = '';
    try {
      // O @ primeiro: se já estiver em uso, nada é salvo e o formulário continua aberto
      const error = await this.profile.setUsername(username);
      if (error) {
        this.saveError = error;
        return;
      }
      this.profile.update({ name: name.trim(), bio: bio.trim(), plainName });
      this.closeEditor();
    } finally {
      this.saving = false;
    }
  }

  async onImage(kind: 'avatar' | 'banner', input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.uploading = kind;
    this.imageErrorKey = '';
    try {
      // Banner em GIF vai sem redimensionar, para continuar animado
      const gif = kind === 'banner' && file.type === 'image/gif';
      const dataUrl = gif
        ? await readGif(file)
        : kind === 'avatar'
          ? await resizeImage(file, 320, 320)
          : await resizeImage(file, 1500, 500);
      await this.profile.setImage(kind, dataUrl);
    } catch (e) {
      console.warn('[Bookverse] Falha ao trocar a imagem:', e);
      this.imageErrorKey = e instanceof Error && e.message === 'too big' ? 'profile.gifTooBig' : 'profile.imageError';
    } finally {
      this.uploading = null;
    }
  }

  setAccent(color: string | null): void {
    this.profile.setAccent(color);
  }

  removeImage(kind: 'avatar' | 'banner'): void {
    void this.profile.setImage(kind, null);
  }

  isFavorite(favorites: Book[], book: Book): boolean {
    return favorites.some((b) => b.id === book.id);
  }

  toggleFavorite(book: Book): void {
    this.profile.toggleFavorite(book);
  }

  moveFavorite(index: number, delta: number): void {
    this.profile.moveFavorite(index, delta);
  }

  openPicker(): void {
    this.pickingFavorites = true;
    this.search.setValue('');
  }

  private ownMatches(q: string): Book[] {
    const term = q.toLowerCase();
    return this.library
      .all()
      .filter((e) => !term || e.book.title.toLowerCase().includes(term) || this.titles.title(e.book).toLowerCase().includes(term) || e.book.authors.some((a) => a.toLowerCase().includes(term)))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 8)
      .map((e) => e.book);
  }
}
