import { Component, ChangeDetectionStrategy } from '@angular/core';
import { catchError, map, of, startWith } from 'rxjs';
import { LibraryService } from '../../services/library.service';
import { OpenLibraryService } from '../../services/open-library.service';
import { SocialService } from '../../services/social.service';

@Component({
    selector: 'app-home',
    templateUrl: './home.component.html',
    styleUrls: ['./home.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class HomeComponent {
  readonly trending$ = this.openLibrary.trending().pipe(
    map((books) => ({ books, error: false })),
    catchError(() => of({ books: [], error: true })),
    startWith(null),
  );

  readonly recent$ = this.library.entries$.pipe(map((e) => e.slice(0, 6)));
  readonly libraryMap$ = this.library.map$;
  readonly friendsFeed$ = this.social.feed$.pipe(map((items) => items.slice(0, 4)));

  readonly placeholders = Array.from({ length: 12 });

  constructor(
    private openLibrary: OpenLibraryService,
    private library: LibraryService,
    private social: SocialService,
  ) {}
}
