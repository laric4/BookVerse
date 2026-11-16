import { Component, ChangeDetectionStrategy } from '@angular/core';
import { map } from 'rxjs';
import { I18nService } from '../../i18n/i18n.service';
import { LibraryEntry, coverUrl } from '../../models/book.model';
import { LibraryService } from '../../services/library.service';

interface DiaryMonth {
  /** yyyy-mm */
  key: string;
  entries: LibraryEntry[];
}

@Component({
    selector: 'app-diary',
    templateUrl: './diary.component.html',
    styleUrls: ['./diary.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class DiaryComponent {
  readonly coverUrl = coverUrl;

  readonly months$ = this.library.entries$.pipe(
    map((entries) => {
      const read = entries
        .filter((e) => e.status === 'lido' && e.dateRead)
        .sort((a, b) => b.dateRead!.localeCompare(a.dateRead!) || b.updatedAt.localeCompare(a.updatedAt));

      const months: DiaryMonth[] = [];
      for (const e of read) {
        const key = e.dateRead!.slice(0, 7);
        let month = months[months.length - 1];
        if (!month || month.key !== key) {
          month = { key, entries: [] };
          months.push(month);
        }
        month.entries.push(e);
      }
      return months;
    }),
  );

  constructor(
    private library: LibraryService,
    private i18n: I18nService,
  ) {}

  /** Calculado no template para acompanhar a troca de idioma. */
  monthLabel(key: string): string {
    return this.i18n.date(`${key}-01`, { month: 'long', year: 'numeric' });
  }

  day(entry: LibraryEntry): string {
    return entry.dateRead!.slice(8, 10);
  }
}
