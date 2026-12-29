import * as THREE from 'three';
import { PERSONAL } from '@/data/personal';
import { PROJECTS } from '@/data/projects';
import { SKILLS } from '@/data/skills';
import { PALETTE, PAVILIONS } from './layout';

/** All canvas and image textures, made once before the first frame. */
export interface Textures {
  cover: THREE.Texture;
  pageL: THREE.Texture;
  pageR: THREE.Texture;
  titles: THREE.Texture[];
  quotes: THREE.Texture[];
  skills: THREE.Texture;
  windows: THREE.Texture;
  art: THREE.Texture[];
  halo: THREE.Texture;
}

let family = 'sans-serif';
const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;

type Ctx = CanvasRenderingContext2D;

function paint(w: number, h: number, draw: (ctx: Ctx) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fontStretch = 'expanded';
  draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

function wrap(ctx: Ctx, text: string, maxW: number) {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(test).width > maxW) {
        out.push(line);
        line = word;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

function fit(ctx: Ctx, text: string, weight: number, size: number, maxW: number) {
  ctx.font = font(weight, size);
  const w = ctx.measureText(text).width;
  if (w > maxW) ctx.font = font(weight, Math.floor((size * maxW) / w));
}

export const QUOTES = [
  { text: 'First, solve the problem. Then, write the code.', by: 'John Johnson' },
  { text: 'Good programmers write code that humans can understand.', by: 'Martin Fowler' },
  { text: 'Simplicity is the soul of efficiency.', by: 'Austin Freeman' },
  { text: 'Talk is cheap. Show me the code.', by: 'Linus Torvalds' },
];

export const SKILL_CELLS = { cols: 3, rows: 2, w: 768, h: 320 };

const breathe = () => new Promise((r) => setTimeout(r, 0));

/** Four prints for the gallery: ideas every programmer works with, as fine-line plates on cotton paper. */
function posters() {
  const W = 1200;
  const H = 1600;
  const INK = '#1a1b1d';
  const RUST = '#a4482a';
  const print = (bg: string, fg: string, title: string, line: string, draw: (x: Ctx) => void) =>
    paint(W, H, (x) => {
      x.fillStyle = '#efebe3';
      x.fillRect(0, 0, W, H);
      x.fillStyle = bg;
      x.fillRect(96, 96, W - 192, 1130);
      x.save();
      x.beginPath();
      x.rect(96, 96, W - 192, 1130);
      x.clip();
      x.strokeStyle = x.fillStyle = fg;
      x.lineCap = 'butt';
      draw(x);
      x.restore();
      x.fillStyle = INK;
      x.font = font(600, 92);
      x.fillText(title, 92, 1372);
      x.font = font(400, 42);
      x.fillText(line, 96, 1448);
    });

  return [
    print('#17191c', '#e9e2d4', 'Recursion', 'A doorway inside a doorway.', (x) => {
      for (let i = 0; i < 26; i++) {
        const k = Math.pow(0.875, i);
        const w = 860 * k;
        const h = 1010 * k;
        const cx = 600 + Math.sin(i * 0.12) * 26;
        x.lineWidth = Math.max(1.2, 5 * k);
        x.globalAlpha = 0.35 + 0.65 * (i / 26);
        x.strokeRect(cx - w / 2, 1150 - h - (1 - k) * 210, w, h);
      }
      x.globalAlpha = 1;
      x.fillStyle = '#e3a05f';
      x.fillRect(607, 905, 14, 18);
    }),
    print('#e2dbcd', INK, 'Branch', 'Leave, try it, come back.', (x) => {
      const n = 46;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const off = (t - 0.5) * 2;
        x.strokeStyle = i === 33 ? RUST : INK;
        x.lineWidth = i === 33 ? 7 : 2;
        x.beginPath();
        x.moveTo(600 + off * 24, 1226);
        x.lineTo(600 + off * 24, 1080);
        x.bezierCurveTo(600 + off * 24, 860, 600 + off * 440, 900, 600 + off * 440, 660);
        x.bezierCurveTo(600 + off * 440, 420, 600 + off * 24, 460, 600 + off * 24, 240);
        x.lineTo(600 + off * 24, 96);
        x.stroke();
      }
    }),
    print('#a4482a', '#f3e7d6', 'Loop', 'Run, test, fix. Again.', (x) => {
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        x.lineWidth = 2.6;
        x.beginPath();
        x.ellipse(600 + Math.cos(a) * 205, 660 + Math.sin(a) * 205, 205, 205, 0, 0, Math.PI * 2);
        x.stroke();
      }
    }),
    print('#d3cabb', INK, 'Stack', 'Last one on, first one off.', (x) => {
      const plate = (y: number, dx: number, fill: string) => {
        const p = (a: number, b: number) => [600 + dx + (a - b) * 360, y + (a + b) * 170] as const;
        x.fillStyle = fill;
        for (const [q, shade] of [[[p(1, -1), p(1, 1), [p(1, 1)[0], p(1, 1)[1] + 34], [p(1, -1)[0], p(1, -1)[1] + 34]], 0.75], [[p(-1, 1), p(1, 1), [p(1, 1)[0], p(1, 1)[1] + 34], [p(-1, 1)[0], p(-1, 1)[1] + 34]], 0.5], [[p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], 1]] as [readonly (readonly number[])[], number][]) {
          x.beginPath();
          q.forEach(([a, b], i) => (i ? x.lineTo((a - 600) * 0.62 + 600, b) : x.moveTo((a - 600) * 0.62 + 600, b)));
          x.closePath();
          x.fillStyle = fill;
          x.fill();
          x.fillStyle = `rgba(0,0,0,${(1 - shade) * 0.6})`;
          x.fill();
          x.strokeStyle = 'rgba(20,20,22,.55)';
          x.lineWidth = 2;
          x.stroke();
        }
      };
      for (let i = 0; i < 9; i++) plate(900 - i * 66, 0, i % 3 === 1 ? '#8d8577' : '#c0b6a5');
      plate(280, 46, RUST);
    }),
  ];
}

export async function prepareTextures(): Promise<Textures> {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim();
  if (v) family = `${v}, sans-serif`;
  await Promise.all([400, 500, 600].map((w) => document.fonts.load(font(w, 40)).catch(() => null)));

  const { ink, paper } = PALETTE;

  const cover = paint(768, 1024, (x) => {
    x.clearRect(0, 0, 768, 1024);
    x.fillStyle = '#d9b48a';
    x.font = font(500, 84);
    x.fillText('About', 72, 168);
    x.fillText('me', 72, 262);
    x.fillRect(72, 930, 120, 4);
  });

  const page = (draw: (x: Ctx) => void) =>
    paint(1536, 2049, (x) => {
      x.fillStyle = paper;
      x.fillRect(0, 0, 1536, 2049);
      x.scale(1.5, 1.5);
      draw(x);
    });

  const pageL = page((x) => {
    x.fillStyle = ink;
    x.font = font(600, 148);
    ['I make', 'slow', 'things', 'fast.'].forEach((l, i) => x.fillText(l, 84, 236 + i * 158));
    // a request getting quicker: the same distance in fewer, longer strides
    x.strokeStyle = ink;
    for (let r = 0; r < 9; r++) {
      const n = Math.round(46 * Math.pow(0.68, r)) + 1;
      x.lineWidth = 5;
      x.globalAlpha = 0.35 + r * 0.075;
      if (r === 8) x.strokeStyle = '#a4482a';
      for (let i = 0; i < n; i++) {
        const a = 84 + (856 * i) / n;
        x.beginPath();
        x.moveTo(a, 944 + r * 40);
        x.lineTo(a + (856 / n) * 0.72, 944 + r * 40);
        x.stroke();
      }
    }
    x.globalAlpha = 1;
  });

  const pageR = page((x) => {
    x.fillStyle = ink;
    x.font = font(600, 68);
    x.fillText('What I care about', 84, 190);
    let y = 330;
    PERSONAL.interests.forEach((item) => {
      x.fillStyle = 'rgba(18,19,21,.32)';
      x.fillRect(84, y - 66, 856, 2);
      x.fillStyle = ink;
      x.font = font(500, 51);
      const lines = wrap(x, item, 850);
      lines.forEach((l, i) => x.fillText(l, 84, y + 10 + i * 62));
      y += lines.length * 62 + 78;
    });
  });
  await breathe();

  const titles = PAVILIONS.map((v2, i) => {
    const project = PROJECTS.find((p) => p.id === v2.id)!;
    return paint(1024, 448, (x) => {
      x.fillStyle = v2.text;
      x.font = font(500, 60);
      x.fillText(`Room ${i + 1}`, 10, 110);
      fit(x, project.title, 600, 190, 1000);
      x.fillText(project.title, 4, 300);
    });
  });
  await breathe();

  const quotes = QUOTES.map((q, i) =>
    paint(1024, 1024, (x) => {
      x.fillStyle = i > 1 ? '#f3e9da' : '#211d19';
      x.font = font(600, 92);
      const lines = wrap(x, q.text, 1000);
      lines.forEach((l, j) => x.fillText(l, 6, 120 + j * 112));
      x.font = font(400, 44);
      x.fillText(q.by, 8, 120 + lines.length * 112 + 14);
    })
  );
  await breathe();

  const { w: CW, h: CH } = SKILL_CELLS;
  const skills = paint(CW * SKILL_CELLS.cols, CH * SKILL_CELLS.rows, (x) => {
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    SKILLS.forEach((s, i) => {
      x.fillStyle = s.text;
      fit(x, s.name, 600, 118, CW - 90);
      x.fillText(s.name, ((i % SKILL_CELLS.cols) + 0.5) * CW, (Math.floor(i / SKILL_CELLS.cols) + 0.5) * CH);
    });
  });

  const windows = paint(1536, 1536, (x) => {
    PROJECTS.slice(0, 9).forEach((p, i) => {
      const ox = (i % 3) * 512;
      const oy = Math.floor(i / 3) * 512;
      // a room with the lamps on, behind frosted glass
      const g = x.createRadialGradient(ox + 256, oy + 190, 20, ox + 256, oy + 260, 420);
      g.addColorStop(0, '#ffe2b0');
      g.addColorStop(0.55, '#f3b469');
      g.addColorStop(1, '#a9642c');
      x.fillStyle = g;
      x.fillRect(ox, oy, 512, 512);
      x.fillStyle = ink;
      x.textAlign = 'center';
      const words = p.title.length > 14 ? p.title.split(' ') : [p.title];
      const size = words.length > 1 ? 84 : 92;
      words.forEach((w, j) => {
        fit(x, w, 600, size * 0.8, 430);
        x.fillText(w, ox + 256, oy + 300 + (j - (words.length - 1) / 2) * 88);
      });
      x.font = font(500, 36);
      x.fillText(p.language ?? '', ox + 256, oy + 300 + ((words.length - 1) / 2) * 88 + 74);
    });
  });
  await breathe();

  const halo = paint(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,255,255,.55)');
    g.addColorStop(0.5, 'rgba(255,255,255,.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  });

  const art = posters();
  return { cover, pageL, pageR, titles, quotes, skills, windows, art, halo };
}
