import { Injectable, Optional } from '@angular/core';
import { BehaviorSubject, Observable, map } from 'rxjs';
import { Book } from '../models/book.model';
import { BookList } from '../models/list.model';
import { isObject, loadJson, saveJson, uid } from './storage';
import { SupabaseService } from './supabase.service';

const KEY = 'marcador:listas:v1';

@Injectable({ providedIn: 'root' })
export class ListsService {
  private readonly state = new BehaviorSubject<BookList[]>(loadJson<BookList[]>(KEY, []));

  /** Listas, as editadas mais recentemente primeiro. */
  readonly lists$: Observable<BookList[]> = this.state.pipe(
    map((ls) => [...ls].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))),
  );

  constructor(@Optional() private cloud?: SupabaseService) {}

  list$(id: string): Observable<BookList | undefined> {
    return this.state.pipe(map((ls) => ls.find((l) => l.id === id)));
  }

  all(): BookList[] {
    return this.state.value;
  }

  create(name: string, description = '', ranked = false): string {
    const now = new Date().toISOString();
    const list: BookList = {
      id: uid(),
      name: name.trim() || 'Lista sem nome',
      description: description.trim(),
      ranked,
      books: [],
      createdAt: now,
      updatedAt: now,
    };
    this.commit([...this.state.value, list]);
    this.cloud?.saveList(list);
    return list.id;
  }

  update(id: string, patch: Partial<Pick<BookList, 'name' | 'description' | 'ranked'>>): void {
    this.mutate(id, (l) => ({
      ...l,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() || l.name : l.name,
    }));
  }

  remove(id: string): void {
    this.commit(this.state.value.filter((l) => l.id !== id));
    this.cloud?.deleteList(id);
  }

  addBook(id: string, book: Book): void {
    this.mutate(id, (l) =>
      l.books.some((b) => b.id === book.id) ? l : { ...l, books: [...l.books, book] },
    );
  }

  removeBook(id: string, bookId: string): void {
    this.mutate(id, (l) => ({ ...l, books: l.books.filter((b) => b.id !== bookId) }));
  }

  /** Move um livro dentro da lista (delta -1 sobe, +1 desce). */
  move(id: string, index: number, delta: number): void {
    this.mutate(id, (l) => {
      const target = index + delta;
      if (target < 0 || target >= l.books.length) return l;
      const books = [...l.books];
      [books[index], books[target]] = [books[target], books[index]];
      return { ...l, books };
    });
  }

  /** Mescla listas vindas de um backup (mesmo id = substitui). Retorna quantas foram importadas. */
  merge(data: unknown): number {
    if (!Array.isArray(data)) return 0;
    const valid = data.filter(
      (l): l is BookList =>
        isObject(l) && typeof l['id'] === 'string' && typeof l['name'] === 'string' && Array.isArray(l['books']),
    );
    const byId = new Map(this.state.value.map((l) => [l.id, l]));
    valid.forEach((l) => byId.set(l.id, l));
    this.commit([...byId.values()]);
    valid.forEach((l) => this.cloud?.saveList(l));
    return valid.length;
  }

  /** Substitui tudo (usado pela sincronização com a nuvem; não grava de volta). */
  replaceAll(lists: BookList[]): void {
    this.commit(lists);
  }

  private mutate(id: string, fn: (l: BookList) => BookList): void {
    this.commit(
      this.state.value.map((l) => {
        if (l.id !== id) return l;
        const next = fn(l);
        if (next === l) return l;
        const updated = { ...next, updatedAt: new Date().toISOString() };
        this.cloud?.saveList(updated);
        return updated;
      }),
    );
  }

  private commit(lists: BookList[]): void {
    this.state.next(lists);
    saveJson(KEY, lists);
  }
}
