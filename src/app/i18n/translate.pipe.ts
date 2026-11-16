import { Pipe, PipeTransform } from '@angular/core';
import { I18nService, Params } from './i18n.service';

/**
 * {{ 'nav.home' | t }}  ·  {{ 'search.none' | t: { q: termo } }}
 * Impuro de propósito: precisa reavaliar quando o idioma muda (a busca no dicionário é barata).
 */
@Pipe({
    name: 't', pure: false,
    standalone: false
})
export class TranslatePipe implements PipeTransform {
  constructor(private i18n: I18nService) {}

  transform(key: string, params?: Params): string {
    return this.i18n.t(key, params);
  }
}

/** {{ 'common.books' | tp: count }} → "1 livro" / "3 livros" */
@Pipe({
    name: 'tp', pure: false,
    standalone: false
})
export class PluralPipe implements PipeTransform {
  constructor(private i18n: I18nService) {}

  transform(key: string, n: number, params?: Params): string {
    return this.i18n.plural(key, n, params);
  }
}
