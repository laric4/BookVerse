import { Component, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { Book } from '../../models/book.model';
import { LibraryService } from '../../services/library.service';
import { OpenLibraryService } from '../../services/open-library.service';

interface SearchState {
  query: string;
  books: Book[];
  loading: boolean;
  error: boolean;
}

@Component({
    selector: 'app-search',
    templateUrl: './search.component.html',
    styleUrls: ['./search.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class SearchComponent {
  readonly query = new FormControl('', { nonNullable: true });
  readonly libraryMap$ = this.library.map$;
  readonly placeholders = Array.from({ length: 12 });

  /** A busca é guiada pela URL (?q=), então dá pra compartilhar o link e usar o "voltar". */
  readonly state$ = this.route.queryParamMap.pipe(
    map((p) => (p.get('q') ?? '').trim()),
    distinctUntilChanged(),
    tap((q) => {
      if (q !== this.query.value.trim()) this.query.setValue(q, { emitEvent: false });
    }),
    switchMap((q) =>
      q.length < 2
        ? of<SearchState>({ query: q, books: [], loading: false, error: false })
        : this.openLibrary.search(q).pipe(
            map((books): SearchState => ({ query: q, books, loading: false, error: false })),
            catchError(() => of<SearchState>({ query: q, books: [], loading: false, error: true })),
            startWith<SearchState>({ query: q, books: [], loading: true, error: false }),
          ),
    ),
  );

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private openLibrary: OpenLibraryService,
    private library: LibraryService,
  ) {
    this.query.valueChanges
      .pipe(debounceTime(450), map((v) => v.trim()), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((q) => this.go(q, true));
  }

  submit(event: Event): void {
    event.preventDefault();
    this.go(this.query.value.trim(), false);
  }

  private go(q: string, replaceUrl: boolean): void {
    this.router.navigate([], { queryParams: { q: q || null }, replaceUrl });
  }
}
