import { db } from '../db.js';
import { icon } from '../icons.js';
import { $, painel, confirmar, toast, menu, tabela, lerForm, input, textarea, select, linhaMais, ligarLinhas } from '../ui.js';
import { esc, money, num, parseNum } from '../fmt.js';
import { topo, ligarTopo, IVAS, opcoesLista } from '../comum.js';

export const UNIDADES = ['Unidade', 'Hora', 'Dia', 'Serviço', 'm', 'm²', 'm³', 'kg', 'L', 'Caixa', 'Conjunto', 'Visita'];
let q = '';

export function render(el, qs) {
  const draw = () => {
    let lista = db.list('servicos');
    if (q) lista = lista.filter((s) => JSON.stringify([s.descricao, s.categoria]).toLowerCase().includes(q.toLowerCase()));
    lista.sort((a, b) => (a.descricao || '').localeCompare(b.descricao || '', 'pt'));
    el.innerHTML = `${topo({ novo: 'Novo serviço', extra: `<label class="search pill-search">${icon('search', 18)}<input placeholder="Pesquisar serviços" value="${esc(q)}"></label>` })}<section class="card"><div id="tbl"></div></section>`;
    ligarTopo(el, { onNovo: () => abrirForm(null, draw) });
    const inp = $('.pill-search input', el);
    inp.oninput = () => { q = inp.value; clearTimeout(inp._t); inp._t = setTimeout(() => { draw(); const n = $('.pill-search input', el); n.focus(); n.setSelectionRange(99, 99); }, 250); };
    tabela({
      el: $('#tbl', el), linhas: lista,
      colunas: [
        { t: 'Descrição', v: (s) => `<b>${esc(s.descricao)}</b>${s.detalhe ? `<br><small class="muted">${esc(s.detalhe.slice(0, 90))}</small>` : ''}` },
        { t: 'Categoria', v: (s) => esc(s.categoria || '') },
        { t: 'Unidade', v: (s) => esc(s.unidade || '') },
        { t: 'IVA', v: (s) => (s.iva ? s.iva + ' %' : 'Isento') },
        { t: 'Preço', cls: 'r', v: (s) => `<b>${money(s.preco)}</b>` },
        { t: '', cls: 'r', v: () => `<button class="icon-btn" aria-label="Opções">${icon('more')}</button>` },
      ],
      onClick: (s, e) => menu(e.target.closest('button') || e.target.closest('tr'), [
        { label: 'Abrir / editar', icon: 'edit', acao: () => abrirForm(s, draw) },
        { label: 'Eliminar', icon: 'trash', perigo: true, acao: async () => { if (await confirmar(`Eliminar o serviço "${s.descricao}"?`, { ok: 'Eliminar', perigo: true })) { db.remove('servicos', s.id); draw(); } } },
      ]),
    });
  };
  draw();
  if (qs?.get('novo')) abrirForm(null, draw);
}

function abrirForm(s, draw) {
  const novo = !s; s = s || { unidade: 'Unidade', iva: db.settings.ivaPadrao };
  const cats = db.settings.categoriasServico;
  const { el } = painel({
    titulo: novo ? 'Novo serviço' : 'Editar serviço',
    corpo: `<form class="form">
      ${input({ name: 'descricao', label: 'Descrição', value: s.descricao })}
      ${textarea({ name: 'detalhe', label: 'Descrição detalhada', value: s.detalhe })}
      <div class="grid2">${input({ name: 'preco', label: 'Preço (s/ IVA)', value: num(s.preco || 0), cls: 'filled', attrs: 'inputmode="decimal"' })}
      ${select({ name: 'iva', label: 'Taxa de IVA', value: s.iva, options: IVAS })}</div>
      ${categoriaCampo(s.categoria, cats)}
      ${select({ name: 'unidade', label: 'Unidade de medida', value: s.unidade, icon: 'search', options: opcoesLista(UNIDADES, s.unidade).slice(1) })}
    </form>`,
    onSave: (ov) => {
      const f = lerForm(ov);
      if (!f.descricao.trim()) { toast('Indique a descrição.', 'erro'); return false; }
      if (f.categoria && !cats.includes(f.categoria)) db.setSettings({ categoriasServico: [...cats, f.categoria] });
      db.save('servicos', { ...s, ...f, preco: parseNum(f.preco), iva: +f.iva });
      toast(novo ? 'Serviço registado' : 'Guardado'); draw();
    },
  });
  ligarLinhas($('.form', el));
}

export const categoriaCampo = (valor, cats) => linhaMais({ key: 'categoria', ic: 'category', label: 'Selecionar categoria', aberto: !!valor,
  conteudo: `<label class="field"><span>Categoria (escolha ou escreva uma nova)</span><input name="categoria" list="catl" value="${esc(valor || '')}" placeholder=" "></label><datalist id="catl">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>` });
