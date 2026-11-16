import { Pipe, PipeTransform } from '@angular/core';
import { Book } from '../models/book.model';
import { BookTitleService } from '../services/book-title.service';

/** {{ book | bookTitle }} → título no idioma escolhido. Impuro: muda com o idioma e quando a tradução chega. */
@Pipe({
    name: 'bookTitle', pure: false,
    standalone: false
})
export class BookTitlePipe implements PipeTransform {
  constructor(private titles: BookTitleService) {}

  transform(book: Pick<Book, 'id' | 'title'> | null | undefined): string {
    return book ? this.titles.title(book) : '';
  }
}
