import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { loadJson, saveJson } from '../services/storage';
import { DICTIONARY, Lang } from './dictionary';

const KEY = 'marcador:idioma';

export type Params = Record<string, string | number>;

/** Tradução em tempo de execução (troca de idioma sem recarregar a página). */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly state = new BehaviorSubject<Lang>(this.initial());
  readonly lang$ = this.state.asObservable();

  constructor() {
    this.applyToDocument(this.state.value);
  }

  get lang(): Lang {
    return this.state.value;
  }

  /** Locale para datas e números (Intl). */
  get locale(): string {
    return this.lang === 'pt' ? 'pt-BR' : 'en-US';
  }

  setLang(lang: Lang): void {
    this.state.next(lang);
    saveJson(KEY, lang);
    this.applyToDocument(lang);
  }

  t(key: string, params?: Params): string {
    const text = DICTIONARY[this.lang][key] ?? DICTIONARY.pt[key] ?? key;
    return params ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? '')) : text;
  }

  /** Escolhe "<key>.one" ou "<key>.other" conforme n, e preenche {n}. */
  plural(key: string, n: number, params?: Params): string {
    return this.t(`${key}.${n === 1 ? 'one' : 'other'}`, { n, ...params });
  }

  number(value: number, decimals = 0): string {
    return value.toLocaleString(this.locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }

  date(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
    // "yyyy-mm-dd" é tratado como data local, não UTC (evita mostrar o dia anterior)
    const d = /^\d{4}-\d{2}-\d{2}$/.test(iso)
      ? new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)))
      : new Date(iso);
    return d.toLocaleDateString(this.locale, opts);
  }

  private initial(): Lang {
    const saved = loadJson<Lang | null>(KEY, null);
    if (saved === 'pt' || saved === 'en') return saved;
    return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('pt') ? 'pt' : 'en';
  }

  private applyToDocument(lang: Lang): void {
    if (typeof document !== 'undefined') document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  }
}
