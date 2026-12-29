// Permissões da equipa: o dono do ficheiro no Drive vê tudo; cada colega vê os menus
// que o dono escolheu em "Utilizadores e permissões".
// (A segurança real é a partilha no Google Drive; isto organiza o que cada pessoa vê.)
import { db } from './db.js';
import { souDono } from './sync.js';

// Menus que se podem ligar e desligar por pessoa
export const MODULOS = [['pedidos', 'Pedidos'], ['receitas', 'Receitas'], ['despesas', 'Despesas'], ['financas', 'Finanças'], ['caixa', 'Caixa'], ['agenda', 'Agenda'], ['clientes', 'Clientes'], ['fornecedores', 'Fornecedores'], ['stock', 'Stock'], ['servicos', 'Serviços'], ['definicoes', 'Definições']];
const SEMPRE = ['inicio', 'ajuda'];

function eu() {
  const email = db.sessao?.email;
  return email ? db.list('utilizadores').find((u) => (u.email || '').toLowerCase() === email) : null;
}

/** 'dono' | 'membro' | 'convidado' (partilhado sem ficha) | 'inativo' */
export function acessoAtual() {
  if (souDono()) return 'dono';
  const u = eu();
  if (!u) return 'convidado';
  return u.ativo === false ? 'inativo' : 'membro';
}

export function pode(rota) {
  if (SEMPRE.includes(rota)) return true;
  const a = acessoAtual();
  if (a === 'dono') return true;
  if (rota === 'utilizadores' || a === 'inativo') return false;
  if (a === 'convidado') return rota !== 'definicoes';
  const p = eu().permissoes || {};
  // Caixa segue as receitas em fichas antigas, que ainda não tinham esta opção
  if (rota === 'caixa' && !('caixa' in p)) return !!p.receitas;
  return !!p[rota];
}
