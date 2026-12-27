// 내 칸은 항상 원래 카메라로 조작한다. 아군 기지는 같은 캔버스에 별도 카메라로 그리는 관전 영역이다.
import { RACES } from '../rules/data.js';
import { Camera } from './camera.js';

const ALLY_GAP = 10;

// 세로로 긴 화면에서는 내 칸을 누르기 쉽도록 아군을 아래 한 줄에 놓는다.
export function allyLayout(width, height, top, bottom, count) {
  const layout = { right: 0, below: 0, rects: [] };
  const room = height - top - bottom;
  if (!count || room < 60 || width < 160) return layout;
  const gap = ALLY_GAP;
  const below = width < room * 1.85;
  const row = below || (count > 1 && width > room * 4);
  const cols = row ? count : 1;
  const rows = count / cols;
  const cap = below ? width : width * (row ? 0.46 : count === 1 ? 0.37 : 0.325);
  const maxH = below ? (room - 30) * 0.43 : room;
  const h = Math.floor((maxH - (rows + 1) * gap) / rows);
  const available = (cap - (cols + 1) * gap) / cols;
  const w = Math.floor(Math.min(available, (h - 24) * (below ? 3.4 : 2.4)));
  if (w < 70) return layout;
  const panelH = Math.min(h, Math.ceil(w * 0.54) + 28);
  const groupW = cols * (w + gap) + gap, groupH = rows * (panelH + gap) + gap;
  const left = Math.floor(below ? (width - groupW) / 2 : width - groupW);
  const y = Math.floor(below ? height - bottom - 30 - groupH : top + (room - groupH) / 2);
  if (below) layout.below = groupH + 30;
  else layout.right = groupW;
  for (let i = 0; i < count; i++) {
    layout.rects.push({
      x: left + gap + (i % cols) * (w + gap), y: y + gap + Math.floor(i / cols) * (panelH + gap),
      width: w, height: panelH,
    });
  }
  return layout;
}

export class AllyBases {
  constructor(onChange) {
    this.root = document.getElementById('allyBases');
    this.onChange = onChange;
    this.panels = [];
    this.expanded = -1;
  }

  reset(match) {
    this.expanded = -1;
    this.root.replaceChildren();
    this.panels = [];
    const mine = match.coopSeat ?? 0;
    for (const [seat, base] of (match.rosters ? match.bases[0] : []).entries()) {
      if (seat === mine) continue;
      const camera = new Camera();
      camera.view = 'home';
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = '<span class="allyCaption"><strong></strong><span></span><b></b></span>';
      const [name, stats, action] = button.firstChild.children;
      button.addEventListener('mousedown', e => e.preventDefault());
      button.addEventListener('click', () => {
        this.expanded = this.expanded === seat ? -1 : seat;
        button.blur();
        this.onChange();
      });
      this.panels.push({ seat, base, camera, button, name, stats, action });
      this.root.append(button);
    }
  }

  close() {
    if (this.expanded < 0) return false;
    this.expanded = -1;
    this.onChange();
    return true;
  }

  fit(visible, width, height, top, bottom) {
    const count = visible ? this.panels.length : 0;
    const layout = allyLayout(width, height, top, bottom, count);
    this.root.hidden = !layout.rects.length;
    if (this.root.hidden) {
      this.expanded = -1;
      return layout;
    }
    const large = this.expanded >= 0;
    this.root.classList.toggle('expanded', large);
    for (const [i, p] of this.panels.entries()) {
      p.button.hidden = large && p.seat !== this.expanded;
      if (p.button.hidden) continue;
      const box = large ? {
        x: ALLY_GAP, y: top, width: width - 2 * ALLY_GAP, height: height - top - bottom - 32,
      } : layout.rects[i];
      const caption = box.width < 235 ? 23 : 28;
      Object.assign(p.button.style, {
        left: box.x + 'px', top: box.y + 'px', width: box.width + 'px', height: box.height + 'px',
      });
      p.button.style.setProperty('--caption', caption + 'px');
      p.button.classList.toggle('compact', box.width < 235);
      p.button.classList.toggle('mini', box.width < 147);
      p.button.setAttribute('aria-expanded', String(large));
      p.action.textContent = large ? '내 배치로' : '확대';
      p.rect = { x: box.x + 2, y: box.y + caption, width: box.width - 4, height: box.height - caption - 2 };
      p.camera.fit(p.rect.width, p.rect.height);
    }
    return layout;
  }

  draw(scene, match, part) {
    if (this.root.hidden) return;
    for (const p of this.panels) {
      if (p.button.hidden) continue;
      const { seat, base } = p;
      const role = match.coopAlive && seat < 2 ? (match.coopAlive[seat] ? '친구' : 'AI 대행') : 'AI';
      const label = `${'①②③'[seat]} ${role} · ${RACES[base.race].name}`;
      const detail = `${base.tier + 1}티어 · 광부 ${base.workers.length}`;
      const active = match.activeSeat === seat;
      if (p.label !== label || p.detail !== detail || p.active !== active) {
        p.label = p.name.textContent = label;
        p.detail = p.stats.textContent = detail;
        p.active = active;
        p.button.classList.toggle('deployed', active);
        p.button.title = `${label} 기지 · ${detail} · 관전 전용`;
      }
      scene.drawAlly(match, seat, p.camera, p.rect, part);
    }
  }
}
