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

/** Four prints for the gallery: ideas every programmer works with, drawn from the same arches, slabs and suns as the walk. */
function posters() {
  const { ink, bone, coral, marigold, cobalt, teal, plum, rosa, salmon } = PALETTE;
  const W = 900;
  const H = 1200;
  const print = (bg: string, fg: string, title: string, line: string, draw: (x: Ctx) => void) =>
    paint(W, H, (x) => {
      x.fillStyle = bg;
      x.fillRect(0, 0, W, H);
      draw(x);
      x.fillStyle = fg;
      x.font = font(800, 138);
      x.fillText(title, 58, 1060);
      x.font = font(600, 44);
      x.fillText(line, 64, 1132);
    });
  const disc = (x: Ctx, cx: number, cy: number, r: number, c: string) => {
    x.fillStyle = c;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  };

  return [
    print(plum, bone, 'Recursion', 'A doorway inside a doorway.', (x) => {
      const tones = [rosa, coral, marigold, bone, teal, cobalt, ink];
      tones.forEach((c, i) => {
        const w = 700 * Math.pow(0.74, i);
        const h = 820 * Math.pow(0.74, i);
        x.fillStyle = c;
        x.beginPath();
        x.moveTo(450 - w / 2, 900);
        x.lineTo(450 - w / 2, 900 - h + w / 2);
        x.arc(450, 900 - h + w / 2, w / 2, Math.PI, 0);
        x.lineTo(450 + w / 2, 900);
        x.fill();
      });
      disc(x, 450, 846, 26, marigold);
    }),
    print(bone, ink, 'Branch', 'Leave, try it, come back.', (x) => {
      x.lineWidth = 46;
      x.lineCap = 'round';
      const run = (c: string, off: number, y0: number, y1: number) => {
        x.strokeStyle = c;
        x.beginPath();
        x.moveTo(330, y0);
        x.bezierCurveTo(330, y0 - 90, 330 + off, y0 - 60, 330 + off, y0 - 170);
        x.lineTo(330 + off, y1 + 170);
        x.bezierCurveTo(330 + off, y1 + 60, 330, y1 + 90, 330, y1);
        x.stroke();
      };
      run(teal, 380, 800, 180);
      run(coral, 200, 690, 290);
      x.strokeStyle = cobalt;
      x.beginPath();
      x.moveTo(330, 880);
      x.lineTo(330, 90);
      x.stroke();
      [[330, 880, cobalt], [330, 690, cobalt], [330, 290, cobalt], [330, 90, marigold], [530, 490, coral], [710, 600, teal], [710, 380, teal]].forEach(([a, b, c]) => {
        disc(x, a as number, b as number, 56, c as string);
        disc(x, a as number, b as number, 24, bone);
      });
    }),
    print(marigold, ink, 'Loop', 'Run, test, fix. Again.', (x) => {
      const tones = [cobalt, cobalt, coral, coral, bone, bone, teal, teal, plum, plum, rosa];
      tones.forEach((c, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 6;
        x.strokeStyle = c;
        x.lineWidth = 150;
        x.beginPath();
        x.arc(450, 490, 285, a + 0.035, a + Math.PI / 6 - 0.035);
        x.stroke();
      });
      // the twelfth piece is on its way back to the first
      x.fillStyle = rosa;
      x.beginPath();
      x.moveTo(322, 78);
      x.lineTo(322, 340);
      x.lineTo(462, 206);
      x.fill();
      disc(x, 450, 490, 112, ink);
    }),
    print(teal, bone, 'Stack', 'Last one on, first one off.', (x) => {
      const tones = [ink, cobalt, plum, coral, salmon];
      tones.forEach((c, i) => {
        x.fillStyle = c;
        x.fillRect(130 + (i % 2) * 34, 790 - i * 112, 600, 100);
      });
      x.save();
      x.translate(500, 236);
      x.rotate(-0.2);
      x.fillStyle = marigold;
      x.fillRect(-300, -50, 600, 100);
      x.restore();
      disc(x, 748, 96, 58, bone);
    }),
  ];
}

export async function prepareTextures(): Promise<Textures> {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim();
  if (v) family = `${v}, sans-serif`;
  await Promise.all([400, 600, 800].map((w) => document.fonts.load(font(w, 40)).catch(() => null)));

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
  await breathe();

  const { w: CW, h: CH } = SKILL_CELLS;
  const skills = paint(CW * SKILL_CELLS.cols, CH * SKILL_CELLS.rows, (x) => {
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    SKILLS.forEach((s, i) => {
      x.fillStyle = s.text;
      fit(x, s.name, 800, 150, CW - 70);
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
