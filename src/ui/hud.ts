import { BASE_TIERS, REALMS, UNITS } from '../data/defs';
import index from '../data/assetIndex.json';
import type { Game } from '../game';
import { canAfford, type Entity } from '../sim/world';

const portraits = (index as { portraits: Record<string, Record<string, string>> }).portraits;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, id?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (id) e.id = id;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** DOM overlay: resource bar, selection panel with commands, help, and toasts. */
export class Hud {
  private top = el('div', 'topbar');
  private panel = el('div', 'panel');
  private toastEl = el('div', 'toast');
  private help = el('div', 'help');
  private lastPanelKey = '';
  private toastTimer = 0;

  constructor(private game: Game) {
    this.help.innerHTML =
      'Left-click / drag: select &nbsp;·&nbsp; Right-click: move<br>' +
      'WASD / arrows / middle-drag: pan &nbsp;·&nbsp; Wheel: zoom &nbsp;·&nbsp; B: jump to base<br>' +
      'Siege Corps: <b>P</b> plant &nbsp; <b>U</b> upgrade &nbsp; <b>X</b> pack up';
    document.body.append(this.top, this.panel, this.help, this.toastEl);
    game.toast = (m) => this.showToast(m);
  }

  showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 2200);
  }

  update(): void {
    const g = this.game;
    const p = g.world.players[g.localPlayer];
    if (!p) return;
    const realm = REALMS[p.realm];
    this.top.innerHTML =
      `<span><b>${realm.name}</b></span><span>Feed <b>${Math.floor(p.feed)}</b></span>` +
      `<span>Iron <b>${Math.floor(p.iron)}</b></span><span style="opacity:.6">tick ${g.world.tick}</span>`;

    const sel = g.selectedEntities();
    // Rebuild the panel only when its content would change, so buttons stay clickable.
    const carrier = sel.find((e) => UNITS[e.defId]?.isCarrier);
    const nextTier = carrier ? BASE_TIERS[carrier.tier] : undefined;
    const afford = nextTier?.upgradeCost ? canAfford(p, nextTier.upgradeCost) : false;
    const key = [
      sel.map((e) => `${e.id}:${e.state}:${e.tier}`).join(','),
      carrier ? afford : '',
      sel.length === 1 ? Math.ceil((sel[0] as Entity).hp / 10) : '',
    ].join('|');
    if (key === this.lastPanelKey) return;
    this.lastPanelKey = key;
    this.renderPanel(sel, carrier, afford);
  }

  private renderPanel(sel: Entity[], carrier: Entity | undefined, afford: boolean): void {
    const g = this.game;
    this.panel.replaceChildren();
    if (sel.length === 0) {
      const info = el('div');
      info.append(el('div', undefined, 'Nothing selected'));
      info.lastElementChild?.classList.add('title');
      const sub = el('div', undefined, 'Select your Siege Corps and press P to plant your base next to a resource.');
      sub.className = 'sub';
      info.append(sub);
      this.panel.append(info);
      return;
    }
    const first = sel[0] as Entity;
    const def = UNITS[first.defId];
    if (sel.length === 1 && def) {
      const portrait = portraits[def.id]?.[g.localRealm];
      if (portrait) {
        const img = el('img');
        img.src = `${import.meta.env.BASE_URL}portraits/${portrait}`;
        img.onerror = () => img.remove();
        this.panel.append(img);
      }
    }
    const info = el('div');
    const title = el('div', undefined, sel.length === 1 && def ? def.name : `${sel.length} units selected`);
    title.className = 'title';
    const sub = el('div');
    sub.className = 'sub';
    if (sel.length === 1 && def) {
      const tierName = def.isCarrier ? ` · ${BASE_TIERS[first.tier - 1]?.name ?? ''}` : '';
      sub.textContent = `${def.dino} · ${def.role}${tierName} · HP ${first.hp}/${first.maxHp} · ${first.state}`;
    } else {
      const counts = new Map<string, number>();
      for (const e of sel) counts.set(e.defId, (counts.get(e.defId) ?? 0) + 1);
      sub.textContent = [...counts].map(([id, n]) => `${n}× ${UNITS[id]?.name ?? id}`).join(', ');
    }
    info.append(title, sub);

    if (carrier) {
      const idle = carrier.state === 'idle' || carrier.state === 'moving';
      const mk = (label: string, enabled: boolean, onClick: () => void, tip?: string): void => {
        const b = el('button', undefined, label);
        b.disabled = !enabled;
        if (tip) b.title = tip;
        b.addEventListener('click', onClick);
        info.append(b);
      };
      mk('Plant base (P)', idle, () => g.issue({ type: 'plant', player: g.localPlayer, id: carrier.id }), 'Needs open ground; takes 3 seconds');
      const next = BASE_TIERS[carrier.tier];
      const cost = next?.upgradeCost;
      mk(
        next && cost ? `Upgrade → ${next.name} (U) — ${cost.feed} feed, ${cost.iron} iron` : 'Citadel (max tier)',
        carrier.state === 'planted' && !!cost && afford,
        () => g.issue({ type: 'upgrade', player: g.localPlayer, id: carrier.id }),
      );
      mk('Pack up (X)', carrier.state === 'planted', () => g.issue({ type: 'unplant', player: g.localPlayer, id: carrier.id }));
    }
    this.panel.append(info);
  }
}
