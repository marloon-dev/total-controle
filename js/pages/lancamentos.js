// Receitas e Despesas (mesma estrutura, cores e campos diferentes)
import { db, uid } from '../db.js';
import { icon } from '../icons.js';
import { $, $$, painel, confirmar, toast, menu, gaveta, tabela, linhaMais, ligarLinhas, lerForm, input, textarea, select, toggle, secao, escolher } from '../ui.js';
import { esc, money, num, date, today, addDays, parseNum, periodoRange, inRange, PERIODOS, dateLong } from '../fmt.js';
import { bloqueio } from '../caixa.js';
import { topo, ligarTopo, abas, refCampo, ligarRefs, nomeCliente, nomeFornecedor, itensBloco, lerItens, ligarItens, totaisPedido, blocosExtra, lerExtras, opcoesLista, anexosBloco, ligarAnexos, lerAnexos } from '../comum.js';

const T = {
  receitas: { um: 'receita', Novo: 'Nova receita', cor: 'green', btn: 'success', pago: 'Já foi recebida', dataPago: 'Data do recebimento', estadoPago: 'Recebida', conta: 'Destino da receita', valorLbl: 'Valor da receita',
    cards: ['Receitas pendentes', 'Receitas recebidas', 'Total'], dicas: ['Este é o valor das suas receitas pendentes.', 'Este é o valor das suas receitas recebidas, sem considerar as pendentes.', 'Total em receitas, considerando as pendentes.'] },
  despesas: { um: 'despesa', Novo: 'Nova despesa', cor: 'red', btn: 'danger', pago: 'Já foi paga', dataPago: 'Data do pagamento', estadoPago: 'Paga', conta: 'Origem do pagamento', valorLbl: 'Valor da despesa',
    cards: ['Despesas pendentes', 'Despesas pagas', 'Total'], dicas: ['Este é o valor das suas despesas pendentes.', 'Este é o valor das suas despesas pagas, sem considerar as pendentes.', 'Total de despesas, considerando as pendentes.'] },
};
const estados = { receitas: { aba: 'ult', filtro: {} }, despesas: { aba: 'ult', filtro: {} } };

// Impede alterar lançamentos de um dia com o caixa fechado
function travado(...ls) {
  const cx = ls.map(bloqueio).find(Boolean);
  if (cx) toast(`O caixa de ${date(cx.data)} já foi fechado. Para alterar, reabra-o na página Caixa.`, 'erro');
  return !!cx;
}

export const estadoLanc = (l) => l.pago ? 'pago' : l.vencimento < today() ? 'atrasado' : 'pendente';

export function render(el, tipo, q) {
  const t = T[tipo], st = estados[tipo];
  const draw = () => {
    const f = st.filtro;
    const range = f.periodo ? periodoRange(f.periodo) : st.aba === 'ult' ? [addDays(today(), -29), today()] : [addDays(today(), 1), addDays(today(), 30)];
    let lista = db.list(tipo).filter((l) => inRange(l.vencimento, range));
    if (f.estado) lista = lista.filter((l) => estadoLanc(l) === f.estado);
    if (f.clienteId) lista = lista.filter((l) => l.clienteId === f.clienteId);
    if (f.conta) lista = lista.filter((l) => l.conta === f.conta);
    if (f.categoria) lista = lista.filter((l) => l.categoria === f.categoria);
    lista.sort((a, b) => (b.vencimento || '').localeCompare(a.vencimento || ''));
    const pend = lista.filter((l) => !l.pago).reduce((s, l) => s + l.valor, 0), pago = lista.filter((l) => l.pago).reduce((s, l) => s + l.valor, 0);
    el.innerHTML = `${topo({ novo: t.Novo, onFiltro: 1, opcoes: 1 })}
      <div class="sum-cards ${t.cor}">${[pend, pago, pend + pago].map((v, i) => `<div class="sum-card" title="${esc(t.dicas[i])}"><span>${t.cards[i]} ${icon('info', 14)}</span><b>${money(v)}</b></div>`).join('')}</div>
      <section class="card">${f.periodo ? `<div class="filtro-ativo">${icon('filter', 16)} ${esc(PERIODOS[f.periodo])} <button class="link" data-limpa>Limpar filtro</button></div>` : abas([['ult', 'Últimos 30 dias'], ['prox', 'Próximos 30 dias']], st.aba, t.cor)}<div id="tbl"></div></section>`;
    ligarTopo(el, {
      onNovo: () => abrirForm(tipo, null, draw), onFiltro: () => filtro(tipo, draw),
      opcoes: [{ label: 'Gerar relatório', icon: 'print', acao: () => import('../docs.js').then((m) => m.relatorioLancamentos(tipo, lista, ...range)) }],
    });
    $$('[data-aba]', el).forEach((b) => (b.onclick = () => { st.aba = b.dataset.aba; draw(); }));
    $('[data-limpa]', el)?.addEventListener('click', () => { st.filtro = {}; draw(); });
    tabela({
      el: $('#tbl', el), linhas: lista,
      colunas: [
        { t: 'Vencimento', v: (l) => date(l.vencimento) },
        { t: tipo === 'receitas' ? 'Referência' : 'Descrição', v: (l) => esc(l.referencia || l.descricao || '—') + (l.parcela ? ` <small class="muted">(${esc(l.parcela)})</small>` : '') },
        { t: tipo === 'receitas' ? 'Cliente' : 'Categoria', v: (l) => esc(tipo === 'receitas' ? nomeCliente(l.clienteId) : l.categoria || '') },
        { t: tipo === 'receitas' ? 'Destino' : 'Origem', v: (l) => esc(contaNome(l.conta)) },
        { t: 'Estado', v: (l) => pillEstado(tipo, l) },
        { t: 'Valor', cls: 'r', v: (l) => `<b class="${t.cor}-t">${money(l.valor)}</b>` },
        { t: '', cls: 'r', v: () => `<button class="icon-btn" aria-label="Opções">${icon('more')}</button>` },
      ],
      onClick: (l, e) => menu(e.target.closest('button') || e.target.closest('tr'), [
        { label: 'Abrir / editar', icon: 'edit', acao: () => abrirForm(tipo, l, draw) },
        { label: l.pago ? 'Marcar como pendente' : `Marcar como ${t.estadoPago.toLowerCase()}`, icon: 'check', acao: () => { const n = { ...l, pago: !l.pago, dataPago: l.pago ? '' : today() }; if (travado(l, n)) return; db.save(tipo, n); draw(); } },
        { label: 'Duplicar', icon: 'copy', acao: () => { const { id, criado, ...r } = l; if (travado(r)) return; db.save(tipo, r); draw(); toast('Duplicado'); } },
        { label: 'Eliminar', icon: 'trash', perigo: true, acao: async () => { if (travado(l)) return; if (await confirmar(`Eliminar esta ${t.um}?`, { ok: 'Eliminar', perigo: true })) { db.remove(tipo, l.id); draw(); toast('Eliminado'); } } },
      ]),
    });
  };
  draw();
  if (q?.get('novo')) abrirForm(tipo, null, draw);
}

export const contaNome = (id) => db.settings.contas.find((c) => c.id === id)?.nome || '';
export function pillEstado(tipo, l) {
  const e = estadoLanc(l);
  const [txt, cor] = e === 'pago' ? [T[tipo].estadoPago, tipo === 'receitas' ? '#0e9f6e' : '#e5574f'] : e === 'atrasado' ? ['Atrasada', '#f59e0b'] : ['Pendente', '#6b7280'];
  return `<span class="pill" style="--c:${cor}">${txt}</span>`;
}

function filtro(tipo, draw) {
  const st = estados[tipo], f = st.filtro;
  gaveta({
    titulo: `Filtrar ${tipo}`,
    corpo: `${select({ name: 'periodo', label: 'Período', value: f.periodo || '30d', options: Object.entries(PERIODOS).map(([v, l]) => ({ v, l })) })}
      ${select({ name: 'estado', label: 'Estado', value: f.estado, options: [{ v: '', l: 'Todos' }, { v: 'pago', l: T[tipo].estadoPago }, { v: 'pendente', l: 'Pendente' }, { v: 'atrasado', l: 'Atrasada' }] })}
      ${tipo === 'receitas' ? select({ name: 'clienteId', label: 'Cliente', value: f.clienteId, options: [{ v: '', l: 'Nenhum selecionado' }, ...db.list('clientes').map((c) => ({ v: c.id, l: c.nome }))] })
        : select({ name: 'categoria', label: 'Categoria', value: f.categoria, options: [{ v: '', l: 'Todas' }, ...db.settings.categoriasDespesa.map((c) => ({ v: c, l: c }))] })}
      ${select({ name: 'conta', label: T[tipo].conta, value: f.conta, options: [{ v: '', l: 'Todas' }, ...db.settings.contas.map((c) => ({ v: c.id, l: c.nome }))] })}`,
    onAplicar: (ov) => { st.filtro = lerForm(ov); draw(); },
    onLimpar: () => { st.filtro = {}; draw(); },
  });
}

export function abrirForm(tipo, l, draw, pre = {}) {
  const t = T[tipo], rec = tipo === 'receitas', novo = !l, orig = l;
  l = l ? structuredClone(l) : { vencimento: today(), pago: true, dataPago: today(), subtotal: 0, ...pre };
  const S = db.settings;
  const corpo = `<form class="form">
    <div class="grid2">${input({ name: 'subtotal', label: rec ? 'Subtotal' : 'Valor', value: num(rec ? l.subtotal ?? l.valor : l.valor), icon: 'receitas', cls: 'filled num', attrs: 'data-calc inputmode="decimal"' })}
      ${input({ name: 'vencimento', label: 'Vencimento', type: 'date', value: l.vencimento, icon: 'calendar', cls: 'filled' })}</div>
    <div class="grupo">${toggle({ name: 'pago', label: t.pago, checked: l.pago, icon: 'check' })}
      <div class="sub-pago" ${l.pago ? '' : 'hidden'}>${input({ name: 'dataPago', label: t.dataPago, type: 'date', value: l.dataPago || today(), icon: 'calendar', cls: 'filled' })}</div></div>
    ${novo ? `<div class="grupo">${toggle({ name: 'repetir', label: 'Repetir ou parcelar', icon: 'refresh' })}
      <div class="sub-rep" hidden><div class="grid2">${select({ name: 'repModo', label: 'Modo', options: [{ v: 'repetir', l: 'Repetir o valor' }, { v: 'parcelar', l: 'Dividir em prestações' }] })}
      ${input({ name: 'repVezes', label: 'Nº de vezes', value: '2', type: 'number', attrs: 'min="2" max="120"' })}</div>
      ${select({ name: 'repIntervalo', label: 'Intervalo', value: 'mensal', options: [{ v: 'semanal', l: 'Semanal' }, { v: 'quinzenal', l: 'Quinzenal' }, { v: 'mensal', l: 'Mensal' }, { v: 'anual', l: 'Anual' }] })}</div></div>` : ''}
    ${input({ name: 'referencia', label: 'Referência', value: l.referencia || '', icon: 'search' })}
    ${!rec ? linhaMais({ key: 'categoria', ic: 'category', label: 'Selecionar categoria', aberto: !!l.categoria, conteudo: select({ name: 'categoria', label: 'Categoria', value: l.categoria, options: opcoesLista(S.categoriasDespesa, l.categoria) }) }) : ''}
    ${refCampo({ key: 'pedidoId', ic: 'pedidos', label: 'Pedido', valor: l.pedidoId, texto: l.pedidoId ? `Pedido nº ${db.get('pedidos', l.pedidoId)?.numero ?? ''}` : '' })}
    ${refCampo({ key: 'clienteId', ic: 'clientes', label: 'Cliente', valor: l.clienteId, texto: nomeCliente(l.clienteId) })}
    ${refCampo({ key: 'fornecedorId', ic: 'fornecedores', label: 'Fornecedor', valor: l.fornecedorId, texto: nomeFornecedor(l.fornecedorId) })}
    ${rec ? `${secao('info', 'Informações básicas')}${itensBloco('servicos', l.servicos)}${itensBloco('produtos', l.produtos)}${blocosExtra(l)}` : ''}
    ${linhaMais({ key: 'conta', ic: 'building', label: t.conta, aberto: !!l.conta, conteudo: select({ name: 'conta', label: 'Conta, cartão ou carteira', value: l.conta, options: [{ v: '', l: '—' }, ...S.contas.map((c) => ({ v: c.id, l: `${c.nome} (${c.tipo})` }))] }) })}
    ${linhaMais({ key: 'formaPagamento', ic: 'card', label: 'Forma de pagamento', aberto: !!l.formaPagamento, conteudo: select({ name: 'formaPagamento', label: 'Forma de pagamento', value: l.formaPagamento, options: opcoesLista(S.formasPagamento, l.formaPagamento) }) })}
    ${anexosBloco('anexos', 'Anexo', l.anexos)}
    ${textarea({ name: 'descricao', label: rec ? 'Informações adicionais' : 'Descrição', value: l.descricao || '' })}
  </form>`;

  const valorDe = (form) => {
    const f = lerForm(form);
    const base = parseNum(f.subtotal);
    if (!rec) return base;
    return totaisPedido({ subtotal: base, servicos: lerItens(form, 'servicos'), produtos: lerItens(form, 'produtos'), ...lerExtras(f) }).total;
  };
  const { el } = painel({
    titulo: novo ? t.Novo : `Editar ${t.um}`, corBotao: t.btn,
    topo: `<div class="valor-total ${t.cor}"><small>${t.valorLbl}</small><b id="vt">${money(l.valor ?? l.subtotal)}</b></div>`,
    corpo,
    onSave: (ov) => {
      const form = $('.form', ov), f = lerForm(form);
      const valor = valorDe(form);
      if (!valor) { toast('Indique o valor.', 'erro'); return false; }
      const item = {
        ...l, subtotal: parseNum(f.subtotal), valor, vencimento: f.vencimento || today(), pago: f.pago, dataPago: f.pago ? f.dataPago || today() : '',
        referencia: f.referencia, categoria: f.categoria || '', pedidoId: f.pedidoId || '', clienteId: f.clienteId || '', fornecedorId: f.fornecedorId || '',
        conta: f.conta || '', formaPagamento: f.formaPagamento || '', anexos: lerAnexos(form, 'anexos'), descricao: f.descricao,
        ...(rec ? { servicos: lerItens(form, 'servicos'), produtos: lerItens(form, 'produtos'), ...lerExtras(f) } : {}),
      };
      if (travado(novo ? null : orig, item)) return false;
      if (novo && f.repetir) {
        const n = Math.max(2, Math.min(120, +f.repVezes || 2)), grupo = uid();
        const parc = f.repModo === 'parcelar';
        const v = parc ? Math.round((valor / n) * 100) / 100 : valor;
        for (let i = 0; i < n; i++) {
          const d = new Date(item.vencimento + 'T00:00');
          if (f.repIntervalo === 'semanal') d.setDate(d.getDate() + 7 * i);
          else if (f.repIntervalo === 'quinzenal') d.setDate(d.getDate() + 15 * i);
          else if (f.repIntervalo === 'anual') d.setFullYear(d.getFullYear() + i);
          else d.setMonth(d.getMonth() + i);
          const venc = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          const ultimo = parc && i === n - 1 ? Math.round((valor - v * (n - 1)) * 100) / 100 : v;
          db.save(tipo, { ...item, valor: ultimo, subtotal: ultimo, vencimento: venc, pago: i === 0 && item.pago, dataPago: i === 0 ? item.dataPago : '', grupo, parcela: `${i + 1}/${n}` });
        }
        toast(`${n} lançamentos criados`);
      } else {
        db.save(tipo, item); toast(novo ? `${t.um[0].toUpperCase() + t.um.slice(1)} criada` : 'Guardado');
      }
      draw?.();
    },
  });
  const form = $('.form', el);
  ligarLinhas(form); ligarRefs(form); ligarAnexos(form);
  const upd = () => ($('#vt', el).textContent = money(valorDe(form)));
  ligarItens(form, upd);
  form.addEventListener('input', upd);
  form.addEventListener('focusout', (e) => { if (e.target.name === 'subtotal') e.target.value = num(parseNum(e.target.value)); });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'pago') $('.sub-pago', form).hidden = !e.target.checked;
    if (e.target.name === 'repetir') $('.sub-rep', form).hidden = !e.target.checked;
  });
  form.addEventListener('ref', (e) => {
    if (e.detail.key === 'pedidoId' && !parseNum($('[name=subtotal]', form).value)) {
      $('[name=subtotal]', form).value = num(totaisPedido(e.detail.item).total); upd();
    }
  });
}
