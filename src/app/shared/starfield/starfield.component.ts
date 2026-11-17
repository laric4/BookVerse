import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, ViewChild } from '@angular/core';

interface Star {
  x: number;
  y: number;
  /** Tamanho desenhado (px CSS), já incluindo o brilho em volta */
  size: number;
  /** Fase e velocidade do "pisca" */
  phase: number;
  speed: number;
  /** Camada de profundidade: estrelas mais próximas andam mais rápido */
  depth: number;
  sprite: number;
}

/** ~30 quadros por segundo bastam para estrelas lentas e gastam metade da CPU/GPU */
const FRAME_MS = 1000 / 30;
/** Área (px²) por estrela: quanto maior, menos estrelas */
const AREA_PER_STAR = 3200;
const MAX_STARS = 700;
/** Cores das estrelas: lilás (maioria), rosada e azulada */
const HUES = [270, 320, 220];

/**
 * Céu estrelado animado, fixo atrás do conteúdo.
 * As nuvens de nebulosa são CSS (só transform, que roda na GPU); as estrelas vão num canvas.
 * Para ficar leve: cada estrela é uma imagem pronta (sprite) copiada com drawImage, sem criar
 * gradientes por quadro; a animação roda a ~30 fps e para quando a aba fica oculta.
 */
@Component({
  selector: 'app-starfield',
  template: `
    <div class="nebula n1"></div>
    <div class="nebula n2"></div>
    <div class="nebula n3"></div>
    <canvas #canvas></canvas>
    <div class="vignette"></div>
  `,
  styleUrls: ['./starfield.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class StarfieldComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  private ctx: CanvasRenderingContext2D | null = null;
  private sprites: HTMLCanvasElement[] = [];
  private stars: Star[] = [];
  private frame = 0;
  private last = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private reduced = false;
  private resizeTimer = 0;
  /** Posição do mouse de -1 a 1 (alvo) e a posição suavizada que o fundo segue */
  private mouse = { x: 0, y: 0 };
  private eased = { x: 0, y: 0 };

  private readonly onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    this.mouse.x = (e.clientX / this.width) * 2 - 1;
    this.mouse.y = (e.clientY / this.height) * 2 - 1;
  };

  private readonly onResize = () => {
    // Espera o redimensionamento terminar antes de recriar as estrelas
    clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => this.resize(), 150);
  };

  private readonly onVisibility = () => {
    cancelAnimationFrame(this.frame);
    if (!document.hidden && !this.reduced) this.start();
  };

  constructor(
    private zone: NgZone,
    private host: ElementRef<HTMLElement>,
  ) {}

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;
    this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.ctx = this.canvasRef.nativeElement.getContext('2d');
    document.body.classList.add('starry');
    this.sprites = HUES.map((hue) => this.makeSprite(hue));
    this.resize();
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    if (!this.reduced) {
      this.zone.runOutsideAngular(() => window.addEventListener('pointermove', this.onPointer, { passive: true }));
      this.start();
    }
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.resizeTimer);
    if (typeof window === 'undefined') return;
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pointermove', this.onPointer);
    document.body.classList.remove('starry');
  }

  /** Fora da zona do Angular: o loop não dispara detecção de mudanças */
  private start(): void {
    this.zone.runOutsideAngular(() => {
      this.frame = requestAnimationFrame((t) => this.loop(t));
    });
  }

  private loop(time: number): void {
    this.frame = requestAnimationFrame((t) => this.loop(t));
    if (time - this.last < FRAME_MS) return;
    this.last = time;
    this.follow();
    this.draw(time);
  }

  /** Estrela com brilho, desenhada uma vez e reaproveitada em todos os quadros */
  private makeSprite(hue: number): HTMLCanvasElement {
    const size = 32;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    const h = size / 2;
    const grad = g.createRadialGradient(h, h, 0, h, h, h);
    grad.addColorStop(0, `hsla(${hue}, 80%, 97%, 1)`);
    grad.addColorStop(0.12, `hsla(${hue}, 85%, 90%, 0.95)`);
    grad.addColorStop(0.3, `hsla(${hue}, 90%, 80%, 0.25)`);
    grad.addColorStop(1, `hsla(${hue}, 90%, 75%, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  private resize(): void {
    const canvas = this.canvasRef.nativeElement;
    // Estrelas são pontinhos: 1.5x já fica nítido e evita um canvas enorme em telas retina
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    canvas.width = Math.round(this.width * this.dpr);
    canvas.height = Math.round(this.height * this.dpr);
    canvas.style.width = `${this.width}px`;
    canvas.style.height = `${this.height}px`;

    const count = Math.min(MAX_STARS, Math.round((this.width * this.height) / AREA_PER_STAR));
    this.stars = Array.from({ length: count }, () => {
      const depth = Math.random();
      const r = Math.random();
      return {
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size: 3 + depth * depth * 9,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 2,
        depth,
        sprite: r < 0.7 ? 0 : r < 0.85 ? 1 : 2,
      };
    });
    this.draw(this.last);
  }

  /** O fundo vai atrás do mouse devagar, como se estivesse boiando na água */
  private follow(): void {
    const dx = this.mouse.x - this.eased.x;
    const dy = this.mouse.y - this.eased.y;
    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return;
    this.eased.x += dx * 0.06;
    this.eased.y += dy * 0.06;
    // As nebulosas (CSS) leem essas variáveis
    const style = this.host.nativeElement.style;
    style.setProperty('--mx', this.eased.x.toFixed(3));
    style.setProperty('--my', this.eased.y.toFixed(3));
  }

  private draw(time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = time / 1000;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    for (const s of this.stars) {
      // Deriva lenta para a esquerda e um pouco para cima, com paralaxe
      const drift = this.reduced ? 0 : t * (2 + s.depth * 10);
      // Paralaxe com o mouse: estrelas próximas se deslocam mais
      const px = -this.eased.x * (6 + s.depth * 28);
      const py = -this.eased.y * (6 + s.depth * 28);
      const x = (((s.x - drift + px) % this.width) + this.width) % this.width;
      const y = (((s.y - drift * 0.25 + py) % this.height) + this.height) % this.height;
      const twinkle = this.reduced ? 0.8 : 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
      ctx.globalAlpha = (0.35 + s.depth * 0.65) * twinkle;
      ctx.drawImage(this.sprites[s.sprite], x - s.size / 2, y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }
}
