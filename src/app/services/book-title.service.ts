import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, catchError, of } from 'rxjs';
import { Lang } from '../i18n/dictionary';
import { I18nService } from '../i18n/i18n.service';
import { Book } from '../models/book.model';
import { loadJson, saveJson } from './storage';

const KEY = 'marcador:titulos:v1';
const BATCH = 40;

/** Código de idioma usado pela Open Library nas edições. */
const OL_LANG: Record<Lang, string> = { pt: 'por', en: 'eng' };

interface TitleDoc {
  key: string;
  editions?: { docs?: { title?: string; language?: string[] }[] };
}

/** { "OL82563W": { pt: "Harry Potter e a Pedra Filosofal", en: "Harry Potter and..." } }. "" = não existe edição nesse idioma. */
type TitleCache = Record<string, Partial<Record<Lang, string>>>;

/**
 * A Open Library dá o título original da obra (quase sempre em inglês).
 * Aqui buscamos o título de uma edição no idioma escolhido, em lotes, e guardamos no navegador.
 */
@Injectable({ providedIn: 'root' })
export class BookTitleService {
  private cache: TitleCache = loadJson<TitleCache>(KEY, {});
  private readonly pending = new Set<string>();
  private readonly requested = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Avisa quando chegam novos títulos (para atualizar o título da aba, por exemplo). */
  readonly changed$ = new BehaviorSubject(0);

  constructor(
    private http: HttpClient,
    private i18n: I18nService,
  ) {}

  /** Título no idioma atual; enquanto não chega (ou se não houver tradução), o título original. */
  title(book: Pick<Book, 'id' | 'title'>): string {
    const lang = this.i18n.lang;
    const cached = this.cache[book.id]?.[lang];
    if (cached === undefined) this.enqueue(book.id, lang);
    return cached || book.title;
  }

  private enqueue(id: string, lang: Lang): void {
    const k = `${lang}:${id}`;
    if (!/^OL\d+W$/.test(id) || this.requested.has(k)) return;
    this.requested.add(k);
    this.pending.add(k);
    this.timer ??= setTimeout(() => this.flush(), 60);
  }

  private flush(): void {
    this.timer = null;
    const byLang = new Map<Lang, string[]>();
    this.pending.forEach((k) => {
      const [lang, id] = k.split(':') as [Lang, string];
      byLang.set(lang, [...(byLang.get(lang) ?? []), id]);
    });
    this.pending.clear();

    byLang.forEach((ids, lang) => {
      for (let i = 0; i < ids.length; i += BATCH) this.fetch(ids.slice(i, i + BATCH), lang);
    });
  }

  private fetch(ids: string[], lang: Lang): void {
    const q = `key:(${ids.map((id) => `"/works/${id}"`).join(' OR ')})`;
    this.http
      .get<{ docs: TitleDoc[] }>('https://openlibrary.org/search.json', {
        params: { q, lang, limit: ids.length, fields: 'key,editions,editions.title,editions.language' },
      })
      .pipe(catchError(() => of(null)))
      .subscribe((r) => {
        if (!r) {
          // Falhou (offline?): deixa tentar de novo depois
          ids.forEach((id) => this.requested.delete(`${lang}:${id}`));
          return;
        }
        const found = new Map<string, string>();
        r.docs.forEach((d) => {
          const ed = d.editions?.docs?.[0];
          const title = ed?.title?.trim();
          if (title && ed?.language?.includes(OL_LANG[lang])) found.set(d.key.replace('/works/', ''), title);
        });
        ids.forEach((id) => (this.cache[id] = { ...this.cache[id], [lang]: found.get(id) ?? '' }));
        saveJson(KEY, this.cache);
        this.changed$.next(this.changed$.value + 1);
      });
  }
}
