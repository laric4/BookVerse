import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject, combineLatest, map } from 'rxjs';
import { LibraryEntry } from '../../models/book.model';
import { I18nService, Params } from '../../i18n/i18n.service';
import { BackupService } from '../../services/backup.service';
import { BookTitleService } from '../../services/book-title.service';
import { LibraryService } from '../../services/library.service';

type TabKey = 'lidos' | 'lendo' | 'quero-ler' | 'curtidos' | 'picantes' | 'todos';
type SortKey = 'recentes' | 'nota' | 'pimenta' | 'titulo' | 'autor';

interface Tab {
  key: TabKey;
  filter: (e: LibraryEntry) => boolean;
}

/** O texto de cada aba vem do dicionário: tab.<key> e empty.<key>. */
const TABS: Tab[] = [
  { key: 'lidos', filter: (e) => e.status === 'lido' },
  { key: 'lendo', filter: (e) => e.status === 'lendo' },
  { key: 'quero-ler', filter: (e) => e.status === 'quero-ler' },
  { key: 'curtidos', filter: (e) => e.liked },
  { key: 'picantes', filter: (e) => (e.spice ?? 0) > 0 },
  { key: 'todos', filter: () => true },
];

const SORT_KEYS: SortKey[] = ['recentes', 'nota', 'pimenta', 'titulo', 'autor'];

const recent = (a: LibraryEntry, b: LibraryEntry) => b.updatedAt.localeCompare(a.updatedAt);

const SORTERS: Record<SortKey, (a: LibraryEntry, b: LibraryEntry) => number> = {
  recentes: recent,
  nota: (a, b) => b.rating - a.rating || recent(a, b),
  pimenta: (a, b) => (b.spice ?? 0) - (a.spice ?? 0) || recent(a, b),
  // "titulo" é ordenado no componente, com o título no idioma escolhido
  titulo: recent,
  autor: (a, b) => (a.book.authors[0] ?? '').localeCompare(b.book.authors[0] ?? ''),
};

@Component({
    selector: 'app-shelf',
    templateUrl: './shelf.component.html',
    styleUrls: ['./shelf.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ShelfComponent {
  readonly tabs = TABS;
  readonly sortKeys = SORT_KEYS;
  readonly sort$ = new BehaviorSubject<SortKey>('recentes');
  /** Mensagem do import como chave + valores, para acompanhar a troca de idioma. */
  importMessage: { key: string; params?: Params; error?: boolean } | null = null;

  private readonly tab$ = this.route.queryParamMap.pipe(
    map((p) => TABS.find((t) => t.key === p.get('aba')) ?? TABS[0]),
  );

  readonly vm$ = combineLatest([this.library.entries$, this.tab$, this.sort$, this.i18n.lang$, this.titles.changed$]).pipe(
    map(([entries, tab, sort]) => {
      const read = entries.filter((e) => e.status === 'lido');
      const year = String(new Date().getFullYear());
      const rated = entries.filter((e) => e.rating > 0);
      return {
        tab,
        sort,
        counts: Object.fromEntries(TABS.map((t) => [t.key, entries.filter(t.filter).length])) as Record<TabKey, number>,
        items: entries
          .filter(tab.filter)
          .sort(
            sort === 'titulo'
              ? (a, b) => this.titles.title(a.book).localeCompare(this.titles.title(b.book), this.i18n.locale)
              : SORTERS[sort],
          ),
        stats: {
          read: read.length,
          thisYear: read.filter((e) => e.dateRead?.startsWith(year)).length,
          pages: read.reduce((sum, e) => sum + (e.book.pages ?? 0), 0),
          average: rated.length ? rated.reduce((s, e) => s + e.rating, 0) / rated.length : 0,
        },
      };
    }),
  );

  constructor(
    private route: ActivatedRoute,
    private library: LibraryService,
    private backup: BackupService,
    readonly i18n: I18nService,
    private titles: BookTitleService,
  ) {}

  setSort(value: string): void {
    this.sort$.next(value as SortKey);
  }

  exportBackup(): void {
    this.backup.download();
  }

  async importBackup(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const r = this.backup.import(await file.text());
      this.importMessage = { key: 'backup.imported', params: { ...r } };
    } catch {
      this.importMessage = { key: 'backup.invalid', error: true };
    }
    input.value = '';
  }
}
