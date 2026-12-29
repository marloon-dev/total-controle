// Núcleo do fecho de caixa: conta do caixa, cálculo do saldo esperado e bloqueio dos dias fechados.
// Um "caixa" é um registo por dia: { id, data, conta, fundo, movimentos:[{id,tipo:'reforco'|'sangria',valor,motivo,hora}],
//   estado:'aberto'|'fechado', abertoEm, abertoPor, fechadoEm, fechadoPor, contado, contagem, esperado, diferenca, fundoSeguinte, obs, historico }
import { db } from './db.js';

export const NOTAS = [500, 200, 100, 50, 20, 10, 5];
export const MOEDAS = [2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01];

export const cent = (v) => Math.round((+v || 0) * 100) / 100;
const soma = (arr, f = (x) => x.valor) => cent(arr.reduce((s, x) => s + (+f(x) || 0), 0));
const hora = (iso) => (iso ? new Date(iso).toTimeString().slice(0, 5) : '');

// Conta usada como caixa: a escolhida, senão a primeira "Carteira", senão a primeira conta.
export function contaCaixa() {
  const S = db.settings, id = S.caixa?.conta;
  if (id && S.contas.some((c) => c.id === id)) return id;
  return (S.contas.find((c) => c.tipo === 'Carteira') || S.contas[0])?.id || '';
}

export const caixaDoDia = (d) => db.list('caixas').find((c) => c.data === d);
export const caixaAberto = () => db.list('caixas').filter((c) => c.estado === 'aberto').sort((a, b) => a.data.localeCompare(b.data))[0];
export const ultimoFechado = () => db.list('caixas').filter((c) => c.estado === 'fechado').sort((a, b) => b.data.localeCompare(a.data))[0];

const dataMov = (l) => l.dataPago || l.vencimento;
export function lancamentosDoDia(d, conta) {
  const f = (col) => db.list(col).filter((l) => l.pago && l.conta === conta && dataMov(l) === d);
  return { rec: f('receitas'), desp: f('despesas') };
}

// Totais de um caixa (para um caixa fechado, devolve os valores guardados no fecho)
export function calcular(cx) {
  if (cx.estado === 'fechado' && cx.esperado != null) return cx;
  const { rec, desp } = lancamentosDoDia(cx.data, cx.conta);
  const mv = cx.movimentos || [];
  const entradas = soma(rec), saidas = soma(desp);
  const reforcos = soma(mv.filter((m) => m.tipo === 'reforco')), sangrias = soma(mv.filter((m) => m.tipo === 'sangria'));
  return { ...cx, entradas, saidas, reforcos, sangrias, nRec: rec.length, nDesp: desp.length, esperado: cent(cx.fundo + entradas - saidas + reforcos - sangrias) };
}

// Lista cronológica de movimentos (abertura, recebimentos, pagamentos, reforços, sangrias)
export function movimentos(cx) {
  if (cx.estado === 'fechado' && cx.linhas) return cx.linhas;
  const { rec, desp } = lancamentosDoDia(cx.data, cx.conta);
  const nomeCli = (id) => db.get('clientes', id)?.nome || '';
  return [
    { hora: hora(cx.abertoEm), tipo: 'abertura', desc: 'Fundo de troco (abertura)', valor: cx.fundo },
    ...rec.map((l) => ({ hora: hora(l.criado), tipo: 'receita', id: l.id, desc: l.referencia || nomeCli(l.clienteId) || 'Recebimento', valor: l.valor })),
    ...desp.map((l) => ({ hora: hora(l.criado), tipo: 'despesa', id: l.id, desc: l.referencia || l.categoria || l.descricao || 'Pagamento', valor: -l.valor })),
    ...(cx.movimentos || []).map((m) => ({ hora: m.hora, tipo: m.tipo, id: m.id, desc: m.motivo || (m.tipo === 'reforco' ? 'Reforço' : 'Sangria'), valor: m.tipo === 'reforco' ? m.valor : -m.valor })),
  ].sort((a, b) => (a.tipo === 'abertura' ? -1 : b.tipo === 'abertura' ? 1 : (a.hora || '').localeCompare(b.hora || '')));
}

// Devolve o caixa fechado que impede alterar este lançamento (ou null)
export function bloqueio(l) {
  if (!l || !l.pago || !l.conta) return null;
  const cx = caixaDoDia(dataMov(l));
  return cx && cx.estado === 'fechado' && cx.conta === l.conta ? cx : null;
}
