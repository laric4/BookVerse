import { cleanDescription } from './open-library.service';

describe('cleanDescription', () => {
  it('tira propaganda de "leia online" com link externo', () => {
    const raw =
      'Uma história sobre amor.\n\n### [▶ Leia este livro online](https://asiafilm.org/4/0e6d83888482a7462853801e5a3f7931)\n\nContinua aqui.';
    expect(cleanDescription(raw)).toBe('Uma história sobre amor.\n\nContinua aqui.');
  });

  it('mantém o texto de links normais e tira o bloco de fontes', () => {
    const raw = 'Veja [o autor][1] e [mais](https://openlibrary.org/a).\n----------\n[1]: https://x.org';
    expect(cleanDescription(raw)).toBe('Veja o autor e mais.');
  });

  it('aceita o formato { value }', () => {
    expect(cleanDescription({ value: '  Texto  ' })).toBe('Texto');
  });
});
