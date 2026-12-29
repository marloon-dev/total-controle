import { db } from '../db.js';
import { icon } from '../icons.js';
import { $, $$, painel, confirmar, toast, menu, gaveta, tabela, linhaMais, ligarLinhas, lerForm, input, textarea, select, secao, escolher } from '../ui.js';
import { esc, money, date, today, addDays, parseNum, periodoRange, inRange, PERIODOS } from '../fmt.js';
import { topo, ligarTopo, abas, refCampo, ligarRefs, nomeCliente, nomeFornecedor, itensBloco, lerItens, ligarItens, totaisPedido, blocosExtra, lerExtras, opcoesLista, anexosBloco, ligarAnexos, lerAnexos } from '../comum.js';

let estado = { aba: 'ult', status: null, filtro: { periodo: null, status: '', clienteId: '', fornecedorId: '' } };
const statusDe = (id) => db.settings.status.find((s) => s.id === id) || { nome: id, cor: '#888' };

export function render(el, q) {
  const draw = () => {
    const pedidos = db.list('pedidos');
    const f = estado.filtro;
    const range = f.periodo ? periodoRange(f.periodo) : estado.aba === 'ult' ? [addDays(today(), -29), today()] : [addDays(today(), 1), addDays(today(), 30)];
    let lista = pedidos.filter((p) => inRange(p.data, range));
    const contagem = Object.fromEntries(db.settings.status.map((s) => [s.id, lista.filter((p) => p.status === s.id).length]));
    if (estado.status) lista = lista.filter((p) => p.status === estado.status);
    if (f.status) lista = lista.filter((p) => p.status === f.status);
    if (f.clienteId) lista = lista.filter((p) => p.clienteId === f.clienteId);
    if (f.fornecedorId) lista = lista.filter((p) => p.fornecedorId === f.fornecedorId);
    lista.sort((a, b) => (b.data + b.numero).localeCompare(a.data + a.numero) || b.numero - a.numero);

    el.innerHTML = `${topo({ novo: 'Novo pedido', onFiltro: 1, opcoes: 1 })}
      <div class="status-cards">${db.settings.status.map((s) => `<button class="stat-card ${estado.status === s.id ? 'on' : ''}" data-st="${s.id}" style="--c:${s.cor}"><span>${esc(s.nome)}</span><b>${contagem[s.id] || 0}</b></button>`).join('')}</div>
      <section class="card">
        ${f.periodo ? `<div class="filtro-ativo">${icon('filter', 16)} ${esc(PERIODOS[f.periodo])} <button class="link" data-limpa>Limpar filtro</button></div>` : abas([['ult', 'Últimos 30 dias'], ['prox', 'Próximos 30 dias']], estado.aba)}
        <div id="tbl"></div>
      </section>`;
    ligarTopo(el, { onNovo: () => abrirForm(null, draw), onFiltro: () => filtro(draw), opcoes: () => opcoesTopo(draw) });
    $$('[data-st]', el).forEach((b) => (b.onclick = () => { estado.status = estado.status === b.dataset.st ? null : b.dataset.st; draw(); }));
    $$('[data-aba]', el).forEach((b) => (b.onclick = () => { estado.aba = b.dataset.aba; draw(); }));
    $('[data-limpa]', el)?.addEventListener('click', () => { estado.filtro = { periodo: null }; draw(); });
    const modo = db.settings.modoPedidos || 'tabela';
    tabela({
      el: $('#tbl', el), linhas: lista,
      colunas: modo === 'compacto'
        ? [{ t: 'Pedido', v: (p) => `<b>nº ${esc(p.numero)}</b> · ${esc(nomeCliente(p.clienteId) || p.referencia || '—')}<br><small class="muted">${date(p.data)}</small>` }, { t: 'Total', cls: 'r', v: (p) => money(totaisPedido(p).total) }]
        : [
          { t: 'Nº', v: (p) => `<b>${esc(p.numero)}</b>` },
          { t: 'Data', v: (p) => date(p.data) },
          { t: 'Cliente', v: (p) => esc(nomeCliente(p.clienteId) || '—') },
          { t: 'Referência', v: (p) => esc(p.referencia || '') },
          { t: 'Estado', v: (p) => { const s = statusDe(p.status); return `<span class="pill" style="--c:${s.cor}">${esc(s.nome)}</span>`; } },
          { t: 'Total', cls: 'r', v: (p) => `<b>${money(totaisPedido(p).total)}</b>` },
          { t: '', cls: 'r', v: () => `<button class="icon-btn" aria-label="Opções">${icon('more')}</button>` },
        ],
      onClick: (p, e) => acoes(e.target.closest('button') || e.target.closest('tr'), p, draw),
    });
  };
  draw();
  if (q.get('novo')) abrirForm(null, draw, q.get('cliente') ? { clienteId: q.get('cliente') } : {});
  if (q.get('id')) { const p = db.get('pedidos', q.get('id')); if (p) abrirForm(p, draw); }
}

function opcoesTopo(draw) {
  return [
    { label: 'Gerar relatório', icon: 'print', acao: () => relatorio() },
    { label: 'Estado inicial do pedido', icon: 'check', acao: async () => {
      const s = await escolher({ titulo: 'Estado inicial dos novos pedidos', itens: db.settings.status, pesquisa: false, render: (s) => `<span class="pill" style="--c:${s.cor}">${esc(s.nome)}</span>${s.id === db.settings.statusInicial ? ' ✓' : ''}` });
      if (s) { db.setSettings({ statusInicial: s.id }); toast('Estado inicial atualizado'); }
    } },
    { label: 'Modo de exibição dos dados', icon: 'menu', acao: () => { db.setSettings({ modoPedidos: (db.settings.modoPedidos || 'tabela') === 'tabela' ? 'compacto' : 'tabela' }); draw(); } },
  ];
}

function filtro(draw) {
  const f = estado.filtro;
  const cl = db.list('clientes'), fo = db.list('fornecedores');
  gaveta({
    titulo: 'Filtrar pedidos',
    corpo: `${select({ name: 'periodo', label: 'Período', value: f.periodo || '30d', options: Object.entries(PERIODOS).map(([v, l]) => ({ v, l })) })}
      ${select({ name: 'status', label: 'Estado', value: f.status, options: [{ v: '', l: 'Todos' }, ...db.settings.status.map((s) => ({ v: s.id, l: s.nome }))] })}
      ${select({ name: 'clienteId', label: 'Cliente', icon: 'clientes', value: f.clienteId, options: [{ v: '', l: 'Nenhum selecionado' }, ...cl.map((c) => ({ v: c.id, l: c.nome }))] })}
      ${select({ name: 'fornecedorId', label: 'Fornecedor', icon: 'fornecedores', value: f.fornecedorId, options: [{ v: '', l: 'Nenhum selecionado' }, ...fo.map((c) => ({ v: c.id, l: c.nome }))] })}`,
    onAplicar: (ov) => { estado.filtro = lerForm(ov); estado.status = null; draw(); },
    onLimpar: () => { estado.filtro = { periodo: null }; draw(); },
  });
}

function acoes(anchor, p, draw) {
  const docs = (tipo) => () => import('../docs.js').then((m) => m.gerar(tipo, p));
  menu(anchor, [
    { label: 'Abrir / editar', icon: 'edit', acao: () => abrirForm(p, draw) },
    { label: 'Alterar estado', icon: 'check', acao: () => mudarStatus(p, draw) },
    '-',
    { label: 'Orçamento (PDF)', icon: 'doc', acao: docs('orcamento') },
    { label: 'Ordem de serviço (PDF)', icon: 'servicos', acao: docs('os') },
    { label: 'Recibo (PDF)', icon: 'receipt', acao: docs('recibo') },
    { label: 'Lista de produtos (PDF)', icon: 'stock', acao: docs('lista') },
    '-',
    { label: 'Lançar receita', icon: 'receitas', acao: () => import('./lancamentos.js').then((m) => m.abrirForm('receitas', null, draw, { pedidoId: p.id, clienteId: p.clienteId, subtotal: totaisPedido(p).total, referencia: `Pedido nº ${p.numero}` })) },
    { label: 'Duplicar pedido', icon: 'copy', acao: () => { const { id, criado, atualizado, stockBaixado, ...resto } = p; db.save('pedidos', { ...resto, numero: db.proximoNumeroPedido(), data: today(), status: db.settings.statusInicial }); bumpNumero(); toast('Pedido duplicado'); draw(); } },
    { label: 'Eliminar', icon: 'trash', perigo: true, acao: async () => {
      if (await confirmar(`Eliminar o pedido nº ${p.numero}? Esta ação não pode ser desfeita.`, { ok: 'Eliminar', perigo: true })) { ajustarStock(p, null); db.remove('pedidos', p.id); toast('Pedido eliminado'); draw(); }
    } },
  ]);
}

async function mudarStatus(p, draw) {
  const s = await escolher({ titulo: 'Alterar estado', itens: db.settings.status, pesquisa: false, render: (s) => `<span class="pill" style="--c:${s.cor}">${esc(s.nome)}</span>${s.id === p.status ? ' ✓' : ''}` });
  if (!s) return;
  const novo = { ...p, status: s.id };
  ajustarStock(p, novo);
  db.save('pedidos', novo); toast(`Estado: ${s.nome}`); draw();
}

// Baixa automática de stock dos produtos com gestão ativa
function ajustarStock(antigo, novo) {
  const mov = {};
  if (antigo?.stockBaixado) for (const i of antigo.produtos || []) if (i.refId) mov[i.refId] = (mov[i.refId] || 0) + i.qtd;
  const baixar = novo && novo.status !== 'cancelado';
  if (baixar) for (const i of novo.produtos || []) if (i.refId) mov[i.refId] = (mov[i.refId] || 0) - i.qtd;
  for (const [id, d] of Object.entries(mov)) {
    const pr = db.get('produtos', id);
    if (pr?.gerirStock && d) db.save('produtos', { ...pr, quantidade: (pr.quantidade || 0) + d });
  }
  if (novo) novo.stockBaixado = baixar;
}
function bumpNumero() { const n = db.settings.numeracao; db.setSettings({ numeracao: { ...n, proximo: db.proximoNumeroPedido() } }); }

export function abrirForm(p, draw, pre = {}) {
  const novo = !p;
  p = p ? structuredClone(p) : { numero: db.proximoNumeroPedido(), data: today(), status: db.settings.statusInicial, campos: {}, condicaoPagamento: db.settings.condicoesPagamento[0] || '', clausulas: db.settings.clausulas, info: db.settings.informacoesPadrao, ...pre };
  const S = db.settings;
  const cp = S.camposPersonalizados.map((c) => {
    const tipo = { texto: 'text', data: 'date', hora: 'time', numero: 'text' }[c.tipo] || 'text';
    return input({ name: 'cp_' + c.id, label: c.nome, type: tipo, value: p.campos?.[c.id] || '', icon: { texto: 'text', data: 'calendar', hora: 'clock', numero: 'hash' }[c.tipo] });
  }).join('');

  const corpo = `<form class="form">
    <div class="grid2">${input({ name: 'numero', label: 'Número do pedido', value: p.numero, icon: 'hash', cls: 'filled' })}${input({ name: 'data', label: 'Data', type: 'date', value: p.data, icon: 'calendar', cls: 'filled' })}</div>
    ${select({ name: 'status', label: 'Estado', value: p.status, icon: 'check', options: S.status.map((s) => ({ v: s.id, l: s.nome })) })}
    ${input({ name: 'referencia', label: 'Referência', value: p.referencia || '', icon: 'search' })}
    ${refCampo({ key: 'clienteId', ic: 'clientes', label: 'Cliente', valor: p.clienteId, texto: nomeCliente(p.clienteId) })}
    ${refCampo({ key: 'fornecedorId', ic: 'fornecedores', label: 'Fornecedor', valor: p.fornecedorId, texto: nomeFornecedor(p.fornecedorId) })}
    <div class="secao-row">${secao('file', 'Campos personalizados', 'Edite-os em Definições › Campos personalizados')}<a class="icon-btn" href="#/definicoes?abrir=campos" aria-label="Editar campos personalizados">${icon('edit', 18)}</a></div>
    ${cp}
    ${secao('info', 'Informações básicas')}
    ${itensBloco('servicos', p.servicos)}
    ${itensBloco('produtos', p.produtos)}
    ${blocosExtra(p)}
    ${linhaMais({ key: 'formaPagamento', ic: 'card', label: 'Forma de pagamento', aberto: !!p.formaPagamento, conteudo: select({ name: 'formaPagamento', label: 'Forma de pagamento', value: p.formaPagamento, options: opcoesLista(S.formasPagamento, p.formaPagamento) }) })}
    ${linhaMais({ key: 'condicaoPagamento', ic: 'wallet', label: 'Condições de pagamento', aberto: !!p.condicaoPagamento, conteudo: `<input name="condicaoPagamento" list="condl" class="inline-in" value="${esc(p.condicaoPagamento || '')}" aria-label="Condições de pagamento"><datalist id="condl">${S.condicoesPagamento.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>` })}
    ${linhaMais({ key: 'qr', ic: 'qr', label: 'Dados de pagamento (IBAN / MB WAY)', aberto: !!p.qr, conteudo: `<input type="hidden" name="qr" value="1"><p class="muted small">${S.qrPagamento.iban || S.qrPagamento.mbway || S.qrPagamento.link ? 'Os dados definidos em Definições serão mostrados no documento, com código QR.' : 'Defina o IBAN, o número MB WAY ou um link de pagamento em Definições › Dados de pagamento.'}</p>` })}
    ${linhaMais({ key: 'clausulas', ic: 'file', label: 'Cláusulas contratuais', aberto: !!p.clausulas, conteudo: `<textarea name="clausulas" rows="4" class="inline-in" aria-label="Cláusulas contratuais">${esc(p.clausulas || '')}</textarea>` })}
    ${anexosBloco('imagens', 'Imagens e informações', p.imagens, 'image')}
    ${anexosBloco('anexos', 'Anexo', p.anexos, 'clip')}
    ${textarea({ name: 'info', label: 'Informações adicionais', value: p.info || '' })}
  </form>`;

  const { el } = painel({
    titulo: novo ? 'Novo pedido' : `Pedido nº ${p.numero}`,
    topo: `<div class="valor-total"><small>Valor total</small><b id="vt">${money(totaisPedido(p).total)}</b></div>`,
    corpo,
    onSave: (ov) => {
      const f = lerForm(ov);
      const campos = {}; for (const c of S.camposPersonalizados) campos[c.id] = f['cp_' + c.id] || '';
      const novoP = {
        ...p, numero: f.numero.trim() || p.numero, data: f.data || today(), status: f.status, referencia: f.referencia, clienteId: f.clienteId || '', fornecedorId: f.fornecedorId || '',
        campos, servicos: lerItens(ov, 'servicos'), produtos: lerItens(ov, 'produtos'), ...lerExtras(f),
        formaPagamento: f.formaPagamento || '', condicaoPagamento: f.condicaoPagamento || '', qr: !!f.qr, clausulas: f.clausulas || '',
        imagens: lerAnexos(ov, 'imagens'), anexos: lerAnexos(ov, 'anexos'), info: f.info,
      };
      if (db.list('pedidos').some((x) => String(x.numero) === String(novoP.numero) && x.id !== p.id)) { toast('Já existe um pedido com este número.', 'erro'); return false; }
      ajustarStock(novo ? null : db.get('pedidos', p.id), novoP);
      const salvo = db.save('pedidos', novoP);
      if (novo) bumpNumero();
      toast(novo ? 'Pedido criado' : 'Pedido guardado');
      draw?.();
      if (novo && S.pdf.configurarAntes === false) return;
      if (novo) setTimeout(() => posGuardar(salvo, draw), 250);
    },
  });
  const form = $('.form', el);
  ligarLinhas(form); ligarRefs(form); ligarAnexos(form);
  ligarItens(form, () => {
    const f = lerForm(form);
    $('#vt', el).textContent = money(totaisPedido({ servicos: lerItens(form, 'servicos'), produtos: lerItens(form, 'produtos'), ...lerExtras(f) }).total);
  });
}

async function posGuardar(p, draw) {
  const r = await escolher({ titulo: `Pedido nº ${p.numero} guardado. Gerar documento?`, pesquisa: false,
    itens: [{ k: 'orcamento', nome: 'Orçamento' }, { k: 'os', nome: 'Ordem de serviço' }, { k: 'recibo', nome: 'Recibo' }] });
  if (r) (await import('../docs.js')).gerar(r.k, p);
}

function relatorio() {
  const [a, b] = estado.filtro.periodo ? periodoRange(estado.filtro.periodo) : [addDays(today(), -29), today()];
  import('../docs.js').then((m) => m.relatorioPedidos(db.list('pedidos').filter((p) => inRange(p.data, [a, b])), a, b));
}
