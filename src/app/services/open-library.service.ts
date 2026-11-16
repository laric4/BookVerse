import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, shareReplay, switchMap } from 'rxjs';
import { Book, BookDetails } from '../models/book.model';

interface SearchDoc {
  key: string;
  title: string;
  author_name?: string[];
  cover_i?: number;
  first_publish_year?: number;
  number_of_pages_median?: number;
}

interface WorkResponse {
  title: string;
  description?: string | { value: string };
  covers?: number[];
  subjects?: string[];
  first_publish_date?: string;
  authors?: { author?: { key: string } }[];
}

const API = 'https://openlibrary.org';
const SEARCH_FIELDS =
  'key,title,author_name,cover_i,first_publish_year,number_of_pages_median';

function workId(key: string): string {
  return key.replace('/works/', '');
}

function toBook(doc: SearchDoc): Book {
  return {
    id: workId(doc.key),
    title: doc.title,
    authors: doc.author_name ?? [],
    coverId: doc.cover_i,
    year: doc.first_publish_year,
    pages: doc.number_of_pages_median,
  };
}

/** Linhas de propaganda que às vezes são coladas nas sinopses da Open Library (sites de "leia/baixe grátis"). */
const SPAM_LINE =
  /(leia|ler|baixe|baixar|read|download|watch|assista)\b[^\n]{0,40}\b(online|gr[aá]tis|free|pdf|epub|aqui|here)|▶|►|https?:\/\/(?!openlibrary\.org|archive\.org|[a-z]{2}\.wikipedia\.org)/i;

/**
 * Limpa a sinopse: tira o bloco de links/fontes do fim, propagandas com links externos,
 * títulos markdown (###) e deixa só o texto dos links [texto](url).
 */
export function cleanDescription(raw: { value: string } | string | undefined): string {
  const text = typeof raw === 'string' ? raw : raw?.value ?? '';
  return text
    .split(/\n-{3,}/)[0]
    .split('\n')
    .filter((line) => !SPAM_LINE.test(line))
    .join('\n')
    .replace(/\[([^\]]+)\]\[\d+\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

@Injectable({ providedIn: 'root' })
export class OpenLibraryService {
  private trending$?: Observable<Book[]>;
  private readonly subjects = new Map<string, Observable<Book[]>>();

  constructor(private http: HttpClient) {}

  search(query: string): Observable<Book[]> {
    const params = new HttpParams()
      .set('q', query)
      .set('limit', 30)
      .set('fields', SEARCH_FIELDS);
    return this.http
      .get<{ docs: SearchDoc[] }>(`${API}/search.json`, { params })
      .pipe(map((r) => r.docs.filter((d) => d.key.startsWith('/works/')).map(toBook)));
  }

  /** Livros em alta na semana (cacheado durante a sessão). */
  trending(): Observable<Book[]> {
    this.trending$ ??= this.http
      .get<{ works: SearchDoc[] }>(`${API}/trending/weekly.json`, {
        params: { limit: 18 },
      })
      .pipe(
        map((r) => r.works.map(toBook)),
        shareReplay(1),
      );
    return this.trending$;
  }

  /** Os livros mais lidos de um assunto (ex.: "dark romance"), cacheado durante a sessão. */
  bySubject(subject: string, limit = 24): Observable<Book[]> {
    let cached = this.subjects.get(subject);
    if (!cached) {
      const params = new HttpParams()
        .set('q', `subject:"${subject}"`)
        .set('sort', 'readinglog')
        .set('limit', limit)
        .set('fields', SEARCH_FIELDS);
      cached = this.http.get<{ docs: SearchDoc[] }>(`${API}/search.json`, { params }).pipe(
        map((r) => r.docs.filter((d) => d.key.startsWith('/works/')).map(toBook)),
        shareReplay(1),
      );
      this.subjects.set(subject, cached);
    }
    return cached;
  }

  details(id: string): Observable<BookDetails> {
    return this.http.get<WorkResponse>(`${API}/works/${id}.json`).pipe(
      switchMap((work) => {
        const authorKeys = (work.authors ?? [])
          .map((a) => a.author?.key)
          .filter((k): k is string => !!k)
          .slice(0, 3);
        const authors$ = authorKeys.length
          ? forkJoin(
              authorKeys.map((k) =>
                this.http.get<{ name?: string }>(`${API}${k}.json`).pipe(
                  map((a) => a.name ?? ''),
                  catchError(() => of('')),
                ),
              ),
            )
          : of<string[]>([]);

        // Número de páginas e ano só vêm do índice de busca
        const extra$ = this.http
          .get<{ docs: SearchDoc[] }>(`${API}/search.json`, {
            params: { q: `key:/works/${id}`, fields: SEARCH_FIELDS, limit: 1 },
          })
          .pipe(
            map((r) => r.docs[0] as SearchDoc | undefined),
            catchError(() => of(undefined)),
          );

        return forkJoin([authors$, extra$]).pipe(
          map(([names, extra]) => ({
            book: {
              id,
              title: work.title,
              authors: names.filter(Boolean).length ? names.filter(Boolean) : extra?.author_name ?? [],
              coverId: work.covers?.find((c) => c > 0) ?? extra?.cover_i,
              year:
                extra?.first_publish_year ??
                (Number(work.first_publish_date?.match(/\d{4}/)?.[0]) || undefined),
              pages: extra?.number_of_pages_median,
            },
            description: cleanDescription(work.description),
            subjects: (work.subjects ?? []).slice(0, 10),
          })),
        );
      }),
    );
  }
}
