import { Component, OnInit, OnDestroy, AfterViewInit, ElementRef, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';

import { VisualizerService } from './visualizer.service';

export interface HomeFeature {
  path: string;
  title: string;
  description: string;
  /** Inline SVG path data (24x24 viewBox) rendered as a monochrome icon. */
  iconPaths: string[];
}

export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
  tone: 'accent' | 'dim' | 'faint';
}

export interface HomeFeatureGroup {
  id: string;
  label: string;
  description: string;
  features: HomeFeature[];
  /** Axis-aligned pixel-block illustration on a 32x32 grid. */
  art: PixelRect[];
}

@Component({
  selector: 'app-home',
  imports: [RouterModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class HomeComponent implements OnInit, OnDestroy, AfterViewInit {
  private observer: IntersectionObserver | null = null;
  private snapMain: HTMLElement | null = null;

  readonly featureGroups: HomeFeatureGroup[] = [
    {
      id: 'three-d',
      label: '3D & Visuals',
      description:
        'Real-time graphics rendered straight in the browser: globes, creatures, fractals, and procedural textures you can steer with your mouse, your voice, or plain text.',
      art: HomeComponent.buildGlobeArt(),
      features: [
        {
          path: '/earth',
          title: 'Earth',
          description: 'Real-time 3D globe with NASA/ESA imagery, clouds, night lights, and traffic.',
          iconPaths: [
            'M12 3.75a8.25 8.25 0 1 0 0 16.5 8.25 8.25 0 0 0 0-16.5Z',
            'M3.75 12h16.5',
            'M12 3.75c-2.2 2.3-3.4 5.1-3.4 8.25s1.2 5.95 3.4 8.25c2.2-2.3 3.4-5.1 3.4-8.25S14.2 6.05 12 3.75Z'
          ]
        },
        {
          path: '/three-d-experiment',
          title: '3D Experiment',
          description: 'A 3D creature that speaks the text you type via speech synthesis.',
          iconPaths: [
            'M12 2.75 20.25 7v10L12 21.25 3.75 17V7L12 2.75Zm0 2.3L5.75 8.2v7.6L12 19l6.25-3.2v-7.6L12 5.05Z',
            'm5.75 8.2 6.25 3.2 6.25-3.2M12 11.4v7.6'
          ]
        },
        {
          path: '/real3d',
          title: 'Real 3D',
          description: 'Webcam face tracking drives a fully interactive 3D scene.',
          iconPaths: [
            'M4 8V6a2 2 0 0 1 2-2h2',
            'M16 4h2a2 2 0 0 1 2 2v2',
            'M20 16v2a2 2 0 0 1-2 2h-2',
            'M8 20H6a2 2 0 0 1-2-2v-2',
            'M9.5 10.5h.01',
            'M14.5 10.5h.01',
            'M9.5 14.5a3.5 3.5 0 0 0 5 0'
          ]
        },
        {
          path: '/fractals',
          title: 'Fractals',
          description: 'Explore the Mandelbrot and Julia sets with smooth zooming.',
          iconPaths: [
            'M12 3.5 20.5 12 12 20.5 3.5 12 12 3.5Z',
            'M12 7.75 16.25 12 12 16.25 7.75 12 12 7.75Z',
            'M12 10.5 13.5 12 12 13.5 10.5 12 12 10.5Z'
          ]
        },
        {
          path: '/text-generator',
          title: '3D Text Generator',
          description: 'Extruded 3D text with procedural textures and effects.',
          iconPaths: [
            'M5 6.75a.75.75 0 0 1 .75-.75h12.5a.75.75 0 0 1 0 1.5H5a.75.75 0 0 1-.75-.75Z',
            'M12 7.5V19',
            'M8.5 19h7'
          ]
        }
      ]
    },
    {
      id: 'games',
      label: 'Games',
      description:
        'Small, polished browser games — keyboard or touch, no installs.',
      art: HomeComponent.buildGamesArt(),
      features: [
        {
          path: '/games/tetris',
          title: 'Tetris',
          description: 'Classic 10×20 Tetris — keyboard or touch, with synthesized sounds.',
          iconPaths: [
            'M4.5 6.5h15v4.5h-15Z',
            'M10.5 11h3v7h-3Z'
          ]
        },
        {
          path: '/games/snake',
          title: 'Snake 3D',
          description: 'Classic Snake rendered as 3D cubes — keyboard or touch, with synthesized sounds.',
          iconPaths: [
            'M12 2.75 20.25 7v10L12 21.25 3.75 17V7L12 2.75Zm0 2.3L5.75 8.2v7.6L12 19l6.25-3.2v-7.6L12 5.05Z',
            'M4.5 12h3v3h-3zM10.5 12h3v3h-3zM16.5 12h3v3h-3z'
          ]
        }
      ]
    },
    {
      id: 'finance',
      label: 'Finance',
      description:
        'Market data with attitude: candlestick charts, live gold comparisons, and calculators that turn raw numbers into decisions.',
      art: HomeComponent.buildChartArt(),
      features: [
        {
          path: '/experiment',
          title: 'Stocks Experiment',
          description: 'Candlestick and multi-line charts for market data.',
          iconPaths: [
            'M4.75 4.5a.75.75 0 0 1 1.5 0v14.25h13a.75.75 0 0 1 0 1.5H5.5a1.75 1.75 0 0 1-.75-1.75V4.5Z',
            'M9 13.5v-4',
            'M13 16.5v-8',
            'M17 11.5v-3'
          ]
        },
        {
          path: '/reportCalc',
          title: 'Gold Calculator',
          description: 'Compare gold purchases against live prices.',
          iconPaths: [
            'M12 3.75a8.25 8.25 0 1 0 0 16.5 8.25 8.25 0 0 0 0-16.5Z',
            'M14.75 9.25c-.5-.9-1.5-1.4-2.75-1.4-1.7 0-2.9.9-2.9 2.1 0 1.1.9 1.6 2.6 2 1.9.4 3.1 1 3.1 2.3 0 1.3-1.3 2.2-3 2.2-1.4 0-2.5-.6-3-1.6',
            'M12 6.5v11'
          ]
        }
      ]
    },
    {
      id: 'utilities',
      label: 'Utilities',
      description:
        'Fast, focused everyday tools. No accounts, no fluff — open them, use them, close them.',
      art: HomeComponent.buildCalculatorArt(),
      features: [
        {
          path: '/calculator',
          title: 'Calculator',
          description: 'A quick, no-frills everyday calculator.',
          iconPaths: [
            'M6 2.75A2.25 2.25 0 0 0 3.75 5v14A2.25 2.25 0 0 0 6 21.25h12A2.25 2.25 0 0 0 20.25 19V5A2.25 2.25 0 0 0 18 2.75H6Zm0 1.5h12c.41 0 .75.34.75.75v14a.75.75 0 0 1-.75.75H6a.75.75 0 0 1-.75-.75V5c0-.41.34-.75.75-.75Zm2 2.5a.75.75 0 0 0 0 1.5h8a.75.75 0 0 0 0-1.5H8Zm0 4a.75.75 0 0 0 0 1.5h3.5a.75.75 0 0 0 0-1.5H8Z'
          ]
        }
      ]
    }
  ];

  constructor(
    private visualizer: VisualizerService,
    private elementRef: ElementRef<HTMLElement>
  ) {}

  ngOnInit(): void {
    this.visualizer.startVisualization();
  }

  /** Scrolls the first feature band into view inside `main` (the app scroller). */
  scrollToLanding(event: MouseEvent): void {
    event.preventDefault();
    document.getElementById('band-three-d')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  ngAfterViewInit(): void {
    const main = document.querySelector('main');
    if (
      main &&
      (typeof window.matchMedia !== 'function' ||
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      main.style.scrollSnapType = 'y mandatory';
      this.snapMain = main;
    }

    if (!('IntersectionObserver' in window)) {
      return;
    }

    this.observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            this.observer?.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.15 }
    );

    this.elementRef.nativeElement.querySelectorAll('.reveal').forEach(el => this.observer?.observe(el));
  }

  ngOnDestroy(): void {
    if (this.snapMain) {
      this.snapMain.style.scrollSnapType = '';
      this.snapMain = null;
    }
    this.observer?.disconnect();
    this.observer = null;
    this.visualizer.stopVisualization();
  }

  private static buildGlobeArt(): PixelRect[] {
    const rects: PixelRect[] = [];
    const cx = 16;
    const cy = 16;
    const r = 13;

    // Midpoint-circle outline with 8-way symmetry.
    let x = r;
    let y = 0;
    let err = 1 - r;
    while (x >= y) {
      const px = (dx: number, dy: number) =>
        rects.push({ x: cx + dx, y: cy + dy, w: 1, h: 1, tone: 'accent' });
      px(x, y);
      px(-x, y);
      px(x, -y);
      px(-x, -y);
      px(y, x);
      px(-y, x);
      px(y, -x);
      px(-y, -x);
      y++;
      if (err < 0) {
        err += 2 * y + 1;
      } else {
        x--;
        err += 2 * (y - x + 1);
      }
    }

    // Equator and two latitudes.
    rects.push({ x: 4, y: 16, w: 25, h: 1, tone: 'dim' });
    rects.push({ x: 6, y: 10, w: 21, h: 1, tone: 'dim' });
    rects.push({ x: 6, y: 22, w: 21, h: 1, tone: 'dim' });
    // Meridian.
    rects.push({ x: 16, y: 4, w: 1, h: 25, tone: 'dim' });
    // Faint stars.
    for (const [sx, sy] of [
      [1, 3],
      [30, 7],
      [2, 26],
      [28, 1],
      [5, 30]
    ]) {
      rects.push({ x: sx, y: sy, w: 1, h: 1, tone: 'faint' });
    }
    return rects;
  }

  private static buildGamesArt(): PixelRect[] {
    const rects: PixelRect[] = [];

    // Motion lines above the falling piece.
    rects.push({ x: 11, y: 2, w: 1, h: 3, tone: 'faint' });
    rects.push({ x: 16, y: 1, w: 1, h: 4, tone: 'faint' });
    rects.push({ x: 20, y: 2, w: 1, h: 3, tone: 'faint' });

    // Falling T-tetromino.
    rects.push({ x: 10, y: 6, w: 12, h: 3, tone: 'accent' });
    rects.push({ x: 14, y: 9, w: 4, h: 3, tone: 'accent' });

    // A small pile of locked blocks.
    rects.push({ x: 6, y: 24, w: 4, h: 3, tone: 'dim' });
    rects.push({ x: 12, y: 24, w: 4, h: 3, tone: 'faint' });
    rects.push({ x: 18, y: 24, w: 4, h: 3, tone: 'dim' });

    // Ground line.
    rects.push({ x: 4, y: 27, w: 24, h: 1, tone: 'dim' });
    return rects;
  }

  private static buildChartArt(): PixelRect[] {
    const rects: PixelRect[] = [];

    // Axes.
    rects.push({ x: 3, y: 3, w: 1, h: 26, tone: 'faint' });
    rects.push({ x: 3, y: 28, w: 27, h: 1, tone: 'faint' });

    // Candles: wick + body.
    const candles: { x: number; wickTop: number; wickH: number; bodyTop: number; bodyH: number; tone: 'accent' | 'dim' }[] = [
      { x: 6, wickTop: 13, wickH: 14, bodyTop: 17, bodyH: 7, tone: 'accent' },
      { x: 12, wickTop: 8, wickH: 16, bodyTop: 12, bodyH: 8, tone: 'accent' },
      { x: 18, wickTop: 10, wickH: 16, bodyTop: 15, bodyH: 7, tone: 'dim' },
      { x: 24, wickTop: 5, wickH: 15, bodyTop: 8, bodyH: 8, tone: 'accent' }
    ];
    for (const c of candles) {
      rects.push({ x: c.x + 1, y: c.wickTop, w: 1, h: c.wickH, tone: c.tone });
      rects.push({ x: c.x, y: c.bodyTop, w: 3, h: c.bodyH, tone: c.tone });
    }
    return rects;
  }

  private static buildCalculatorArt(): PixelRect[] {
    const rects: PixelRect[] = [];

    // Body outline.
    rects.push({ x: 8, y: 2, w: 16, h: 1, tone: 'accent' });
    rects.push({ x: 8, y: 29, w: 16, h: 1, tone: 'accent' });
    rects.push({ x: 8, y: 2, w: 1, h: 28, tone: 'accent' });
    rects.push({ x: 23, y: 2, w: 1, h: 28, tone: 'accent' });

    // Screen.
    rects.push({ x: 10, y: 4, w: 12, h: 5, tone: 'dim' });

    // 3x4 button grid; the bottom-right key is the accent one.
    const cols = [10, 15, 20];
    const rows = [12, 16, 20, 24];
    for (let ri = 0; ri < rows.length; ri++) {
      for (let ci = 0; ci < cols.length; ci++) {
        const isAccentKey = ri === rows.length - 1 && ci === cols.length - 1;
        rects.push({
          x: cols[ci],
          y: rows[ri],
          w: 3,
          h: 2,
          tone: isAccentKey ? 'accent' : 'faint'
        });
      }
    }
    return rects;
  }
}