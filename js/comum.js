// Peças partilhadas entre páginas
import { db } from './db.js';
import { icon } from './icons.js';
import { $, $$, escolher, linhaMais, menu } from './ui.js';
import { esc, money, num, parseNum, PERIODOS } from './fmt.js';

export function topo({ novo, onNovo, onFiltro, opcoes, extra = '' }) {
  return `<div class="toolbar ${extra ? '' : 'so-acoes'}">
    ${extra ? `<div class="tb-extra">${extra}</div>` : ''}
    <div class="tb-acoes">
      ${onFiltro ? `<button class="btn outline" data-filtro>${icon('filter', 17)}<span>Filtrar</span></button>` : ''}
      ${opcoes ? `<button class="btn outline icon-only" data-opcoes aria-label="Mais opções" title="Mais opções">${icon('more', 18)}</button>` : ''}
      ${novo ? `<button class="btn primary" data-novo>${icon('plus', 17)} ${esc(novo)}</button>` : ''}
    </div>
  </div>`;
}
export function ligarTopo(el, { onNovo, onFiltro, opcoes }) {
  $('[data-novo]', el)?.addEventListener('click', onNovo);
  $('[data-filtro]', el)?.addEventListener('click', onFiltro);
  $('[data-opcoes]', el)?.addEventListener('click', (e) => menu(e.currentTarget, typeof opcoes === 'function' ? opcoes() : opcoes));
}

export const abas = (itens, ativo, cor = '') => `<div class="tabs ${cor}" role="tablist">${itens.map(([k, l]) => `<button role="tab" data-aba="${k}" class="${k === ativo ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;

export function escolherPeriodo(anchor, atual, onSel) {
  menu(anchor, Object.entries(PERIODOS).map(([k, l]) => ({ label: (k === atual ? '✓ ' : '') + l, acao: () => onSel(k) })));
}

// ----- Seletores de entidades -----
const nomePessoa = (p) => p ? (p.nome || p.empresa || '(sem nome)') : '';
export const nomeCliente = (id) => nomePessoa(db.get('clientes', id));
export const nomeFornecedor = (id) => nomePessoa(db.get('fornecedores', id));

export async function escolherPessoa(col) {
  const { abrirForm } = await import('./pages/pessoas.js');
  return escolher({
    titulo: col === 'clientes' ? 'Selecionar cliente' : 'Selecionar fornecedor',
    itens: db.list(col).filter((x) => !x.arquivado),
    render: (p) => `<b>${esc(nomePessoa(p))}</b><small>${esc([p.telefone1, p.email].filter(Boolean).join(' · '))}</small>`,
    onNovo: () => new Promise((r) => abrirForm(col, null, r)),
  });
}
export function escolherPedido() {
  return escolher({
    titulo: 'Selecionar pedido',
    itens: [...db.list('pedidos')].reverse(),
    render: (p) => `<b>Pedido nº ${esc(p.numero)}</b><small>${esc(nomeCliente(p.clienteId) || p.referencia || '')} · ${money(totaisPedido(p).total)}</small>`,
  });
}

// Campo de referência a entidade (cliente / fornecedor / pedido)
export function refCampo({ key, ic, label, valor, texto }) {
  return `<div class="linha-mais ref ${valor ? 'aberto' : ''}" data-ref="${key}">
    <div class="lm-head">${icon(ic, 20)}<span class="grow">${valor ? `<small>${esc(label)}</small>${esc(texto)}` : esc(label)}</span>
    <input type="hidden" name="${key}" value="${esc(valor || '')}">
    <button type="button" class="icon-btn lm-add" aria-label="Escolher ${esc(label)}">${icon('plus', 20)}</button>
    <button type="button" class="icon-btn lm-del danger" aria-label="Remover ${esc(label)}">${icon('trash', 20)}</button></div></div>`;
}
export function ligarRefs(root) {
  root.addEventListener('click', async (e) => {
    const r = e.target.closest('[data-ref]'); if (!r) return;
    e.stopPropagation();
    const key = r.dataset.ref;
    const meta = { clienteId: ['clientes', 'clientes', 'Cliente'], fornecedorId: ['fornecedores', 'fornecedores', 'Fornecedor'], pedidoId: ['pedidos', 'pedidos', 'Pedido'] }[key];
    if (e.target.closest('.lm-del')) { r.outerHTML = refCampo({ key, ic: meta[1], label: meta[2] }); root.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const sel = key === 'pedidoId' ? await escolherPedido() : await escolherPessoa(meta[0]);
    if (!sel) return;
    const txt = key === 'pedidoId' ? `Pedido nº ${sel.numero}` : nomePessoa(sel);
    r.outerHTML = refCampo({ key, ic: meta[1], label: meta[2], valor: sel.id, texto: txt });
    root.dispatchEvent(new CustomEvent('ref', { detail: { key, item: sel }, bubbles: true }));
    root.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
}

// ----- Itens (serviços e produtos) com IVA -----
export const IVAS = [{ v: 23, l: '23 %' }, { v: 13, l: '13 %' }, { v: 6, l: '6 %' }, { v: 0, l: 'Isento' }];

export function linhaItemHtml(tipo, it) {
  return `<div class="item-row" data-tipo="${tipo}">
    <input class="it-desc" value="${esc(it.descricao || '')}" placeholder="${tipo === 'servicos' ? 'Descrição do serviço' : 'Produto'}" aria-label="Descrição">
    <input class="it-qtd num" value="${num(it.qtd ?? 1).replace(/,00$/, '')}" aria-label="Quantidade" title="Quantidade">
    <input class="it-preco num" value="${num(it.preco || 0)}" aria-label="Preço unitário" title="Preço unitário (s/ IVA)">
    <select class="it-iva" aria-label="IVA">${IVAS.map((o) => `<option value="${o.v}" ${+o.v === +(it.iva ?? db.settings.ivaPadrao) ? 'selected' : ''}>${o.l}</option>`).join('')}</select>
    <span class="it-total">${money((it.qtd ?? 1) * (it.preco || 0))}</span>
    <input type="hidden" class="it-ref" value="${esc(it.refId || '')}"><input type="hidden" class="it-cod" value="${esc(it.codigo || '')}">
    <button type="button" class="icon-btn danger it-del" aria-label="Remover item">${icon('trash', 18)}</button></div>`;
}
export function itensBloco(tipo, itens = []) {
  const label = tipo === 'servicos' ? 'Serviços' : 'Produtos';
  return linhaMais({
    key: tipo, ic: tipo === 'servicos' ? 'servicos' : 'stock', label, aberto: itens.length > 0,
    conteudo: `<div class="itens-head"><span>Descrição</span><span>Qtd.</span><span>Preço</span><span>IVA</span><span>Total</span><span></span></div>
      <div class="itens" data-itens="${tipo}">${itens.map((i) => linhaItemHtml(tipo, i)).join('')}</div>
      <div class="itens-acoes"><button type="button" class="btn small outline" data-add-cat="${tipo}">${icon('search', 16)} Do catálogo</button>
      <button type="button" class="btn small ghost" data-add-livre="${tipo}">${icon('plus', 16)} Item livre</button></div>`,
  });
}
export function lerItens(root, tipo) {
  if ($(`[data-linha="${tipo}"]`, root)?.classList.contains('aberto') === false) return [];
  return $$(`[data-itens="${tipo}"] .item-row`, root).map((r) => ({
    descricao: $('.it-desc', r).value.trim(), qtd: parseNum($('.it-qtd', r).value), preco: parseNum($('.it-preco', r).value),
    iva: +$('.it-iva', r).value, refId: $('.it-ref', r).value, codigo: $('.it-cod', r).value,
  })).filter((i) => i.descricao || i.preco);
}
export function ligarItens(root, onChange) {
  const recalc = () => {
    $$('.item-row', root).forEach((r) => ($('.it-total', r).textContent = money(parseNum($('.it-qtd', r).value) * parseNum($('.it-preco', r).value))));
    onChange?.();
  };
  root.addEventListener('input', (e) => { if (e.target.closest('.item-row') || e.target.closest('[data-calc]')) recalc(); });
  root.addEventListener('change', (e) => { if (e.target.closest('.item-row') || e.target.closest('[data-calc]')) recalc(); });
  root.addEventListener('focusout', (e) => { if (e.target.matches('.it-preco')) e.target.value = num(parseNum(e.target.value)); });
  root.addEventListener('abrir', (e) => {
    const t = e.target.dataset?.linha;
    if ((t === 'servicos' || t === 'produtos') && !$(`[data-itens="${t}"] .item-row`, root)) addCatalogo(t);
  });
  root.addEventListener('remover', (e) => { const t = e.target.dataset?.linha; if (t === 'servicos' || t === 'produtos') { $(`[data-itens="${t}"]`, root).innerHTML = ''; recalc(); } });
  const addLinha = (tipo, it) => { $(`[data-itens="${tipo}"]`, root).insertAdjacentHTML('beforeend', linhaItemHtml(tipo, it)); recalc(); };
  const addCatalogo = async (tipo) => {
    const lista = db.list(tipo);
    if (!lista.length) return addLinha(tipo, {});
    const sel = await escolher({ titulo: tipo === 'servicos' ? 'Adicionar serviço' : 'Adicionar produto', itens: lista,
      render: (x) => `<b>${esc(x.nome || x.descricao)}</b><small>${money(x.preco ?? x.precoVenda)}${x.gerirStock ? ` · Stock: ${num(x.quantidade).replace(/,00$/, '')}` : ''}</small>` });
    if (sel) addLinha(tipo, { descricao: sel.nome || sel.descricao, preco: sel.preco ?? sel.precoVenda, qtd: 1, refId: sel.id, codigo: sel.codigo, iva: sel.iva ?? db.settings.ivaPadrao });
    else if (!$(`[data-itens="${tipo}"] .item-row`, root)) $(`[data-linha="${tipo}"]`, root).classList.remove('aberto');
  };
  root.addEventListener('click', (e) => {
    const c = e.target.closest('[data-add-cat]'); if (c) addCatalogo(c.dataset.addCat);
    const l = e.target.closest('[data-add-livre]'); if (l) addLinha(l.dataset.addLivre, {});
    const d = e.target.closest('.it-del'); if (d) { d.closest('.item-row').remove(); recalc(); root.dispatchEvent(new Event('input', { bubbles: true })); }
  });
}

export function totaisPedido(p) {
  const itens = [...(p.servicos || []), ...(p.produtos || [])];
  const sub = (arr) => (arr || []).reduce((s, i) => s + i.qtd * i.preco, 0);
  const subServ = sub(p.servicos), subProd = sub(p.produtos), base = (p.subtotal || 0);
  const bruto = subServ + subProd + base;
  const desc = p.desconto ? (p.desconto.tipo === 'pct' ? (bruto * p.desconto.valor) / 100 : +p.desconto.valor || 0) : 0;
  const fator = bruto ? (bruto - desc) / bruto : 1;
  const iva = itens.reduce((s, i) => s + i.qtd * i.preco * fator * (i.iva / 100), 0);
  const desloc = +p.deslocamento || 0;
  return { subServ, subProd, bruto, desc, iva, desloc, total: bruto - desc + iva + desloc };
}

// Bloco de desconto/deslocação/garantia (comum a pedidos e receitas)
export function blocosExtra(p) {
  return `
  ${linhaMais({ key: 'desconto', ic: 'percent', label: 'Desconto', aberto: !!p.desconto, conteudo: `<div class="grid2" data-calc>
      <label class="field filled"><span>Tipo</span><select name="descTipo"><option value="valor" ${p.desconto?.tipo !== 'pct' ? 'selected' : ''}>Valor (€)</option><option value="pct" ${p.desconto?.tipo === 'pct' ? 'selected' : ''}>Percentagem (%)</option></select></label>
      <label class="field"><span>Desconto</span><input name="descValor" class="num" value="${p.desconto ? num(p.desconto.valor) : ''}" placeholder=" "></label></div>` })}
  ${linhaMais({ key: 'deslocamento', ic: 'truck', label: db.settings.pdf.deslocamentoTitulo || 'Deslocação', aberto: !!p.deslocamento, conteudo: `<div data-calc><label class="field"><span>Valor da deslocação</span><input name="deslocamento" class="num" value="${p.deslocamento ? num(p.deslocamento) : ''}" placeholder=" "></label></div>` })}
  ${linhaMais({ key: 'garantia', ic: 'badge', label: 'Garantia', aberto: !!p.garantia, conteudo: `<label class="field"><span>Garantia (ex.: 90 dias, 2 anos)</span><input name="garantia" value="${esc(p.garantia || '')}" placeholder=" "></label>` })}`;
}
export function lerExtras(f) {
  return {
    desconto: f.descValor ? { tipo: f.descTipo, valor: parseNum(f.descValor) } : null,
    deslocamento: f.deslocamento ? parseNum(f.deslocamento) : 0,
    garantia: f.garantia || '',
  };
}

export function opcoesLista(lista, atual) {
  return [{ v: '', l: '—' }, ...lista.map((x) => ({ v: x, l: x })), ...(atual && !lista.includes(atual) ? [{ v: atual, l: atual }] : [])];
}

// Anexos (imagens/ficheiros guardados como dataURL)
export function anexosBloco(key, label, lista = [], ic = 'clip') {
  return linhaMais({ key, ic, label, aberto: lista.length > 0, conteudo: `<div class="anexos" data-anexos="${key}">${lista.map(anexoHtml).join('')}</div>
    <button type="button" class="btn small outline" data-add-anexo="${key}">${icon('upload', 16)} Adicionar ${key === 'imagens' ? 'imagem' : 'ficheiro'}</button>` });
}
const anexoHtml = (a) => `<div class="anexo" data-src="${esc(a.src)}" data-nome="${esc(a.nome || '')}">${a.src.startsWith('data:image') ? `<img src="${a.src}" alt="">` : icon('doc', 28)}
  <input class="anx-leg" value="${esc(a.legenda || a.nome || '')}" placeholder="Legenda" aria-label="Legenda"><button type="button" class="icon-btn danger anx-del" aria-label="Remover">${icon('x', 16)}</button></div>`;
export function ligarAnexos(root) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-add-anexo]');
    if (b) {
      const { escolherFicheiro, lerImagem } = await import('./ui.js');
      const q = { baixa: [800, 0.6], media: [1400, 0.75], alta: [2200, 0.9] }[db.settings.qualidadeImagens] || [1400, 0.75];
      const fs = await escolherFicheiro(b.dataset.addAnexo === 'imagens' ? 'image/*' : '*/*', true);
      for (const f of fs) {
        const src = await lerImagem(f, ...q);
        $(`[data-anexos="${b.dataset.addAnexo}"]`, root).insertAdjacentHTML('beforeend', anexoHtml({ src, nome: f.name }));
      }
      root.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const d = e.target.closest('.anx-del'); if (d) d.closest('.anexo').remove();
  });
  root.addEventListener('abrir', (e) => { const k = e.target.dataset?.linha; if ((k === 'imagens' || k === 'anexos') && !$(`[data-anexos="${k}"] .anexo`, root)) $(`[data-add-anexo="${k}"]`, root).click(); });
}
export const lerAnexos = (root, key) => $(`[data-linha="${key}"]`, root)?.classList.contains('aberto') ? $$(`[data-anexos="${key}"] .anexo`, root).map((a) => ({ src: a.dataset.src, nome: a.dataset.nome, legenda: $('.anx-leg', a).value })) : [];

export { esc };
