import { Injectable, Optional } from '@angular/core';
import { BehaviorSubject, Observable, distinctUntilChanged, map } from 'rxjs';
import { Book, EntryPatch, LibraryEntry, todayIso } from '../models/book.model';
import { isObject, loadJson, saveJson } from './storage';
import { SupabaseService } from './supabase.service';

const STORAGE_KEY = 'marcador:biblioteca:v1';

type LibraryState = Record<string, LibraryEntry>;

/** Mescla dados do livro sem apagar campos já conhecidos com `undefined`. */
function mergeBook(current: Book, incoming: Book): Book {
  const merged: Book = { ...current };
  (Object.keys(incoming) as (keyof Book)[]).forEach((k) => {
    const v = incoming[k];
    if (v !== undefined && !(Array.isArray(v) && v.length === 0)) {
      (merged as unknown as Record<string, unknown>)[k] = v;
    }
  });
  return merged;
}

function isEmpty(e: LibraryEntry): boolean {
  return !e.status && !e.rating && !e.liked && !e.spice && !e.review.trim();
}

/**
 * Guarda a estante do usuário no localStorage.
 * Regras inspiradas no Letterboxd: dar nota ou escrever resenha marca o livro como "lido".
 */
@Injectable({ providedIn: 'root' })
export class LibraryService {
  private readonly state = new BehaviorSubject<LibraryState>(this.load());

  readonly map$: Observable<LibraryState> = this.state.asObservable();

  constructor(@Optional() private cloud?: SupabaseService) {}

  /** Todas as entradas, mais recentes primeiro. */
  readonly entries$: Observable<LibraryEntry[]> = this.state.pipe(
    map((s) => Object.values(s).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))),
  );

  entry$(id: string): Observable<LibraryEntry | undefined> {
    return this.state.pipe(
      map((s) => s[id]),
      distinctUntilChanged(),
    );
  }

  update(book: Book, patch: EntryPatch): void {
    const now = new Date().toISOString();
    const current: LibraryEntry = this.state.value[book.id] ?? {
      book,
      status: null,
      rating: 0,
      liked: false,
      review: '',
      dateRead: null,
      addedAt: now,
      updatedAt: now,
    };

    const next: LibraryEntry = {
      ...current,
      ...patch,
      book: mergeBook(current.book, book),
      updatedAt: now,
    };

    const loggedReading = (patch.rating ?? 0) > 0 || !!patch.review?.trim();
    if (loggedReading && next.status !== 'lido') next.status = 'lido';
    // Ao marcar como lido, já põe a data de hoje; mas a pessoa pode apagar depois ("sem data")
    const becameRead = next.status === 'lido' && current.status !== 'lido';
    if (becameRead && !next.dateRead && !('dateRead' in patch)) next.dateRead = todayIso();
    if (next.status !== 'lido') next.dateRead = null;

    const state = { ...this.state.value };
    if (isEmpty(next)) {
      delete state[book.id];
      this.cloud?.deleteEntry(book.id);
    } else {
      state[book.id] = next;
      this.cloud?.saveEntry(next);
    }
    this.commit(state);
  }

  remove(id: string): void {
    const state = { ...this.state.value };
    delete state[id];
    this.commit(state);
    this.cloud?.deleteEntry(id);
  }

  all(): LibraryEntry[] {
    return Object.values(this.state.value);
  }

  /** Mescla entradas vindas de um backup. Retorna quantos livros foram importados. */
  merge(data: unknown): number {
    if (!Array.isArray(data)) return 0;
    const valid = data.filter(
      (e): e is LibraryEntry =>
        isObject(e) &&
        isObject(e['book']) &&
        typeof e['book']['id'] === 'string' &&
        typeof e['book']['title'] === 'string',
    );
    const state = { ...this.state.value };
    valid.forEach((e) => (state[e.book.id] = e));
    this.commit(state);
    this.cloud?.saveEntries(valid);
    return valid.length;
  }

  /** Substitui tudo (usado pela sincronização com a nuvem; não grava de volta). */
  replaceAll(entries: LibraryEntry[]): void {
    this.commit(Object.fromEntries(entries.map((e) => [e.book.id, e])));
  }

  private commit(state: LibraryState): void {
    this.state.next(state);
    saveJson(STORAGE_KEY, state);
  }

  private load(): LibraryState {
    return loadJson<LibraryState>(STORAGE_KEY, {});
  }
}
