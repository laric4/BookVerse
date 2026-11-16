import { TestBed } from '@angular/core/testing';
import { Book, todayIso } from '../models/book.model';
import { LibraryService } from './library.service';

const BOOK: Book = { id: 'OL1W', title: 'Dom Casmurro', authors: ['Machado de Assis'], pages: 256 };

describe('LibraryService', () => {
  let service: LibraryService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(LibraryService);
  });

  it('dar nota marca o livro como lido com a data de hoje', () => {
    service.update(BOOK, { rating: 4.5 });
    const e = service.all()[0];
    expect(e.status).toBe('lido');
    expect(e.rating).toBe(4.5);
    expect(e.dateRead).toBe(todayIso());
  });

  it('escrever resenha também marca como lido', () => {
    service.update(BOOK, { review: 'Capitu traiu?' });
    expect(service.all()[0].status).toBe('lido');
  });

  it('curtir sozinho não muda o status', () => {
    service.update(BOOK, { liked: true });
    expect(service.all()[0].status).toBeNull();
  });

  it('pimenta é opcional e sozinha mantém o livro sem mudar o status', () => {
    service.update(BOOK, { spice: 4 });
    expect(service.all()[0].spice).toBe(4);
    expect(service.all()[0].status).toBeNull();
    service.update(BOOK, { spice: 0 });
    expect(service.all().length).toBe(0);
  });

  it('sair de "lido" apaga a data de leitura', () => {
    service.update(BOOK, { status: 'lido' });
    service.update(BOOK, { status: 'quero-ler' });
    expect(service.all()[0].dateRead).toBeNull();
  });

  it('remove a entrada quando não sobra nenhuma informação', () => {
    service.update(BOOK, { status: 'quero-ler' });
    service.update(BOOK, { status: null });
    expect(service.all().length).toBe(0);
  });

  it('não apaga dados do livro já conhecidos ao receber campos vazios', () => {
    service.update(BOOK, { status: 'lendo' });
    service.update({ id: 'OL1W', title: 'Dom Casmurro', authors: [] }, { liked: true });
    const book = service.all()[0].book;
    expect(book.pages).toBe(256);
    expect(book.authors).toEqual(['Machado de Assis']);
  });

  it('persiste no localStorage', () => {
    service.update(BOOK, { status: 'lendo' });
    const fresh = new LibraryService();
    expect(fresh.all()[0].status).toBe('lendo');
  });

  it('merge ignora itens inválidos', () => {
    const count = service.merge([{ foo: 1 }, { book: { id: 'OL2W', title: 'Iracema' }, status: 'lido' }, null]);
    expect(count).toBe(1);
    expect(service.all()[0].book.title).toBe('Iracema');
  });
});
