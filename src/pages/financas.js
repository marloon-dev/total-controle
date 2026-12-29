import { db } from '../db.js';
import { icon } from '../icons.js';
import { $, $$, gaveta, select, lerForm, toast } from '../ui.js';
import { esc, money, date, today, addDays, periodoRange, inRange, PERIODOS, dateLong, isoDate } from '../fmt.js';
import { topo, ligarTopo, escolherPeriodo, nomeCliente } from '../comum.js';
import { barras, pizza, hbarras } from '../charts.js';
import { contaNome } from './lancamentos.js';
import { totaisPedido } from '../comum.js';

let st = { periodo: '30d', conta: '', top: 'pedidos', medios: 'todos' };

export function render(el) {
  const draw = () => {
    const range = periodoRange(st.periodo);
    const dias = Math.round((new Date(range[1]) - new Date(range[0])) / 864e5) + 1;
    const ant = st.periodo === 'tudo' ? ['0000-01-01', '0000-01-01'] : [addDays(range[0], -dias), addDays(range[0], -1)];
    const R = db.list('receitas').filter((l) => !st.conta || l.conta === st.conta), D = db.list('despesas').filter((l) => !st.conta || l.conta === st.conta);
    const soma = (arr) => arr.reduce((s, l) => s + l.valor, 0);
    const pagosEm = (arr, r) => arr.filter((l) => l.pago && inRange(l.dataPago || l.vencimento, r));
    const pendEm = (arr, r) => arr.filter((l) => !l.pago && inRange(l.vencimento, r));
    const atras = (arr) => arr.filter((l) => !l.pago && l.vencimento < today());
    const rec = soma(pagosEm(R, range)), desp = soma(pagosEm(D, range)), recA = soma(pagosEm(R, ant)), despA = soma(pagosEm(D, ant));
    const rp = soma(pendEm(R, range)), dp = soma(pendEm(D, range)), rpA = soma(pendEm(R, ant)), dpA = soma(pendEm(D, ant));
    const ra = soma(atras(R)), da = soma(atras(D));
    const rT = soma(R.filter((l) => inRange(l.vencimento, range))), dT = soma(D.filter((l) => inRange(l.vencimento, range)));
    const rTA = soma(R.filter((l) => inRange(l.vencimento, ant))), dTA = soma(D.filter((l) => inRange(l.vencimento, ant)));
    const per = PERIODOS[st.periodo];

    const linha = (ic, cor, nome, v, va, link) => `<a class="fin-row" href="${link}"><span class="fin-ic" style="--c:${cor}">${icon(ic, 18)}</span><div class="grow"><small>${nome}</small><b style="color:${cor}">${money(v)}</b>
      <span class="cmp" title="Período anterior">${v > va ? '▲' : v < va ? '▼' : '–'} ${money(va)}</span></div>${icon('arrow', 18, 'muted')}</a>`;
    const card = (titulo, corpo, extra = '', id = '') => `<section class="card fin-card" ${id ? `id="${id}"` : ''}><div class="fin-head"><div><b>${titulo}</b><small>${icon('calendar', 12)} ${esc(per)}</small>${extra}</div></div>${corpo}</section>`;

    // séries por dia (ou por mês se o período for longo)
    const porMes = dias > 62;
    const chaves = [], lbl = [];
    if (porMes) { const a = new Date(range[0] === '0000-01-01' ? (R.concat(D).map((l) => l.vencimento).sort()[0] || today()) : range[0]); const b = new Date(range[1] > '9000' ? today() : range[1]);
      for (let d = new Date(a.getFullYear(), a.getMonth(), 1); d <= b; d.setMonth(d.getMonth() + 1)) { chaves.push(isoDate(d).slice(0, 7)); lbl.push(`${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`); } }
    else for (let i = 0; i < dias; i++) { const d = addDays(range[0], i); chaves.push(d); lbl.push(date(d).slice(0, 5)); }
    const serie = (arr, campo) => chaves.map((k) => soma(arr.filter((l) => (l[campo] || l.vencimento).startsWith(k))));

    const rPag = pagosEm(R, range), dPag = pagosEm(D, range);
    const agrupa = (arr, fn) => { const m = {}; for (const l of arr) { const k = fn(l) || 'Não definido'; m[k] = (m[k] || 0) + l.valor; } return Object.entries(m).map(([nome, valor]) => ({ nome, valor })); };
    const hoje = today(), rH = soma(R.filter((l) => l.pago && (l.dataPago || l.vencimento) === hoje)), dH = soma(D.filter((l) => l.pago && (l.dataPago || l.vencimento) === hoje));

    // top 5 clientes
    const top = {};
    if (st.top === 'pedidos') db.list('pedidos').filter((p) => p.clienteId && p.status !== 'cancelado' && inRange(p.data, range)).forEach((p) => (top[p.clienteId] = (top[p.clienteId] || 0) + totaisPedido(p).total));
    else rPag.filter((l) => l.clienteId).forEach((l) => (top[l.clienteId] = (top[l.clienteId] || 0) + l.valor));
    const topL = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, v]) => ({ nome: nomeCliente(id) || '—', valor: v }));

    const med = (arr) => (arr.length ? soma(arr) / arr.length : 0);
    const RM = R.filter((l) => inRange(l.vencimento, range)), DM = D.filter((l) => inRange(l.vencimento, range));
    const medios = st.medios === 'todos' ? [[RM, DM]] : st.medios === 'pagos' ? [[RM.filter((l) => l.pago), DM.filter((l) => l.pago)]] : [[RM.filter((l) => !l.pago), DM.filter((l) => !l.pago)]];
    const pedidosP = db.list('pedidos').filter((p) => p.status !== 'cancelado' && inRange(p.data, range));

    el.innerHTML = `${topo({ onFiltro: 1, opcoes: 1, extra: `<button class="chip" id="per">${icon('calendar', 15)} ${esc(per)} ${icon('down', 14)}</button>` })}
      <div class="fin-grid">
      ${card('Resumo financeiro', `<div class="saldo"><small>Saldo do período</small><b class="${rec - desp < 0 ? 'red-t' : 'blue-t'}">${money(rec - desp)}</b><span class="cmp">${money(recA - despA)}</span></div>
        ${linha('download', '#0e9f6e', 'Receitas recebidas', rec, recA, '#/receitas')}${linha('upload', '#e5574f', 'Despesas pagas', desp, despA, '#/despesas')}`)}
      ${card('Receitas pendentes', `${linha('clock', '#e5574f', 'A receber', rp, rpA, '#/receitas')}${linha('shield', '#f59e0b', 'Atrasadas', ra, ra, '#/receitas')}${linha('wallet', '#d4a017', 'Total pendente', rp + ra, rpA, '#/receitas')}`)}
      ${card('Despesas pendentes', `${linha('clock', '#e5574f', 'A pagar', dp, dpA, '#/despesas')}${linha('shield', '#f59e0b', 'Atrasadas', da, da, '#/despesas')}${linha('wallet', '#d4a017', 'Total pendente', dp + da, dpA, '#/despesas')}`)}
      ${card('Comparação com o período anterior', `${linha('receitas', '#0e9f6e', 'Receitas', rT, rTA, '#/receitas')}${linha('despesas', '#e5574f', 'Despesas', dT, dTA, '#/despesas')}`, `<small class="muted"> · O valor mais pequeno corresponde ao período anterior com a mesma duração.</small>`)}
      </div>
      ${card('Receitas e despesas', barras(lbl, [{ nome: 'Receitas recebidas', cor: '#0e9f6e', valores: serie(rPag, 'dataPago') }, { nome: 'Despesas pagas', cor: '#e5574f', valores: serie(dPag, 'dataPago') }]))}
      ${card('Receitas e despesas pendentes', barras(lbl, [{ nome: 'Receitas pendentes', cor: '#f59e0b', valores: serie(pendEm(R, range), 'vencimento') }, { nome: 'Despesas pendentes', cor: '#8e24aa', valores: serie(pendEm(D, range), 'vencimento') }]))}
      <div class="fin-grid">
      ${card('Visão geral financeira', pizza([{ nome: 'Receitas recebidas', valor: rec, cor: '#0e9f6e' }, { nome: 'Despesas pagas', valor: desp, cor: '#e5574f' }, { nome: 'Receitas pendentes', valor: rp, cor: '#f59e0b' }, { nome: 'Despesas pendentes', valor: dp, cor: '#8e24aa' }]))}
      ${card('Movimentação de hoje', hbarras([{ nome: 'Receitas', valor: rH, cor: '#0e9f6e' }, { nome: 'Despesas', valor: dH, cor: '#e5574f' }]), '').replace(esc(per), dateLong(hoje))}
      ${card('Top 5 melhores clientes', `<div class="seg-mini"><button data-top="pedidos" class="${st.top === 'pedidos' ? 'on' : ''}">Por pedidos</button><button data-top="receitas" class="${st.top === 'receitas' ? 'on' : ''}">Por receitas</button></div>${hbarras(topL)}`)}
      ${card('Valores médios', `<div class="seg-mini">${[['todos', 'Todos'], ['pagos', 'Recebidos/pagos'], ['pend', 'Pendentes']].map(([k, l]) => `<button data-med="${k}" class="${st.medios === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${hbarras([{ nome: 'Receita média', valor: med(medios[0][0]), cor: '#0e9f6e' }, { nome: 'Despesa média', valor: med(medios[0][1]), cor: '#e5574f' }, { nome: 'Pedido médio', valor: pedidosP.length ? pedidosP.reduce((s, p) => s + totaisPedido(p).total, 0) / pedidosP.length : 0, cor: '#5577d7' }])}`)}
      ${card('Receitas por forma de pagamento', pizza(agrupa(rPag, (l) => l.formaPagamento), { vazio: 'Nenhuma receita recebida no período selecionado' }))}
      ${card('Despesas por forma de pagamento', pizza(agrupa(dPag, (l) => l.formaPagamento), { vazio: 'Nenhuma despesa paga no período selecionado' }))}
      ${card('Despesas por categoria', pizza(agrupa(dPag, (l) => l.categoria), { vazio: 'Nenhuma despesa paga no período selecionado' }))}
      ${card('Receitas por destino', pizza(agrupa(rPag, (l) => contaNome(l.conta)), { vazio: 'Nenhuma receita recebida no período selecionado' }))}
      ${card('Despesas por origem', pizza(agrupa(dPag, (l) => contaNome(l.conta)), { vazio: 'Nenhuma despesa paga no período selecionado' }))}
      </div>`;
    $('#per', el).onclick = (e) => escolherPeriodo(e.currentTarget, st.periodo, (k) => { st.periodo = k; draw(); });
    $$('[data-top]', el).forEach((b) => (b.onclick = () => { st.top = b.dataset.top; draw(); }));
    $$('[data-med]', el).forEach((b) => (b.onclick = () => { st.medios = b.dataset.med; draw(); }));
    ligarTopo(el, {
      onFiltro: () => gaveta({ titulo: 'Filtrar finanças', corpo: `${select({ name: 'periodo', label: 'Período', value: st.periodo, options: Object.entries(PERIODOS).map(([v, l]) => ({ v, l })) })}
        ${select({ name: 'conta', label: 'Conta, cartão ou carteira', value: st.conta, options: [{ v: '', l: 'Todas' }, ...db.settings.contas.map((c) => ({ v: c.id, l: c.nome }))] })}`,
        onAplicar: (ov) => { Object.assign(st, lerForm(ov)); draw(); }, onLimpar: () => { st.periodo = '30d'; st.conta = ''; draw(); } }),
      opcoes: [
        { label: 'Relatório de receitas', icon: 'print', acao: () => import('../docs.js').then((m) => m.relatorioLancamentos('receitas', R.filter((l) => inRange(l.vencimento, range)), ...range)) },
        { label: 'Relatório de despesas', icon: 'print', acao: () => import('../docs.js').then((m) => m.relatorioLancamentos('despesas', D.filter((l) => inRange(l.vencimento, range)), ...range)) },
      ],
    });
  };
  draw();
}
