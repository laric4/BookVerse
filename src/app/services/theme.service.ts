import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { loadJson, saveJson } from './storage';

const KEY = 'marcador:tema';

/** "bordo" é o visual padrão (hoje roxo; o nome ficou por compatibilidade com o que já está salvo); "escuro" deixa tudo quase preto, para ler à noite. */
export type Theme = 'bordo' | 'escuro';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly state = new BehaviorSubject<Theme>(loadJson<Theme>(KEY, 'bordo') === 'escuro' ? 'escuro' : 'bordo');
  readonly theme$ = this.state.asObservable();

  constructor() {
    this.apply(this.state.value);
  }

  get value(): Theme {
    return this.state.value;
  }

  toggle(): void {
    const next: Theme = this.state.value === 'escuro' ? 'bordo' : 'escuro';
    this.state.next(next);
    saveJson(KEY, next);
    this.apply(next);
  }

  private apply(theme: Theme): void {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset['theme'] = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'escuro' ? '#06040c' : '#0e0a1c');
  }
}
