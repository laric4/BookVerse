import { Component, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, combineLatest, map, of, shareReplay, startWith, switchMap, tap } from 'rxjs';
import {
  Book,
  BookDetails,
  LibraryEntry,
  ReadingStatus,
  coverUrl,
  todayIso,
} from '../../models/book.model';
import { I18nService } from '../../i18n/i18n.service';
import { BookList } from '../../models/list.model';
import { BookTitleService } from '../../services/book-title.service';
import { LibraryService } from '../../services/library.service';
import { ListsService } from '../../services/lists.service';
import { OpenLibraryService } from '../../services/open-library.service';
import { SocialService } from '../../services/social.service';

interface ViewModel {
  loading: boolean;
  book: Book | null;
  details: BookDetails | null;
  entry: LibraryEntry | undefined;
}

@Component({
    selector: 'app-book-detail',
    templateUrl: './book-detail.component.html',
    styleUrls: ['./book-detail.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class BookDetailComponent {
  readonly statuses: ReadingStatus[] = ['quero-ler', 'lendo', 'lido'];
  readonly spiceLevels = [1, 2, 3, 4, 5];
  readonly today = todayIso();

  coverFailed = false;
  reviewSaved = false;
  private savedTimer?: ReturnType<typeof setTimeout>;

  private readonly id$ = this.route.paramMap.pipe(
    map((p) => p.get('id') ?? ''),
    tap(() => (this.coverFailed = false)),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  private readonly details$ = this.id$.pipe(
    switchMap((id) =>
      this.openLibrary.details(id).pipe(
        map((details) => ({ details, loading: false })),
        catchError(() => of({ details: null, loading: false })),
        startWith({ details: null, loading: true }),
      ),
    ),
  );

  readonly vm$ = combineLatest([
    this.details$,
    this.id$.pipe(switchMap((id) => this.library.entry$(id))),
  ]).pipe(
    map(([d, entry]): ViewModel => ({
      loading: d.loading && !entry,
      details: d.details,
      entry,
      // Se a API falhar mas o livro já estiver na estante, ainda mostramos o que temos salvo
      book: d.details?.book ?? entry?.book ?? null,
    })),
    tap((vm) => {
      this.currentBook = vm.book;
      this.updateTabTitle();
    }),
  );

  readonly lists$ = this.lists.lists$;
  readonly friendActivity$ = this.id$.pipe(switchMap((id) => this.social.activityFor$(id)));

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private title: Title,
    private openLibrary: OpenLibraryService,
    private library: LibraryService,
    private lists: ListsService,
    private social: SocialService,
    private i18n: I18nService,
    private titles: BookTitleService,
  ) {
    // Ao trocar o idioma (ou quando a tradução chega), atualiza o título da aba
    combineLatest([this.i18n.lang$, this.titles.changed$])
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.updateTabTitle());
  }

  private currentBook: Book | null = null;

  private updateTabTitle(): void {
    if (this.currentBook) this.title.setTitle(`${this.titles.title(this.currentBook)} · Bookverse`);
  }

  listsWith(lists: BookList[], book: Book): BookList[] {
    return lists.filter((l) => l.books.some((b) => b.id === book.id));
  }

  listsWithout(lists: BookList[], book: Book): BookList[] {
    return lists.filter((l) => !l.books.some((b) => b.id === book.id));
  }

  addToList(listId: string, book: Book): void {
    if (listId) this.lists.addBook(listId, book);
  }

  newListWith(book: Book): void {
    const id = this.lists.create(this.i18n.t('book.newListName', { title: this.titles.title(book) }));
    this.lists.addBook(id, book);
    this.router.navigate(['/listas', id]);
  }

  cover(book: Book): string | null {
    return this.coverFailed ? null : coverUrl(book, 'L');
  }

  setStatus(book: Book, entry: LibraryEntry | undefined, status: ReadingStatus): void {
    this.library.update(book, { status: entry?.status === status ? null : status });
  }

  toggleLike(book: Book, entry: LibraryEntry | undefined): void {
    this.library.update(book, { liked: !entry?.liked });
  }

  /** Pimenta é opcional: clicar no nível atual remove. */
  setSpice(book: Book, entry: LibraryEntry | undefined, level: number): void {
    this.library.update(book, { spice: entry?.spice === level ? 0 : level });
  }

  rate(book: Book, rating: number): void {
    this.library.update(book, { rating });
  }

  setDate(book: Book, value: string): void {
    // Vazio = lido sem data
    this.library.update(book, { status: 'lido', dateRead: value || null });
  }

  saveReview(book: Book, review: string): void {
    this.library.update(book, { review: review.trim() });
    this.reviewSaved = true;
    clearTimeout(this.savedTimer);
    this.savedTimer = setTimeout(() => (this.reviewSaved = false), 2500);
  }

  remove(book: Book): void {
    this.library.remove(book.id);
  }

  searchAuthor(author: string): void {
    this.router.navigate(['/buscar'], { queryParams: { q: author } });
  }
}
