import { DICTIONARY } from './dictionary';
import { I18nService } from './i18n.service';

describe('I18nService', () => {
  let i18n: I18nService;

  beforeEach(() => {
    localStorage.clear();
    i18n = new I18nService();
  });

  it('troca de idioma e lembra a escolha', () => {
    i18n.setLang('en');
    expect(i18n.t('nav.shelf')).toBe('Shelf');
    expect(new I18nService().lang).toBe('en');
    i18n.setLang('pt');
    expect(i18n.t('nav.shelf')).toBe('Estante');
  });

  it('preenche valores e escolhe o plural', () => {
    i18n.setLang('pt');
    expect(i18n.t('search.none', { q: 'Duna' })).toBe('Nenhum livro encontrado para “Duna”.');
    expect(i18n.plural('common.books', 1)).toBe('1 livro');
    expect(i18n.plural('common.books', 3)).toBe('3 livros');
    i18n.setLang('en');
    expect(i18n.plural('book.spiceValue', 2)).toBe('2 peppers');
  });

  it('os dois idiomas têm exatamente as mesmas chaves', () => {
    const pt = Object.keys(DICTIONARY.pt).sort();
    const en = Object.keys(DICTIONARY.en).sort();
    expect(en.filter((k) => !pt.includes(k))).toEqual([]);
    expect(pt.filter((k) => !en.includes(k))).toEqual([]);
  });
});
