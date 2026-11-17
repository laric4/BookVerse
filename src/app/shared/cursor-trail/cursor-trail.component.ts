import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, ViewChild } from '@angular/core';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 1 → 0 */
  life: number;
  /** Quanto da vida perde por segundo */
  decay: number;
  size: number;
  sprite: number;
}

const MAX_SPARKS = 220;
/** Distância (px) entre faíscas ao longo do caminho do mouse */
const STEP = 7;

/**
 * Rastro de brilhos que segue o mouse. Fica por cima da página sem bloquear cliques.
 * Só funciona com mouse (no toque não faz sentido) e só anima enquanto há brilho na tela.
 */
@Component({
  selector: 'app-cursor-trail',
  template: '<canvas #canvas></canvas>',
  styles: [
    `
      :host {
        position: fixed;
        inset: 0;
        z-index: 50;
        pointer-events: none;
      }
      canvas {
        display: block;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class CursorTrailComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  private ctx: CanvasRenderingContext2D | null = null;
  private sprites: HTMLCanvasElement[] = [];
  private sparks: Spark[] = [];
  private frame = 0;
  private running = false;
  private lastTime = 0;
  private lastX: number | null = null;
  private lastY = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;

  private readonly onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    this.emit(e.clientX, e.clientY);
  };
  private readonly onLeave = () => (this.lastX = null);
  private readonly onResize = () => this.resize();

  constructor(private zone: NgZone) {}

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const hasMouse = window.matchMedia?.('(pointer: fine)').matches ?? true;
    if (reduced || !hasMouse) return;

    this.ctx = this.canvasRef.nativeElement.getContext('2d');
    // Brilho redondo lilás, rosado e um quase branco
    this.sprites = [
      this.makeGlow(270),
      this.makeGlow(310),
      this.makeGlow(250, 95),
      this.makeStar(),
    ];
    this.resize();
    this.zone.runOutsideAngular(() => {
      window.addEventListener('pointermove', this.onMove, { passive: true });
      document.addEventListener('pointerleave', this.onLeave);
      window.addEventListener('resize', this.onResize);
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    if (typeof window === 'undefined') return;
    window.removeEventListener('pointermove', this.onMove);
    document.removeEventListener('pointerleave', this.onLeave);
    window.removeEventListener('resize', this.onResize);
  }

  private resize(): void {
    const canvas = this.canvasRef.nativeElement;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    canvas.width = Math.round(this.width * this.dpr);
    canvas.height = Math.round(this.height * this.dpr);
    canvas.style.width = `${this.width}px`;
    canvas.style.height = `${this.height}px`;
  }

  /** Solta faíscas ao longo do caminho desde a última posição, para o rastro não ter buracos */
  private emit(x: number, y: number): void {
    if (this.lastX === null) {
      this.lastX = x;
      this.lastY = y;
    }
    const dx = x - this.lastX;
    const dy = y - this.lastY;
    const steps = Math.min(12, Math.max(1, Math.floor(Math.hypot(dx, dy) / STEP)));
    for (let i = 1; i <= steps; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const r = Math.random();
      this.sparks.push({
        x: this.lastX + (dx * i) / steps + (Math.random() - 0.5) * 6,
        y: this.lastY + (dy * i) / steps + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30 + 12,
        life: 1,
        decay: 1.1 + Math.random() * 0.9,
        size: 10 + Math.random() * 16,
        // De vez em quando uma estrelinha de 4 pontas
        sprite: r < 0.12 ? 3 : r < 0.5 ? 0 : r < 0.8 ? 1 : 2,
      });
    }
    this.lastX = x;
    this.lastY = y;
    if (!this.running) {
      this.running = true;
      this.lastTime = performance.now();
      this.frame = requestAnimationFrame((t) => this.loop(t));
    }
  }

  private loop(time: number): void {
    const dt = Math.min(0.05, (time - this.lastTime) / 1000);
    this.lastTime = time;
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = 'lighter';

    let alive = 0;
    for (const s of this.sparks) {
      s.life -= s.decay * dt;
      if (s.life <= 0) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.96;
      this.sparks[alive++] = s;
      const size = s.size * (0.4 + s.life * 0.6);
      ctx.globalAlpha = s.life * s.life;
      ctx.drawImage(this.sprites[s.sprite], s.x - size / 2, s.y - size / 2, size, size);
    }
    this.sparks.length = alive;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    if (alive) {
      this.frame = requestAnimationFrame((t) => this.loop(t));
    } else {
      // Nada brilhando: para o loop até o mouse mexer de novo
      this.running = false;
      ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  private makeGlow(hue: number, light = 80): HTMLCanvasElement {
    const size = 32;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    const h = size / 2;
    const grad = g.createRadialGradient(h, h, 0, h, h, h);
    grad.addColorStop(0, `hsla(${hue}, 100%, 97%, 1)`);
    grad.addColorStop(0.2, `hsla(${hue}, 95%, ${light}%, 0.8)`);
    grad.addColorStop(0.55, `hsla(${hue}, 90%, 60%, 0.18)`);
    grad.addColorStop(1, `hsla(${hue}, 90%, 50%, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  /** Estrelinha de 4 pontas */
  private makeStar(): HTMLCanvasElement {
    const size = 32;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    const h = size / 2;
    const glow = g.createRadialGradient(h, h, 0, h, h, h);
    glow.addColorStop(0, 'rgba(255, 245, 255, 0.9)');
    glow.addColorStop(0.3, 'rgba(210, 170, 255, 0.25)');
    glow.addColorStop(1, 'rgba(210, 170, 255, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, size, size);
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(h, 0);
    g.quadraticCurveTo(h, h, size, h);
    g.quadraticCurveTo(h, h, h, size);
    g.quadraticCurveTo(h, h, 0, h);
    g.quadraticCurveTo(h, h, h, 0);
    g.fill();
    return c;
  }
}
