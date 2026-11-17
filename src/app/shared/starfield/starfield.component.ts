import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, ViewChild } from '@angular/core';

interface Star {
  x: number;
  y: number;
  r: number;
  /** Fase e velocidade do "pisca" */
  phase: number;
  speed: number;
  /** Camada de profundidade: estrelas mais próximas andam mais rápido */
  depth: number;
  hue: number;
}

/**
 * Céu estrelado animado, fixo atrás do conteúdo.
 * As nuvens de nebulosa são CSS; as estrelas são desenhadas num canvas (piscam e andam devagar).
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

  private stars: Star[] = [];
  private frame = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private reduced = false;
  private readonly onResize = () => this.resize();

  constructor(private zone: NgZone) {}

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;
    this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.resize();
    window.addEventListener('resize', this.onResize);
    // Fora da zona do Angular: o loop de animação não dispara detecção de mudanças
    this.zone.runOutsideAngular(() => {
      if (this.reduced) this.draw(0);
      else this.frame = requestAnimationFrame((t) => this.loop(t));
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    if (typeof window !== 'undefined') window.removeEventListener('resize', this.onResize);
  }

  private resize(): void {
    const canvas = this.canvasRef.nativeElement;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    canvas.width = this.width * this.dpr;
    canvas.height = this.height * this.dpr;
    canvas.style.width = `${this.width}px`;
    canvas.style.height = `${this.height}px`;

    const count = Math.round((this.width * this.height) / 2600);
    this.stars = Array.from({ length: count }, () => {
      const depth = Math.random();
      return {
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 0.3 + depth * depth * 1.5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 2,
        depth,
        // Maioria branca/lilás, algumas rosadas ou azuladas
        hue: Math.random() < 0.7 ? 270 : Math.random() < 0.5 ? 320 : 220,
      };
    });
    if (this.reduced) this.draw(0);
  }

  private loop(time: number): void {
    this.draw(time);
    this.frame = requestAnimationFrame((t) => this.loop(t));
  }

  private draw(time: number): void {
    const ctx = this.canvasRef.nativeElement.getContext('2d');
    if (!ctx) return;
    const t = time / 1000;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    for (const s of this.stars) {
      // Deriva lenta para a esquerda e um pouco para cima, com paralaxe
      const drift = this.reduced ? 0 : t * (2 + s.depth * 10);
      const x = (((s.x - drift) % this.width) + this.width) % this.width;
      const y = (((s.y - drift * 0.25) % this.height) + this.height) % this.height;
      const twinkle = this.reduced ? 0.8 : 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
      const alpha = (0.35 + s.depth * 0.65) * twinkle;

      ctx.beginPath();
      ctx.fillStyle = `hsla(${s.hue}, 80%, 92%, ${alpha})`;
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();

      // Estrelas maiores ganham um brilho em volta
      if (s.r > 1.3) {
        const glow = ctx.createRadialGradient(x, y, 0, x, y, s.r * 5);
        glow.addColorStop(0, `hsla(${s.hue}, 90%, 85%, ${alpha * 0.45})`);
        glow.addColorStop(1, 'hsla(270, 90%, 80%, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, s.r * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
