// Formatação no padrão de Portugal (pt-PT)
import { db } from './db.js';

const nf = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });

export const money = (v) => {
  const s = nf.format(+v || 0);
  const m = db.settings.moeda || '€';
  return m === '€' ? `${s} €` : `${m} ${s}`;
};
export const num = (v) => nf.format(+v || 0);
export const pct = (v) => `${nf.format(+v || 0)} %`;

// Aceita "1 234,56", "1234.56", "1.234,56"
export function parseNum(s) {
  if (typeof s === 'number') return s;
  s = String(s || '').replace(/[^\d,.-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return parseFloat(s) || 0;
}

export const today = () => isoDate(new Date());
export const isoDate = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const date = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};
const DIAS = ['Dom.', 'Seg.', 'Ter.', 'Qua.', 'Qui.', 'Sex.', 'Sáb.'];
export const dateLong = (iso) => `${DIAS[new Date(iso + 'T00:00').getDay()]}, ${date(iso)}`;
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() + n); return isoDate(d); };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Validação do NIF português (dígito de controlo)
export function nifValido(nif) {
  nif = String(nif || '').replace(/\D/g, '');
  // 1, 2, 3: pessoa singular (a série 3 é atribuída desde que se esgotou a 2); 45: singular não residente;
  // 5: pessoa coletiva; 6: Administração Pública; 8: empresário em nome individual (antigo); 7x e 9x: casos especiais
  if (!/^[1235689]\d{8}$/.test(nif) && !/^(45|70|71|72|74|75|77|78|79|90|91|98|99)\d{7}$/.test(nif)) return false;
  let soma = 0;
  for (let i = 0; i < 8; i++) soma += +nif[i] * (9 - i);
  const ctrl = 11 - (soma % 11);
  return (ctrl >= 10 ? 0 : ctrl) === +nif[8];
}
export const nifMask = (nif, ocultar) => {
  nif = String(nif || '').replace(/\D/g, '').slice(0, 9);
  if (!nif) return '';
  const f = nif.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
  return ocultar ? f.replace(/^(\d{3}) (\d{3})/, '*** ***') : f;
};
export const cpMask = (v) => { v = String(v || '').replace(/\D/g, '').slice(0, 7); return v.length > 4 ? v.slice(0, 4) + '-' + v.slice(4) : v; };

// Período
export const PERIODOS = {
  hoje: 'Hoje', '7d': 'Últimos 7 dias', '30d': 'Últimos 30 dias', mes: 'Este mês', mesAnt: 'Mês anterior', ano: 'Este ano', tudo: 'Todo o período',
};
export function periodoRange(p) {
  const t = today(), d = new Date();
  switch (p) {
    case 'hoje': return [t, t];
    case '7d': return [addDays(t, -6), t];
    case 'mes': return [isoDate(new Date(d.getFullYear(), d.getMonth(), 1)), isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
    case 'mesAnt': return [isoDate(new Date(d.getFullYear(), d.getMonth() - 1, 1)), isoDate(new Date(d.getFullYear(), d.getMonth(), 0))];
    case 'ano': return [`${d.getFullYear()}-01-01`, `${d.getFullYear()}-12-31`];
    case 'tudo': return ['0000-01-01', '9999-12-31'];
    default: return [addDays(t, -29), t];
  }
}
export const inRange = (iso, [a, b]) => iso && iso.slice(0, 10) >= a && iso.slice(0, 10) <= b;
