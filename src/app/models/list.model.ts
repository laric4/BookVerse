import { Book } from './book.model';

export interface BookList {
  id: string;
  name: string;
  description: string;
  /** Lista numerada (ranking), como "Top 10 de 2026" */
  ranked: boolean;
  books: Book[];
  createdAt: string;
  updatedAt: string;
}
