import { AfterViewInit, Directive, ElementRef, Input, NgZone, OnChanges, OnDestroy } from '@angular/core';

/**
 * Descobre quantas colunas a estante (grid) tem agora e quantos espaços sobram na última
 * prateleira, para preencher com enfeites e a estante nunca ficar "banguela".
 * Uso: <div class="shelf" appShelfFill [count]="livros.length" #fill="shelfFill">
 *        ... <div *ngFor="let f of fill.slots"> (enfeite)
 */
@Directive({
  selector: '[appShelfFill]',
  exportAs: 'shelfFill',
  standalone: false,
})
export class ShelfFillDirective implements AfterViewInit, OnChanges, OnDestroy {
  /** Quantos livros a estante tem */
  @Input() count = 0;

  /** Um item por espaço vazio (o valor é o índice, para variar o enfeite) */
  slots: number[] = [];

  private columns = 0;
  private observer?: ResizeObserver;

  constructor(
    private el: ElementRef<HTMLElement>,
    private zone: NgZone,
  ) {}

  ngAfterViewInit(): void {
    if (typeof ResizeObserver === 'undefined') return;
    this.zone.runOutsideAngular(() => {
      this.observer = new ResizeObserver(() => this.measure());
      this.observer.observe(this.el.nativeElement);
    });
  }

  ngOnChanges(): void {
    this.update();
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  private measure(): void {
    // O valor calculado lista uma medida por coluna: "118px 118px 118px"
    const cols = getComputedStyle(this.el.nativeElement).gridTemplateColumns.split(' ').filter(Boolean).length;
    if (cols !== this.columns) {
      this.columns = cols;
      this.zone.run(() => this.update());
    }
  }

  private update(): void {
    const cols = this.columns;
    const empty = cols && this.count ? (cols - (this.count % cols)) % cols : 0;
    if (empty !== this.slots.length) this.slots = Array.from({ length: empty }, (_, i) => i);
  }
}
