import { Component, ChangeDetectionStrategy } from '@angular/core';
import { BehaviorSubject, catchError, combineLatest, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { Book } from '../../models/book.model';
import { LibraryService } from '../../services/library.service';
import { OpenLibraryService } from '../../services/open-library.service';
import { SocialService } from '../../services/social.service';
import { loadJson, saveJson } from '../../services/storage';
import { SupabaseService } from '../../services/supabase.service';
import { I18nService } from '../../i18n/i18n.service';
import { ADAPTATIONS, FUN_FACTS } from './fun-facts';
import { BOOK_THEMES, DEFAULT_THEMES } from './themes';

const THEMES_KEY = 'marcador:temas:v1';
const SHOWN = 18;

type Tab = 'recomendados' | 'populares';

interface BookResult {
  books: Book[];
  error: boolean;
}

/** Junta as listas de cada tema alternando entre elas, para nenhum tema dominar. */
function interleave(lists: Book[][]): Book[] {
  const seen = new Set<string>();
  const out: Book[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      const b = list[i];
      if (b && !seen.has(b.id)) {
        seen.add(b.id);
        out.push(b);
      }
    }
  }
  return out;
}

@Component({
    selector: 'app-home',
    templateUrl: './home.component.html',
    styleUrls: ['./home.component.css', './home-shelf.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class HomeComponent {
  readonly themes = BOOK_THEMES;
  tab: Tab = 'recomendados';

  readonly selected$ = new BehaviorSubject<string[]>(this.loadThemes());

  readonly trending$ = this.openLibrary.trending().pipe(
    map((books): BookResult => ({ books, error: false })),
    catchError(() => of<BookResult>({ books: [], error: true })),
    startWith(null),
  );

  /** Livros dos temas escolhidos, sem os que a pessoa já leu. */
  readonly recommended$ = combineLatest([
    this.selected$.pipe(
      switchMap((ids) => {
        const subjects = BOOK_THEMES.filter((t) => ids.includes(t.id)).map((t) => t.subject);
        if (!subjects.length) return of<BookResult>({ books: [], error: false });
        return forkJoin(subjects.map((s) => this.openLibrary.bySubject(s).pipe(catchError(() => of(null))))).pipe(
          map((lists): BookResult => {
            const ok = lists.filter((l): l is Book[] => !!l);
            return { books: interleave(ok), error: !ok.length };
          }),
          startWith(null),
        );
      }),
    ),
    this.library.map$,
  ]).pipe(
    map(([res, entries]) =>
      res ? { ...res, books: res.books.filter((b) => entries[b.id]?.status !== 'lido').slice(0, SHOWN) } : null,
    ),
  );

  readonly recent$ = this.library.entries$.pipe(map((e) => e.slice(0, 6)));
  readonly libraryMap$ = this.library.map$;
  readonly friendsFeed$ = this.social.feed$.pipe(map((items) => items.slice(0, 4)));

  readonly placeholders = Array.from({ length: 12 });

  /** A meta de leitura só aparece para quem está logado */
  readonly loggedIn$ = this.supabase.user$.pipe(map((u) => !!u));
  readonly lang$ = this.i18n.lang$;
  readonly funFacts = FUN_FACTS;
  readonly adaptations = ADAPTATIONS;

  /** Enfeites da estante, na ordem em que aparecem (os mais bonitos primeiro) */
  readonly decorKinds = ['bust', 'clock', 'figurine', 'rose', 'candle', 'apple', 'orb', 'leaning', 'spines'];

  /** O relógio da estante começa na hora atual (atraso negativo adianta a animação dos ponteiros) */
  readonly clock = (() => {
    const now = new Date();
    const sec = now.getMinutes() * 60 + now.getSeconds();
    return { minute: -sec, hour: -((now.getHours() % 12) * 3600 + sec) };
  })();

  constructor(
    private openLibrary: OpenLibraryService,
    private library: LibraryService,
    private social: SocialService,
    private supabase: SupabaseService,
    private i18n: I18nService,
  ) {}

  toggleTheme(id: string): void {
    const current = this.selected$.value;
    const next = current.includes(id) ? current.filter((t) => t !== id) : [...current, id];
    saveJson(THEMES_KEY, next);
    this.selected$.next(next);
  }

  private loadThemes(): string[] {
    const stored = loadJson<unknown>(THEMES_KEY, null);
    if (!Array.isArray(stored)) return DEFAULT_THEMES;
    return stored.filter((id): id is string => BOOK_THEMES.some((t) => t.id === id));
  }
}
