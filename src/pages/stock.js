import { db } from '../db.js';
import { icon } from '../icons.js';
import { $, $$, painel, confirmar, toast, menu, tabela, lerForm, input, textarea, select, toggle, secao, ligarLinhas, prompt, escolherFicheiro, lerImagem } from '../ui.js';
import { esc, money, num, parseNum } from '../fmt.js';
import { topo, ligarTopo, abas, IVAS, opcoesLista, refCampo, ligarRefs, nomeFornecedor } from '../comum.js';
import { UNIDADES, categoriaCampo } from './servicos.js';

let aba = 'produtos', q = '';
const qtdTxt = (v) => num(v).replace(/,00$/, '');
export const reservado = (id) => db.list('pedidos').filter((p) => !p.stockBaixado && !['cancelado', 'concluido'].includes(p.status))
  .reduce((s, p) => s + (p.produtos || []).filter((i) => i.refId === id).reduce((a, i) => a + i.qtd, 0), 0);

export function render(el, qs) {
  const draw = () => {
    const todos = db.list('produtos');
    let lista = aba === 'produtos' ? todos : todos.filter((p) => p.gerirStock && (p.quantidade || 0) <= (p.quantidadeMinima || 0));
    if (q) lista = lista.filter((p) => JSON.stringify([p.nome, p.codigo, p.marca, p.modelo, p.categoria]).toLowerCase().includes(q.toLowerCase()));
    lista.sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt'));
    el.innerHTML = `${topo({ novo: 'Novo produto', opcoes: 1, extra: `<label class="search pill-search">${icon('search', 18)}<input placeholder="Pesquisar produtos" value="${esc(q)}"></label>` })}
      <div class="center-x">${abas([['produtos', 'Produtos'], ['compras', 'Lista de compras']], aba, 'seg')}</div>
      <section class="card"><div id="tbl"></div></section>`;
    ligarTopo(el, { onNovo: () => abrirForm(null, draw), opcoes: [
      { label: 'Imprimir lista de compras', icon: 'print', acao: () => imprimirCompras() },
      { label: 'Valor total em stock', icon: 'receitas', acao: () => toast(`Custo: ${money(todos.reduce((s, p) => s + (p.gerirStock ? (p.quantidade || 0) * (p.precoCusto || 0) : 0), 0))} · Venda: ${money(todos.reduce((s, p) => s + (p.gerirStock ? (p.quantidade || 0) * (p.precoVenda || 0) : 0), 0))}`, 'info') },
    ] });
    const inp = $('.pill-search input', el);
    inp.oninput = () => { q = inp.value; clearTimeout(inp._t); inp._t = setTimeout(() => { draw(); const n = $('.pill-search input', el); n.focus(); n.setSelectionRange(99, 99); }, 250); };
    $$('[data-aba]', el).forEach((b) => (b.onclick = () => { aba = b.dataset.aba; draw(); }));
    tabela({
      el: $('#tbl', el), linhas: lista, vazioTxt: aba === 'compras' ? 'Nenhum produto abaixo da quantidade mínima' : undefined,
      colunas: aba === 'produtos' ? [
        { t: '', v: (p) => p.foto ? `<img class="thumb" src="${p.foto}" alt="">` : `<span class="thumb ph">${icon('stock', 18)}</span>` },
        { t: 'Produto', v: (p) => `<b>${esc(p.nome)}</b><br><small class="muted">${esc([p.codigo, p.marca, p.modelo].filter(Boolean).join(' · '))}</small>` },
        { t: 'Categoria', v: (p) => esc(p.categoria || '') },
        { t: 'Stock', cls: 'r', v: (p) => p.gerirStock ? `<span class="${(p.quantidade || 0) <= (p.quantidadeMinima || 0) ? 'red-t' : ''}">${qtdTxt(p.quantidade || 0)} ${esc(p.unidade || '')}</span>` : '<span class="muted">—</span>' },
        { t: 'Custo', cls: 'r', v: (p) => money(p.precoCusto) },
        { t: 'Venda', cls: 'r', v: (p) => `<b>${money(p.precoVenda)}</b>` },
        { t: '', cls: 'r', v: () => `<button class="icon-btn" aria-label="Opções">${icon('more')}</button>` },
      ] : [
        { t: 'Produto', v: (p) => `<b>${esc(p.nome)}</b>` },
        { t: 'Fornecedor', v: (p) => esc(nomeFornecedor(p.fornecedorId)) },
        { t: 'Atual', cls: 'r', v: (p) => qtdTxt(p.quantidade || 0) },
        { t: 'Mínima', cls: 'r', v: (p) => qtdTxt(p.quantidadeMinima || 0) },
        { t: 'Ideal', cls: 'r', v: (p) => qtdTxt(p.quantidadeIdeal || 0) },
        { t: 'Comprar', cls: 'r', v: (p) => `<b>${qtdTxt(Math.max(0, (p.quantidadeIdeal || p.quantidadeMinima || 0) - (p.quantidade || 0)))}</b>` },
        { t: '', cls: 'r', v: () => `<button class="icon-btn" aria-label="Opções">${icon('more')}</button>` },
      ],
      onClick: (p, e) => menu(e.target.closest('button') || e.target.closest('tr'), [
        { label: 'Abrir / editar', icon: 'edit', acao: () => abrirForm(p, draw) },
        ...(p.gerirStock ? [{ label: 'Entrada / saída de stock', icon: 'refresh', acao: async () => {
          const v = await prompt(`Movimentar stock de "${p.nome}"`, '', { label: 'Quantidade (use - para saída, ex.: -2)' });
          if (v === null || !parseNum(v)) return;
          db.save('produtos', { ...p, quantidade: (p.quantidade || 0) + parseNum(v) }); toast('Stock atualizado'); draw();
        } }] : []),
        { label: 'Duplicar', icon: 'copy', acao: () => { const { id, criado, ...r } = p; db.save('produtos', { ...r, nome: r.nome + ' (cópia)' }); draw(); } },
        { label: 'Eliminar', icon: 'trash', perigo: true, acao: async () => { if (await confirmar(`Eliminar o produto "${p.nome}"?`, { ok: 'Eliminar', perigo: true })) { db.remove('produtos', p.id); draw(); } } },
      ]),
    });
  };
  draw();
  if (qs?.get('novo')) abrirForm(null, draw);
}

function imprimirCompras() {
  const l = db.list('produtos').filter((p) => p.gerirStock && (p.quantidade || 0) <= (p.quantidadeMinima || 0));
  import('../docs.js').then((m) => m.gerar('lista', { numero: '—', data: new Date().toISOString().slice(0, 10), produtos: l.map((p) => ({ descricao: p.nome, codigo: p.codigo, refId: p.id, qtd: Math.max(0, (p.quantidadeIdeal || p.quantidadeMinima || 0) - (p.quantidade || 0)), preco: p.precoCusto || 0, iva: p.iva ?? 23 })) }));
}

function abrirForm(p, draw) {
  const novo = !p; p = p ? { ...p } : { unidade: 'Unidade', iva: db.settings.ivaPadrao, quantidade: 0, quantidadeIdeal: 0, quantidadeMinima: 0 };
  const cats = db.settings.categoriasProduto;
  const contador = (name, label, v, lock) => `<div class="counter ${lock ? 'lock' : ''}">${lock ? icon('lock', 18) : `<button type="button" class="icon-btn" data-dec="${name}" aria-label="Diminuir">${icon('minus', 18)}</button>`}
    <label><small>${label}</small><input name="${name}" value="${qtdTxt(v || 0)}" inputmode="decimal" ${lock ? 'readonly' : ''}></label>
    ${lock ? `<span title="Quantidade em pedidos ainda não concluídos">${icon('info', 18)}</span>` : `<button type="button" class="icon-btn" data-inc="${name}" aria-label="Aumentar">${icon('plus', 18)}</button>`}</div>`;
  const { el } = painel({
    titulo: novo ? 'Novo produto' : 'Editar produto',
    corpo: `<form class="form">
      <div class="foto-box"><div class="foto" id="foto">${p.foto ? `<img src="${p.foto}" alt="">` : `${icon('image', 36)}<small>Adicione uma imagem</small>`}</div>
        <div><b>Foto do produto</b><button type="button" class="btn success small" id="addFoto">Adicionar imagem</button>${p.foto ? '<button type="button" class="btn ghost small" id="rmFoto">Remover</button>' : ''}</div></div>
      ${secao('info', 'Informações básicas')}
      ${input({ name: 'nome', label: 'Nome', value: p.nome, icon: 'text' })}
      ${categoriaCampo(p.categoria, cats)}
      <div class="with-btn">${input({ name: 'codigo', label: 'Código / Referência', value: p.codigo, icon: 'qr' })}<button type="button" class="icon-btn" id="gerarCod" aria-label="Gerar código">${icon('refresh', 18)}</button></div>
      ${select({ name: 'unidade', label: 'Unidade de medida', value: p.unidade, icon: 'search', options: opcoesLista(UNIDADES, p.unidade).slice(1) })}
      ${secao('receitas', 'Preço de venda e custo')}
      <div class="grid2">${input({ name: 'precoVenda', label: 'Preço de venda (s/ IVA)', value: num(p.precoVenda || 0), icon: 'tag', cls: 'filled', attrs: 'inputmode="decimal"' })}
      ${select({ name: 'iva', label: 'Taxa de IVA', value: p.iva, options: IVAS })}</div>
      ${input({ name: 'precoCusto', label: 'Preço de custo', value: num(p.precoCusto || 0), icon: 'receipt', cls: 'filled', attrs: 'inputmode="decimal"' })}
      <div class="grid2">${input({ name: 'margem', label: 'Margem de lucro (%)', value: '', icon: 'percent', cls: 'filled', attrs: 'inputmode="decimal" title="Lucro sobre o preço de venda"' })}
      ${input({ name: 'markup', label: 'Markup (%)', value: '', icon: 'percent', cls: 'filled', attrs: 'inputmode="decimal" title="Lucro sobre o preço de custo"' })}</div>
      ${secao('financas', 'Gestão de stock')}
      ${toggle({ name: 'gerirStock', label: 'Ativar gestão', sub: 'Baixa automática no stock', checked: p.gerirStock, icon: 'stock' })}
      <div class="stock-box" ${p.gerirStock ? '' : 'hidden'}>
        ${contador('quantidade', 'Quantidade', p.quantidade)}${contador('quantidadeIdeal', 'Quantidade ideal', p.quantidadeIdeal)}
        ${contador('quantidadeMinima', 'Quantidade mínima', p.quantidadeMinima)}${contador('reservada', 'Quantidade reservada', novo ? 0 : reservado(p.id), true)}</div>
      ${secao('file', 'Outras informações')}
      ${refCampo({ key: 'fornecedorId', ic: 'fornecedores', label: 'Fornecedor', valor: p.fornecedorId, texto: nomeFornecedor(p.fornecedorId) })}
      ${input({ name: 'marca', label: 'Marca', value: p.marca, icon: 'text' })}
      ${input({ name: 'modelo', label: 'Modelo', value: p.modelo, icon: 'text' })}
      ${textarea({ name: 'descricao', label: 'Descrição', value: p.descricao })}
    </form>`,
    onSave: (ov) => {
      const f = lerForm(ov);
      if (!f.nome.trim()) { toast('Indique o nome do produto.', 'erro'); return false; }
      if (f.categoria && !cats.includes(f.categoria)) db.setSettings({ categoriasProduto: [...cats, f.categoria] });
      const { margem, markup, reservada, ...resto } = f;
      db.save('produtos', { ...p, ...resto, precoVenda: parseNum(f.precoVenda), precoCusto: parseNum(f.precoCusto), iva: +f.iva,
        quantidade: parseNum(f.quantidade), quantidadeIdeal: parseNum(f.quantidadeIdeal), quantidadeMinima: parseNum(f.quantidadeMinima) });
      toast(novo ? 'Produto registado' : 'Guardado'); draw();
    },
  });
  const form = $('.form', el);
  ligarLinhas(form); ligarRefs(form);
  const F = (n) => $(`[name=${n}]`, form);
  const calc = (origem) => {
    let v = parseNum(F('precoVenda').value), c = parseNum(F('precoCusto').value);
    if (origem === 'margem' && c) { const m = parseNum(F('margem').value); if (m < 100) { v = c / (1 - m / 100); F('precoVenda').value = num(v); } }
    if (origem === 'markup' && c) { v = c * (1 + parseNum(F('markup').value) / 100); F('precoVenda').value = num(v); }
    if (origem !== 'margem') F('margem').value = v ? num(((v - c) / v) * 100) : num(0);
    if (origem !== 'markup') F('markup').value = c ? num(((v - c) / c) * 100) : num(0);
  };
  calc();
  form.addEventListener('change', (e) => {
    if (['precoVenda', 'precoCusto'].includes(e.target.name)) { e.target.value = num(parseNum(e.target.value)); calc(); }
    if (['margem', 'markup'].includes(e.target.name)) calc(e.target.name);
    if (e.target.name === 'gerirStock') $('.stock-box', form).hidden = !e.target.checked;
  });
  form.addEventListener('click', async (e) => {
    const i = e.target.closest('[data-inc],[data-dec]');
    if (i) { const n = i.dataset.inc || i.dataset.dec, inp = F(n); inp.value = qtdTxt(Math.max(0, parseNum(inp.value) + (i.dataset.inc ? 1 : -1))); el.marcarSujo(); }
  });
  $('#gerarCod', form).onclick = () => { F('codigo').value = 'P' + String(Date.now()).slice(-7); el.marcarSujo(); };
  $('#addFoto', form).onclick = async () => {
    const [f] = await escolherFicheiro('image/*'); if (!f) return;
    p.foto = await lerImagem(f, 800, 0.8); $('#foto', form).innerHTML = `<img src="${p.foto}" alt="">`; el.marcarSujo();
  };
  $('#rmFoto', form)?.addEventListener('click', () => { p.foto = ''; $('#foto', form).innerHTML = `${icon('image', 36)}<small>Adicione uma imagem</small>`; el.marcarSujo(); });
}
