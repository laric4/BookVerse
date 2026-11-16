import { Component, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { Book } from '../../models/book.model';
import { BookList } from '../../models/list.model';
import { LibraryService } from '../../services/library.service';
import { ListsService } from '../../services/lists.service';
import { OpenLibraryService } from '../../services/open-library.service';

@Component({
    selector: 'app-list-detail',
    templateUrl: './list-detail.component.html',
    styleUrls: ['./list-detail.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ListDetailComponent {
  editing = false;
  confirmDelete = false;
  readonly search = new FormControl('', { nonNullable: true });
  readonly libraryMap$ = this.library.map$;

  readonly list$ = this.route.paramMap.pipe(
    switchMap((p) => this.lists.list$(p.get('id') ?? '')),
    tap((l) => l && this.title.setTitle(`${l.name} · Bookverse`)),
  );

  readonly results$ = this.search.valueChanges.pipe(
    debounceTime(400),
    map((q) => q.trim()),
    distinctUntilChanged(),
    switchMap((q) =>
      q.length < 2
        ? of<Book[] | null>(null)
        : this.openLibrary.search(q).pipe(
            map((books) => books.slice(0, 8)),
            catchError(() => of<Book[]>([])),
          ),
    ),
  );

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private title: Title,
    private lists: ListsService,
    private library: LibraryService,
    private openLibrary: OpenLibraryService,
  ) {
    // Sai do modo edição ao trocar de lista
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(() => {
      this.editing = false;
      this.confirmDelete = false;
    });
  }

  inList(list: BookList, book: Book): boolean {
    return list.books.some((b) => b.id === book.id);
  }

  add(list: BookList, book: Book): void {
    this.lists.addBook(list.id, book);
  }

  removeBook(list: BookList, book: Book): void {
    this.lists.removeBook(list.id, book.id);
  }

  move(list: BookList, index: number, delta: number): void {
    this.lists.move(list.id, index, delta);
  }

  saveMeta(list: BookList, name: string, description: string, ranked: boolean): void {
    this.lists.update(list.id, { name, description: description.trim(), ranked });
    this.editing = false;
    this.search.setValue('');
  }

  deleteList(list: BookList): void {
    this.lists.remove(list.id);
    this.router.navigate(['/listas']);
  }
}
