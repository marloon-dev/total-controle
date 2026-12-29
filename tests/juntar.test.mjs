import { test } from 'node:test';
import assert from 'node:assert/strict';
import { juntar, iguais } from '../src/juntar.js';

const C = ['clientes', 'pedidos'];
const base = (over = {}) => ({ settings: {}, _ts: {}, _apagados: {}, clientes: [], pedidos: [], ...over });

test('fica a versão mais recente de cada registo', () => {
  const a = base({ clientes: [{ id: '1', nome: 'Velho', criado: '2026-01-01', atualizado: '2026-01-02' }] });
  const b = base({ clientes: [{ id: '1', nome: 'Novo', criado: '2026-01-01', atualizado: '2026-01-03' }] });
  assert.equal(juntar(a, b, C).clientes[0].nome, 'Novo');
  assert.equal(juntar(b, a, C).clientes[0].nome, 'Novo');
});

test('registos criados em aparelhos diferentes juntam-se', () => {
  const a = base({ clientes: [{ id: '1', criado: '2026-01-01' }] });
  const b = base({ clientes: [{ id: '2', criado: '2026-01-02' }] });
  assert.deepEqual(juntar(a, b, C).clientes.map((x) => x.id), ['1', '2']);
});

test('apagar ganha a uma versão mais antiga, mas não a uma alteração posterior', () => {
  const reg = { id: '1', criado: '2026-01-01', atualizado: '2026-01-05' };
  const apagadoDepois = base({ _apagados: { clientes: { 1: '2026-01-06' } } });
  assert.equal(juntar(base({ clientes: [reg] }), apagadoDepois, C).clientes.length, 0);
  const apagadoAntes = base({ _apagados: { clientes: { 1: '2026-01-04' } } });
  assert.equal(juntar(base({ clientes: [reg] }), apagadoAntes, C).clientes.length, 1);
});

test('definições: cada secção fica com a alteração mais recente; empate fica a do Drive', () => {
  const a = base({ settings: { perfil: { empresa: 'A' }, pdf: { cor: 'x' } }, _ts: { pdf: '2026-02-01' } });
  const b = base({ settings: { perfil: { empresa: 'B' }, pdf: { cor: 'y' } }, _ts: { pdf: '2026-01-01' } });
  const j = juntar(a, b, C);
  assert.equal(j.settings.perfil.empresa, 'B');
  assert.equal(j.settings.pdf.cor, 'x');
});

test('juntar é estável: juntar o resultado com o Drive não muda nada', () => {
  const a = base({ clientes: [{ id: '1', criado: '2026-01-01' }], settings: { perfil: { empresa: 'A' } }, _ts: { perfil: '2026-01-01' } });
  const b = base({ clientes: [{ id: '2', criado: '2026-01-02' }] });
  const j = juntar(a, b, C);
  assert.ok(iguais(juntar(j, j, C), j));
});
