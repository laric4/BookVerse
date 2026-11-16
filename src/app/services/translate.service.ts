import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, concatMap, defer, from as rxFrom, map, of, tap, toArray } from 'rxjs';
import { loadJson, saveJson } from './storage';

const KEY = 'marcador:traducoes:v1';
/** Limite do MyMemory por requisição é 500 bytes; deixamos folga para acentos. */
const CHUNK = 420;
/** Para não gastar a cota diária gratuita com sinopses enormes. */
const MAX_TEXT = 3000;
/** Quantas traduções guardar no navegador. */
const MAX_CACHE = 150;

type Cache = Record<string, string>;

interface ChromeTranslator {
  translate(text: string): Promise<string>;
}
interface ChromeTranslatorApi {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(o: { sourceLanguage: string; targetLanguage: string }): Promise<ChromeTranslator>;
}

/** Hash curto para usar o texto como chave do cache. */
function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + text.length.toString(36);
}

/** Divide em pedaços pequenos sem cortar frases (e sem perder as quebras de parágrafo). */
function chunks(text: string): string[] {
  const out: string[] = [];
  text.split(/(\n+)/).forEach((part) => {
    if (!part.trim()) {
      if (out.length) out[out.length - 1] += part;
      return;
    }
    const sentences = part.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [part];
    let current = '';
    sentences.forEach((s) => {
      if ((current + s).length > CHUNK && current) {
        out.push(current);
        current = '';
      }
      // Frase gigante sem pontuação: corta por espaço
      while (s.length > CHUNK) {
        const cut = s.lastIndexOf(' ', CHUNK) > 0 ? s.lastIndexOf(' ', CHUNK) : CHUNK;
        out.push(s.slice(0, cut));
        s = s.slice(cut);
      }
      current += s;
    });
    if (current) out.push(current);
  });
  return out;
}

/**
 * Tradução automática de textos (sinopses).
 * 1º tenta o tradutor embutido do Chrome (roda no próprio computador, sem internet);
 * se não houver, usa o serviço gratuito MyMemory. O resultado fica guardado no navegador.
 */
@Injectable({ providedIn: 'root' })
export class TranslateService {
  private cache: Cache = loadJson<Cache>(KEY, {});

  constructor(private http: HttpClient) {}

  /** Retorna o texto traduzido, ou `null` se não foi possível traduzir. */
  translate(text: string, from = 'en', to = 'pt'): Observable<string | null> {
    const source = text.length > MAX_TEXT ? text.slice(0, text.lastIndexOf('.', MAX_TEXT) + 1 || MAX_TEXT) : text;
    const key = `${from}>${to}:${hash(source)}`;
    if (this.cache[key]) return of(this.cache[key]);

    return defer(() => rxFrom(this.browserTranslate(source, from, to))).pipe(
      concatMap((local) => (local ? of(local) : this.myMemory(source, from, to))),
      catchError(() => of(null)),
      tap((result) => result && this.remember(key, result)),
    );
  }

  private async browserTranslate(text: string, from: string, to: string): Promise<string | null> {
    const api = (globalThis as unknown as { Translator?: ChromeTranslatorApi }).Translator;
    if (!api) return null;
    try {
      const opts = { sourceLanguage: from, targetLanguage: to };
      if ((await api.availability(opts)) !== 'available') return null;
      const translator = await api.create(opts);
      return await translator.translate(text);
    } catch {
      return null;
    }
  }

  private myMemory(text: string, from: string, to: string): Observable<string | null> {
    const pair = `${from}|${to === 'pt' ? 'pt-BR' : to}`;
    return rxFrom(chunks(text)).pipe(
      concatMap((q) =>
        this.http
          .get<{ responseStatus: number | string; quotaFinished?: boolean; responseData?: { translatedText?: string } }>(
            'https://api.mymemory.translated.net/get',
            { params: { q: q.trim(), langpair: pair } },
          )
          .pipe(
            map((r) => {
              const t = r.responseData?.translatedText;
              if (Number(r.responseStatus) !== 200 || r.quotaFinished || !t) throw new Error('translation failed');
              // Mantém as quebras de linha/espaços que estavam no fim do pedaço
              return t + (q.match(/\s+$/)?.[0] ?? '');
            }),
          ),
      ),
      toArray(),
      map((parts) => parts.join('').trim()),
    );
  }

  private remember(key: string, value: string): void {
    const keys = Object.keys(this.cache);
    if (keys.length >= MAX_CACHE) delete this.cache[keys[0]];
    this.cache[key] = value;
    saveJson(KEY, this.cache);
  }
}

