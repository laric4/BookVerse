import { Directive, Input, OnDestroy } from '@angular/core';

/**
 * Pinta o fundo do site inteiro com a cor do perfil enquanto a página estiver aberta.
 * Ao sair do perfil, o fundo volta ao tema normal.
 */
@Directive({
  selector: '[appPageColor]',
  standalone: false,
})
export class PageColorDirective implements OnDestroy {
  @Input() set appPageColor(color: string | null | undefined) {
    if (typeof document === 'undefined') return;
    const body = document.body;
    if (color) {
      body.style.setProperty('--page-color', color);
      body.classList.add('page-colored');
    } else {
      this.clear();
    }
  }

  ngOnDestroy(): void {
    this.clear();
  }

  private clear(): void {
    if (typeof document === 'undefined') return;
    document.body.style.removeProperty('--page-color');
    document.body.classList.remove('page-colored');
  }
}
