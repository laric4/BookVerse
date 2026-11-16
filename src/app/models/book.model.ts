export interface Book {
  /** ID da obra na Open Library, ex.: "OL45883W" */
  id: string;
  title: string;
  authors: string[];
  coverId?: number;
  year?: number;
  pages?: number;
}

export interface BookDetails {
  book: Book;
  description: string;
  subjects: string[];
}

export type ReadingStatus = 'quero-ler' | 'lendo' | 'lido';

export interface LibraryEntry {
  book: Book;
  status: ReadingStatus | null;
  /** 0 = sem nota; 0.5 a 5 em passos de meia estrela */
  rating: number;
  liked: boolean;
  /** Nível de pimenta 🌶️ (0 = sem pimenta, 1 a 5). Opcional: entradas antigas não têm. */
  spice?: number;
  review: string;
  /** yyyy-mm-dd */
  dateRead: string | null;
  addedAt: string;
  updatedAt: string;
}

export type EntryPatch = Partial<
  Pick<LibraryEntry, 'status' | 'rating' | 'liked' | 'spice' | 'review' | 'dateRead'>
>;

export function coverUrl(book: Book, size: 'S' | 'M' | 'L' = 'M'): string | null {
  return book.coverId
    ? `https://covers.openlibrary.org/b/id/${book.coverId}-${size}.jpg?default=false`
    : null;
}

export function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
