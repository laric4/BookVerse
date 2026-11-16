import { TestBed } from '@angular/core/testing';
import { Book } from '../models/book.model';
import { ListsService } from './lists.service';

const book = (id: string): Book => ({ id, title: `Livro ${id}`, authors: [] });

describe('ListsService', () => {
  let service: ListsService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(ListsService);
  });

  it('cria lista e não duplica livros', () => {
    const id = service.create('  Favoritos  ');
    service.addBook(id, book('A'));
    service.addBook(id, book('A'));
    const list = service.all()[0];
    expect(list.name).toBe('Favoritos');
    expect(list.books.length).toBe(1);
  });

  it('reordena livros e ignora movimentos para fora da lista', () => {
    const id = service.create('Ranking', '', true);
    ['A', 'B', 'C'].forEach((x) => service.addBook(id, book(x)));
    service.move(id, 2, -1);
    service.move(id, 0, -1);
    expect(service.all()[0].books.map((b) => b.id)).toEqual(['A', 'C', 'B']);
  });

  it('remove livro e lista', () => {
    const id = service.create('Temp');
    service.addBook(id, book('A'));
    service.removeBook(id, 'A');
    expect(service.all()[0].books.length).toBe(0);
    service.remove(id);
    expect(service.all().length).toBe(0);
  });

  it('nome vazio na edição mantém o nome anterior', () => {
    const id = service.create('Original');
    service.update(id, { name: '   ' });
    expect(service.all()[0].name).toBe('Original');
  });
});
