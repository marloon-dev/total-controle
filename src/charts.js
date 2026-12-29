// Gráficos SVG simples (sem dependências)
import { esc, money } from './fmt.js';

export const PALETA = ['#11ae9d', '#5577d7', '#e4876a', '#8372cf', '#e5a75c', '#0e9f6e', '#d9668f', '#6b7f99', '#3fa9d6', '#a3855f'];
export const COR = { receita: '#11ae9d', despesa: '#b6c0cf', verde: '#0e9f6e', vermelho: '#e5574f', azul: '#5577d7' };
const semDados = (txt) => `<div class="chart-empty"><svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="12" width="4" height="9" rx="1"/><rect x="10" y="6" width="4" height="15" rx="1"/><rect x="17" y="14" width="4" height="7" rx="1"/></svg><p>${esc(txt)}</p></div>`;

// series: [{nome, cor, valores:[...]}], labels: [...]
export function barras(labels, series, { vazio = 'Nenhum dado disponível para o período selecionado', altura = 220 } = {}) {
  const max = Math.max(0, ...series.flatMap((s) => s.valores));
  if (!max) return semDados(vazio);
  const W = Math.max(560, labels.length * 26), H = altura, pl = 64, pb = 26, pt = 10;
  const gw = (W - pl - 8) / labels.length, bw = Math.min(22, (gw - 4) / series.length);
  const y = (v) => pt + (H - pt - pb) * (1 - v / max);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => max * f);
  const passo = Math.ceil(labels.length / 12);
  return `<div class="chart-scroll"><svg viewBox="0 0 ${W} ${H}" width="100%" style="min-width:${Math.min(W, 900)}px" role="img">
    ${ticks.map((t) => `<line x1="${pl}" x2="${W - 8}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${pl - 6}" y="${y(t) + 4}" text-anchor="end" class="ax">${esc(money(t).replace(/,00/, ''))}</text>`).join('')}
    ${labels.map((l, i) => series.map((s, j) => { const v = s.valores[i]; const x = pl + i * gw + (gw - bw * series.length) / 2 + j * bw;
      return v ? `<rect x="${x}" y="${y(v)}" width="${bw - 2}" height="${H - pb - y(v)}" rx="3" fill="${s.cor}"><title>${esc(s.nome)} · ${esc(l)}: ${esc(money(v))}</title></rect>` : ''; }).join('')
      + (i % passo === 0 ? `<text x="${pl + i * gw + gw / 2}" y="${H - 8}" text-anchor="middle" class="ax">${esc(l)}</text>` : '')).join('')}
  </svg></div>${legenda(series.map((s) => [s.nome, s.cor]))}`;
}

// fatias: [{nome, valor, cor?}]
export function pizza(fatias, { vazio = 'Nenhum dado disponível para o período selecionado' } = {}) {
  fatias = fatias.filter((f) => f.valor > 0).sort((a, b) => b.valor - a.valor);
  const tot = fatias.reduce((s, f) => s + f.valor, 0);
  if (!tot) return semDados(vazio);
  let a = -Math.PI / 2;
  const arcos = fatias.map((f, i) => {
    const cor = f.cor || PALETA[i % PALETA.length];
    const ang = (f.valor / tot) * Math.PI * 2;
    if (fatias.length === 1) return `<circle cx="80" cy="80" r="60" fill="none" stroke="${cor}" stroke-width="28"/>`;
    const p = (t) => [80 + 60 * Math.cos(t), 80 + 60 * Math.sin(t)];
    const [x1, y1] = p(a), [x2, y2] = p(a + ang); a += ang;
    return `<path d="M${x1} ${y1}A60 60 0 ${ang > Math.PI ? 1 : 0} 1 ${x2} ${y2}" fill="none" stroke="${cor}" stroke-width="28"><title>${esc(f.nome)}: ${esc(money(f.valor))}</title></path>`;
  });
  return `<div class="pie"><svg viewBox="0 0 160 160" width="170" height="170" role="img">${arcos.join('')}<text x="80" y="76" text-anchor="middle" class="ax">Total</text><text x="80" y="94" text-anchor="middle" class="pie-tot">${esc(money(tot))}</text></svg>
    <ul>${fatias.map((f, i) => `<li><i style="background:${f.cor || PALETA[i % PALETA.length]}"></i><span>${esc(f.nome)}</span><b>${esc(money(f.valor))}</b><small>${((f.valor / tot) * 100).toFixed(1).replace('.', ',')} %</small></li>`).join('')}</ul></div>`;
}

export function hbarras(itens, { vazio = 'Nenhum dado disponível para o período selecionado', cor = '#11ae9d' } = {}) {
  const max = Math.max(0, ...itens.map((i) => i.valor));
  if (!max) return semDados(vazio);
  return `<div class="hbars">${itens.map((i) => `<div class="hb"><span>${esc(i.nome)}</span><div><i style="width:${(i.valor / max) * 100}%;background:${i.cor || cor}"></i></div><b>${esc(i.txt ?? money(i.valor))}</b></div>`).join('')}</div>`;
}

const legenda = (l) => `<div class="legend">${l.map(([n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</div>`;

// Gráfico de área suave: série principal preenchida + série secundária tracejada.
// series: [{nome, cor, valores, tracejado?}], labels: [...]
export function area(labels, series, { vazio = 'Ainda não há movimentos neste período', fmt = money, W = 640, H = 210 } = {}) {
  const max = Math.max(0, ...series.flatMap((s) => s.valores));
  if (!max) return semDados(vazio);
  W = Math.max(260, Math.round(W)); const pl = 44, pr = 8, pt = 12, pb = 26, n = labels.length;
  const top = niceMax(max);
  const x = (i) => pl + (n === 1 ? (W - pl - pr) / 2 : (i * (W - pl - pr)) / (n - 1));
  const y = (v) => pt + (H - pt - pb) * (1 - v / top);
  const curva = (vals) => vals.map((v, i) => {
    if (!i) return `M${x(0)} ${y(v)}`;
    const x0 = x(i - 1), x1 = x(i), cx = (x0 + x1) / 2;
    return `C${cx} ${y(vals[i - 1])} ${cx} ${y(v)} ${x1} ${y(v)}`;
  }).join('');
  const k = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(Math.round(v))).replace('.', ',');
  const passo = Math.ceil(n / Math.max(3, Math.floor(W / 64))), gid = 'ag' + Math.random().toString(36).slice(2, 7);
  const [a, b] = series;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(series.map((s) => s.nome).join(' e '))}">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a.cor}" stop-opacity=".2"/><stop offset=".95" stop-color="${a.cor}" stop-opacity="0"/></linearGradient></defs>
    ${[0, 0.25, 0.5, 0.75, 1].map((f) => `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${y(top * f)}" y2="${y(top * f)}" vector-effect="non-scaling-stroke"/><text x="${pl - 8}" y="${y(top * f) + 4}" text-anchor="end">${k(top * f)}</text>`).join('')}
    ${labels.map((l, i) => (i % passo === 0 || i === n - 1) && (i === n - 1 || n - 1 - i >= passo / 2) ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>` : '').join('')}
    <path d="${curva(a.valores)}L${x(n - 1)} ${y(0)}L${x(0)} ${y(0)}Z" fill="url(#${gid})"/>
    ${b ? `<path d="${curva(b.valores)}" fill="none" stroke="${b.cor}" stroke-width="2" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>` : ''}
    <path d="${curva(a.valores)}" fill="none" stroke="${a.cor}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
    ${labels.map((l, i) => { const w = (W - pl - pr) / Math.max(1, n - 1); return `<g><rect class="hit" x="${x(i) - w / 2}" y="${pt}" width="${w}" height="${H - pt - pb}"><title>${esc(l)}
${series.map((s) => `${s.nome}: ${fmt(s.valores[i])}`).join('\n')}</title></rect>
      <circle class="dot" cx="${x(i)}" cy="${y(a.valores[i])}" r="4.5" fill="${a.cor}" stroke="var(--card)" stroke-width="2.5" pointer-events="none"/></g>`; }).join('')}
  </svg>`;
}
function niceMax(v) { const e = 10 ** Math.floor(Math.log10(v)); const f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }

// Mini linha (sparkline) para os cartões do Início
export function spark(vals) {
  const max = Math.max(...vals), min = Math.min(...vals);
  if (!vals.length || max === min) return '<svg class="spark" viewBox="0 0 62 30" preserveAspectRatio="none"><path d="M1 20H61" opacity=".45"/></svg>';
  const p = vals.map((v, i) => `${i ? 'L' : 'M'}${(1 + (i * 60) / (vals.length - 1)).toFixed(1)} ${(27 - ((v - min) / (max - min)) * 24).toFixed(1)}`).join('');
  return `<svg class="spark" viewBox="0 0 62 30" preserveAspectRatio="none"><path d="${p}" vector-effect="non-scaling-stroke"/></svg>`;
}
