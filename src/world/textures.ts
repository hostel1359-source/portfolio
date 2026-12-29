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
  draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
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

export const SKILL_CELLS = { cols: 4, rows: 6 };
export const ART = ['/itachi.webp', '/mona-lisa.webp', '/obito.webp', '/greek-bust.webp'];

const loadImage = (src: string) =>
  new Promise<THREE.Texture>((resolve) => {
    new THREE.TextureLoader().load(
      src,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        resolve(t);
      },
      undefined,
      () => resolve(new THREE.Texture())
    );
  });

const breathe = () => new Promise((r) => setTimeout(r, 0));

export async function prepareTextures(onStep: (f: number) => void): Promise<Textures> {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim();
  if (v) family = `${v}, sans-serif`;
  await Promise.all([400, 600, 800].map((w) => document.fonts.load(font(w, 40)).catch(() => null)));
  onStep(0.2);

  const { ink, bone, coral, marigold, cobalt } = PALETTE;

  const cover = paint(768, 1024, (x) => {
    x.fillStyle = coral;
    x.fillRect(0, 0, 768, 1024);
    x.fillStyle = marigold;
    x.beginPath();
    x.arc(384, 640, 230, Math.PI, 0);
    x.fill();
    x.fillStyle = cobalt;
    x.fillRect(0, 640, 768, 384);
    x.fillStyle = bone;
    x.font = font(800, 128);
    x.fillText('About', 64, 170);
    x.fillText('me', 64, 290);
  });

  const page = (draw: (x: Ctx) => void) =>
    paint(1024, 1366, (x) => {
      x.fillStyle = bone;
      x.fillRect(0, 0, 1024, 1366);
      draw(x);
    });

  const pageL = page((x) => {
    x.fillStyle = ink;
    x.font = font(800, 176);
    x.fillText('I make', 84, 250);
    x.fillText('slow', 84, 420);
    x.fillText('things', 84, 590);
    x.fillText('fast.', 84, 760);
    x.fillStyle = marigold;
    x.beginPath();
    x.arc(512, 1150, 210, Math.PI, 0);
    x.fill();
    x.fillStyle = cobalt;
    x.fillRect(0, 1150, 1024, 216);
    x.fillStyle = bone;
    for (let i = 0; i < 4; i++) x.fillRect(512 - 150 + i * 34, 1184 + i * 40, 300 - i * 68, 9);
  });

  const pageR = page((x) => {
    x.fillStyle = coral;
    x.font = font(800, 84);
    x.fillText('What I care about', 84, 190);
    let y = 330;
    PERSONAL.interests.forEach((item) => {
      x.fillStyle = ink;
      x.fillRect(84, y - 66, 856, 5);
      x.font = font(600, 60);
      const lines = wrap(x, item, 840);
      lines.forEach((l, i) => x.fillText(l, 84, y + 14 + i * 66));
      y += lines.length * 66 + 72;
    });
  });
  onStep(0.35);
  await breathe();

  const titles = PAVILIONS.map((v2, i) => {
    const project = PROJECTS.find((p) => p.id === v2.id)!;
    return paint(1024, 448, (x) => {
      const onLight = v2.wall === marigold;
      x.fillStyle = onLight ? ink : bone;
      x.font = font(600, 76);
      x.fillText(`Room ${i + 1}`, 10, 110);
      fit(x, project.title, 800, 220, 1000);
      x.fillText(project.title, 4, 330);
    });
  });
  onStep(0.5);
  await breathe();

  const quotes = QUOTES.map((q, i) =>
    paint(1024, 1024, (x) => {
      x.fillStyle = i === 0 || i === 3 ? bone : ink;
      x.font = font(800, 122);
      const lines = wrap(x, q.text, 1000);
      lines.forEach((l, j) => x.fillText(l, 6, 120 + j * 126));
      x.font = font(600, 54);
      x.fillText(q.by, 8, 120 + lines.length * 126 + 10);
    })
  );
  onStep(0.62);
  await breathe();

  const CW = 512;
  const CH = 200;
  const skills = paint(CW * SKILL_CELLS.cols, CH * SKILL_CELLS.rows, (x) => {
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    SKILLS.forEach((s, i) => {
      x.fillStyle = s.category === 'frameworks' || s.category === 'ai-ml' ? ink : '#ffffff';
      fit(x, s.name, 800, 88, CW - 50);
      x.fillText(s.name, ((i % SKILL_CELLS.cols) + 0.5) * CW, (Math.floor(i / SKILL_CELLS.cols) + 0.5) * CH);
    });
  });

  const windows = paint(1536, 1536, (x) => {
    PROJECTS.slice(0, 9).forEach((p, i) => {
      const ox = (i % 3) * 512;
      const oy = Math.floor(i / 3) * 512;
      const g = x.createLinearGradient(0, oy, 0, oy + 512);
      g.addColorStop(0, '#ffd98a');
      g.addColorStop(1, '#ff9d4d');
      x.fillStyle = g;
      x.fillRect(ox, oy, 512, 512);
      x.fillStyle = ink;
      x.textAlign = 'center';
      const words = p.title.length > 14 ? p.title.split(' ') : [p.title];
      const size = words.length > 1 ? 84 : 92;
      words.forEach((w, j) => {
        fit(x, w, 800, size, 430);
        x.fillText(w, ox + 256, oy + 300 + (j - (words.length - 1) / 2) * 88);
      });
      x.font = font(600, 44);
      x.fillText(p.language ?? '', ox + 256, oy + 300 + ((words.length - 1) / 2) * 88 + 74);
    });
  });
  onStep(0.75);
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

  const art = await Promise.all(ART.map(loadImage));
  onStep(0.9);
  return { cover, pageL, pageR, titles, quotes, skills, windows, art, halo };
}
