// Junta duas cópias dos dados (a do dispositivo e a do Google Drive) sem perder alterações:
// - registos: fica a versão com "atualizado" mais recente; um registo apagado só some
//   se foi apagado depois da última alteração;
// - definições: cada secção (perfil, pdf, contas…) fica com a versão mais recente.
// Função pura: não mexe nos objetos recebidos (testada em tests/juntar.test.mjs).

const DIAS_APAGADOS = 180; // marcas de "apagado" mais antigas que isto já não são precisas

const quando = (x) => x?.atualizado || x?.criado || '';

export function juntar(a, b, colecoes) {
  const out = { settings: {}, _ts: {}, _apagados: {} };
  for (const k of Object.keys(a)) if (!(k in out) && !colecoes.includes(k)) out[k] = a[k];

  // Definições, por secção
  const chaves = new Set([...Object.keys(a.settings || {}), ...Object.keys(b.settings || {})]);
  for (const k of chaves) {
    const ta = a._ts?.[k] || '', tb = b._ts?.[k] || '';
    // Empate (nenhum dos lados alterou desde a criação): fica a versão do Drive.
    const deB = k in (b.settings || {}) && (tb >= ta || !(k in (a.settings || {})));
    out.settings[k] = structuredClone(deB ? b.settings[k] : a.settings[k]);
    const t = tb > ta ? tb : ta;
    if (t) out._ts[k] = t;
  }

  const limite = new Date(Date.now() - DIAS_APAGADOS * 864e5).toISOString();
  for (const c of colecoes) {
    const apagados = {};
    for (const src of [a._apagados?.[c] || {}, b._apagados?.[c] || {}]) {
      for (const [id, t] of Object.entries(src)) if (!apagados[id] || t > apagados[id]) apagados[id] = t;
    }
    const porId = new Map();
    for (const x of [...(a[c] || []), ...(b[c] || [])]) {
      const atual = porId.get(x.id);
      if (!atual || quando(x) > quando(atual)) porId.set(x.id, x);
    }
    const lista = [];
    for (const [id, x] of porId) {
      if (apagados[id] && apagados[id] >= quando(x)) continue;
      delete apagados[id];
      lista.push(structuredClone(x));
    }
    // Mantém a ordem de criação, como no dispositivo
    lista.sort((x, y) => String(x.criado || '').localeCompare(String(y.criado || '')));
    out[c] = lista;
    out._apagados[c] = Object.fromEntries(Object.entries(apagados).filter(([, t]) => t > limite));
  }
  return out;
}

/** Texto canónico (chaves por ordem alfabética), para comparar duas cópias. */
export function canonico(v) {
  if (Array.isArray(v)) return `[${v.map(canonico).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonico(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}
export const iguais = (x, y) => canonico(x) === canonico(y);
