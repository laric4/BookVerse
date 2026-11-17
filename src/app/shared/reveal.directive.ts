import { AfterViewInit, Directive, ElementRef, Input, NgZone, OnDestroy, Renderer2 } from '@angular/core';

/**
 * Faz o elemento surgir com animação quando entra na tela ao rolar a página.
 * Uso: <div appReveal [revealDelay]="200">. O visual fica em styles.css (.reveal / .revealed).
 */
@Directive({
  selector: '[appReveal]',
  standalone: false,
})
export class RevealDirective implements AfterViewInit, OnDestroy {
  /** Atraso em ms, para animar itens de uma lista em sequência */
  @Input() revealDelay = 0;

  private observer?: IntersectionObserver;

  constructor(
    private el: ElementRef<HTMLElement>,
    private renderer: Renderer2,
    private zone: NgZone,
  ) {}

  ngAfterViewInit(): void {
    const node = this.el.nativeElement;
    this.renderer.addClass(node, 'reveal');
    if (this.revealDelay) this.renderer.setStyle(node, 'transition-delay', `${this.revealDelay}ms`);

    if (typeof IntersectionObserver === 'undefined') {
      this.renderer.addClass(node, 'revealed');
      return;
    }
    this.zone.runOutsideAngular(() => {
      this.observer = new IntersectionObserver(
        (items) => {
          if (items.some((i) => i.isIntersecting)) {
            this.renderer.addClass(node, 'revealed');
            this.observer?.disconnect();
            // Depois de surgir, tira o atraso para o hover não ficar lento
            if (this.revealDelay) setTimeout(() => this.renderer.removeStyle(node, 'transition-delay'), this.revealDelay + 900);
          }
        },
        { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
      );
      this.observer.observe(node);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
