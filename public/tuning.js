// TEMPORARY movement-tuning panel (owner request, 4 December 2026). Remove this file, its import in main.js and
// TUNING in physics.js once the numbers are settled and written into the suit records.
// ` (backquote) shows or hides it. While it is open: Up/Down pick a setting, Left/Right change it (hold Shift for
// big steps), Backspace resets the picked setting, Shift+Backspace resets all. It works while you are moving.
import { TUNING, TUNING_DEFAULTS } from './physics.js';

const KEY = 'longfeud:movement-tuning';
const SETTINGS = [
  { id: 'walkSpeed', label: 'Walk speed', unit: '×', min: 0.5, max: 3, step: 0.05, help: 'Boots on the ground, ski released.' },
  { id: 'skiPush', label: 'Ski push-off', unit: '×', min: 0, max: 5, step: 0.1, help: 'WASD shove from slow speed while skiing.' },
  { id: 'skiSteer', label: 'Ski steering', unit: '×', min: 0, max: 5, step: 0.1, help: 'How hard WASD turns your momentum on skis.' },
  { id: 'skiDrive', label: 'Ski drive', unit: ' m/s²', min: 0, max: 30, step: 0.5, help: 'New: WASD speeds up or brakes at any ski speed. 0 = off.' },
  { id: 'airControl', label: 'Air control', unit: ' m/s²', min: 0, max: 30, step: 0.5, help: 'New: WASD pushes you while airborne. 0 = off.' },
  { id: 'jetSide', label: 'Jet + WASD push', unit: '×', min: 0, max: 5, step: 0.1, help: 'Sideways/forward thrust when jetting with WASD held.' },
  { id: 'jetUp', label: 'Jet lift', unit: '×', min: 0.5, max: 2, step: 0.05, help: 'Upward jet thrust.' },
];
const clamp = (v, s) => Math.min(s.max, Math.max(s.min, Math.round(v / s.step) * s.step));

try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  for (const s of SETTINGS) if (Number.isFinite(saved[s.id])) TUNING[s.id] = clamp(saved[s.id], s);
} catch { /* no saved tuning */ }

const style = document.createElement('style');
style.textContent = `
#tuning{position:fixed;top:4.5rem;right:1rem;z-index:2147483000;width:min(23rem,calc(100vw - 2rem));padding:.75rem .9rem;background:rgba(8,12,16,.92);color:#fff;border:1px solid #ffc272;font:14px/1.35 system-ui,sans-serif}
#tuning[hidden]{display:none}
#tuning h2{margin:0 0 .15rem;font-size:15px}
#tuning p{margin:0 0 .5rem;color:#c9d2d8;font-size:13px}
#tuning .row{display:grid;grid-template-columns:1fr 5.2rem;gap:.1rem .6rem;padding:.3rem .4rem;border-left:3px solid transparent}
#tuning .row.on{border-left-color:#ffc272;background:rgba(255,194,114,.14)}
#tuning .row b{font-weight:600}
#tuning .row output{text-align:right;font-variant-numeric:tabular-nums}
#tuning .row output.changed{color:#ffc272}
#tuning .row input{grid-column:1/-1;width:100%;margin:0;accent-color:#ffc272}
#tuning .row small{grid-column:1/-1;color:#aeb8bf;font-size:13px;display:none}
#tuning .row.on small{display:block}
#tuning .foot{display:flex;gap:.5rem;margin-top:.5rem}
#tuning button{font:inherit;padding:.3rem .6rem;background:#1c252c;color:#fff;border:1px solid #6b7780;cursor:pointer}
#tuning-tab{position:fixed;top:4.5rem;right:1rem;z-index:2147483000;padding:.2rem .5rem;background:rgba(8,12,16,.8);color:#ffc272;border:1px solid #ffc272;font:13px system-ui,sans-serif;pointer-events:none}
`;
document.head.append(style);

const panel = document.createElement('section');
panel.id = 'tuning'; panel.hidden = true; panel.setAttribute('aria-label', 'Movement tuning (temporary)');
panel.innerHTML = `<h2>Movement tuning (temporary)</h2>
<p><kbd>\`</kbd> hide · <kbd>↑↓</kbd> pick · <kbd>←→</kbd> change (Shift = big) · <kbd>Backspace</kbd> reset</p>
${SETTINGS.map((s) => `<div class="row" data-id="${s.id}"><b>${s.label}</b><output></output><input type="range" min="${s.min}" max="${s.max}" step="${s.step}" aria-label="${s.label}"><small>${s.help}</small></div>`).join('')}
<div class="foot"><button type="button" data-act="copy">Copy values</button><button type="button" data-act="reset">Reset all</button><span data-note role="status"></span></div>`;
const tab = document.createElement('div');
tab.id = 'tuning-tab'; tab.textContent = '` Movement tuning';
document.body.append(panel, tab);

let picked = 0;
const format = (s, v) => `${v.toFixed(2).replace(/\.?0+$/, '') || '0'}${s.unit}`;
const summary = () => SETTINGS.map((s) => `${s.id} ${TUNING[s.id]}`).join(', ');
function draw() {
  panel.querySelectorAll('.row').forEach((row, i) => {
    const s = SETTINGS[i], v = TUNING[s.id];
    row.classList.toggle('on', i === picked);
    const out = row.querySelector('output');
    out.textContent = format(s, v);
    out.classList.toggle('changed', v !== TUNING_DEFAULTS[s.id]);
    row.querySelector('input').value = String(v);
  });
}
function set(s, value) {
  TUNING[s.id] = clamp(value, s);
  try { localStorage.setItem(KEY, JSON.stringify(TUNING)); } catch { /* lasts for this visit only */ }
  draw();
}
function resetAll() { for (const s of SETTINGS) set(s, TUNING_DEFAULTS[s.id]); }
function show(on) { panel.hidden = !on; tab.hidden = on; draw(); }

panel.addEventListener('input', (event) => {
  const row = event.target.closest('.row'); if (!row) return;
  picked = SETTINGS.findIndex((s) => s.id === row.dataset.id);
  set(SETTINGS[picked], Number(event.target.value));
});
// A dragged slider must not keep the keyboard: WASD has to reach the game again.
panel.addEventListener('change', (event) => event.target.blur?.());
panel.addEventListener('click', (event) => {
  const act = event.target.closest('button')?.dataset.act; if (!act) return;
  const note = panel.querySelector('[data-note]');
  if (act === 'reset') { resetAll(); note.textContent = 'Reset.'; }
  if (act === 'copy') navigator.clipboard?.writeText(summary()).then(() => { note.textContent = 'Copied.'; }, () => { note.textContent = summary(); });
  event.target.blur?.();
});
addEventListener('keydown', (event) => {
  if (event.code === 'Backquote' && !event.ctrlKey && !event.metaKey && !event.altKey) { show(panel.hidden); event.preventDefault(); return; }
  if (panel.hidden) return;
  const s = SETTINGS[picked];
  const big = event.shiftKey ? 5 : 1;
  if (event.code === 'ArrowUp') picked = (picked + SETTINGS.length - 1) % SETTINGS.length;
  else if (event.code === 'ArrowDown') picked = (picked + 1) % SETTINGS.length;
  else if (event.code === 'ArrowLeft') set(s, TUNING[s.id] - s.step * big);
  else if (event.code === 'ArrowRight') set(s, TUNING[s.id] + s.step * big);
  else if (event.code === 'Backspace') { if (event.shiftKey) resetAll(); else set(s, TUNING_DEFAULTS[s.id]); }
  else return;
  event.preventDefault(); event.stopPropagation(); draw();
}, true);
draw();
window.longFeudTuning = () => ({ ...TUNING });
