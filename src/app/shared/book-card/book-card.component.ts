import { Component, Input, OnChanges } from '@angular/core';
import { Book, LibraryEntry, coverUrl } from '../../models/book.model';

@Component({
    selector: 'app-book-card',
    templateUrl: './book-card.component.html',
    styleUrls: ['./book-card.component.css'],
    standalone: false
})
export class BookCardComponent implements OnChanges {
  @Input({ required: true }) book!: Book;
  @Input() entry?: Pick<LibraryEntry, 'status' | 'rating' | 'liked' | 'spice'>;
  @Input() showInfo = true;

  cover: string | null = null;

  ngOnChanges(): void {
    this.cover = coverUrl(this.book);
  }
}
