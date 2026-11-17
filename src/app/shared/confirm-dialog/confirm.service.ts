import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface ConfirmRequest {
  /** Textos já traduzidos */
  title: string;
  message?: string;
  confirmText: string;
  cancelText: string;
  /** Pinta o botão de confirmar como ação destrutiva */
  danger?: boolean;
  resolve: (ok: boolean) => void;
}

export type ConfirmOptions = Omit<ConfirmRequest, 'resolve'>;

/**
 * Janela de confirmação do próprio site, no lugar do confirm() do navegador.
 * Uso: if (!(await confirmService.ask({ ... }))) return;
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly request$ = new BehaviorSubject<ConfirmRequest | null>(null);

  ask(options: ConfirmOptions): Promise<boolean> {
    // Se já havia uma pergunta aberta, ela conta como "cancelar"
    this.request$.value?.resolve(false);
    return new Promise((resolve) => this.request$.next({ ...options, resolve }));
  }

  answer(ok: boolean): void {
    const req = this.request$.value;
    if (!req) return;
    this.request$.next(null);
    req.resolve(ok);
  }
}
