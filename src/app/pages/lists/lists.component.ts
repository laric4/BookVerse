import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { coverUrl } from '../../models/book.model';
import { BookList } from '../../models/list.model';
import { ListsService } from '../../services/lists.service';

@Component({
    selector: 'app-lists',
    templateUrl: './lists.component.html',
    styleUrls: ['./lists.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ListsComponent {
  readonly lists$ = this.lists.lists$;
  creating = false;

  constructor(
    private lists: ListsService,
    private router: Router,
  ) {}

  create(name: string, description: string, ranked: boolean): void {
    if (!name.trim()) return;
    const id = this.lists.create(name, description, ranked);
    this.router.navigate(['/listas', id]);
  }

  /** Até 4 capas empilhadas, como no Letterboxd. */
  covers(list: BookList): (string | null)[] {
    const covers = list.books.slice(0, 4).map((b) => coverUrl(b, 'M'));
    while (covers.length < 4) covers.push(null);
    return covers;
  }
}
