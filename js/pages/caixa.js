// Caixa: abertura com fundo de troco, movimentos do dia, sangrias/reforços e fecho com contagem
import { db, uid } from '../db.js';
import { icon } from '../icons.js';
import { $, $$, painel, confirmar, toast, menu, tabela, lerForm, input, textarea, secao } from '../ui.js';
import { esc, money, num, date, dateLong, today, parseNum } from '../fmt.js';
import { NOTAS, MOEDAS, cent, contaCaixa, caixaDoDia, caixaAberto, ultimoFechado, calcular, movimentos } from '../caixa.js';
import { abrirForm, contaNome } from './lancamentos.js';

const agoraHora = () => new Date().toTimeString().slice(0, 5);
const operador = () => db.sessao?.nome || '';
const den = (v) => (v >= 1 ? `${v} €` : `${Math.round(v * 100)} cênt.`);
const TIPO = {
  abertura: ['Abertura', '#6b7f99', 'wallet'], receita: ['Recebimento', '#0e9f6e', 'downLeft'], despesa: ['Pagamento', '#e5574f', 'upRight'],
  reforco: ['Reforço', '#5577d7', 'plus'], sangria: ['Sangria', '#e5a75c', 'minus'],
};

export function render(el) {
  const draw = () => {
    const hoje = today(), aberto = caixaAberto(), doDia = caixaDoDia(hoje);
    const atual = aberto || doDia;
    const contaId = aberto?.conta || contaCaixa();
    el.innerHTML = `
      <div class="dash-acts">
        <button class="chip" id="conta" title="Conta, cartão ou carteira usada como caixa" ${aberto ? 'disabled' : ''}>${icon('wallet', 15)} Conta do caixa: <b>${esc(contaNome(contaId) || '—')}</b> ${aberto ? '' : icon('down', 14)}</button>
        <span class="grow"></span>
        ${atual?.estado === 'aberto' ? `<button class="btn outline" data-mov="reforco">${icon('plus', 16)} Reforço</button><button class="btn outline" data-mov="sangria">${icon('minus', 16)} Sangria</button>
          <button class="btn primary" id="fechar">${icon('lock', 16)} Fechar caixa</button>` : ''}
      </div>
      ${aberto && aberto.data < hoje ? `<div class="aviso">${icon('info', 18)}<span>O caixa de <b>${dateLong(aberto.data)}</b> ainda está aberto. Feche-o antes de abrir o caixa de hoje.</span></div>` : ''}
      ${atual ? vistaCaixa(calcular(atual)) : semCaixa(hoje, contaId)}
      <section class="panel cx-hist">
        <div class="panel-h"><div><div class="panel-t">Histórico de caixas</div><div class="panel-s">Toque num dia para ver o relatório, reabrir ou eliminar</div></div></div>
        <div id="hist"></div>
      </section>`;

    $('#conta', el)?.addEventListener('click', (e) => menu(e.currentTarget, db.settings.contas.map((c) => ({
      label: (c.id === contaId ? '✓ ' : '') + `${c.nome} (${c.tipo})`, acao: () => { db.setSettings({ caixa: { conta: c.id } }); draw(); },
    }))));
    $('#abrir', el)?.addEventListener('click', () => abrir(draw));
    $('#fechar', el)?.addEventListener('click', () => fechar(atual, draw));
    $$('[data-mov]', el).forEach((b) => (b.onclick = () => movimento(atual, b.dataset.mov, draw)));
    $$('[data-novo]', el).forEach((b) => (b.onclick = () => {
      const d = atual.data;
      abrirForm(b.dataset.novo, null, draw, { conta: atual.conta, pago: true, dataPago: d, vencimento: d, formaPagamento: 'Numerário' });
    }));
    $$('[data-delmov]', el).forEach((b) => (b.onclick = async () => {
      if (!(await confirmar('Remover este movimento do caixa?', { ok: 'Remover', perigo: true }))) return;
      db.save('caixas', { ...atual, movimentos: atual.movimentos.filter((m) => m.id !== b.dataset.delmov) }); draw();
    }));
    $('#pdf', el)?.addEventListener('click', () => import('../docs.js').then((m) => m.relatorioCaixa({ ...calcular(atual), linhas: movimentos(atual) })));
    $('#reabrir', el)?.addEventListener('click', () => reabrir(atual, draw));

    const lista = [...db.list('caixas')].sort((a, b) => b.data.localeCompare(a.data)).map(calcular);
    tabela({
      el: $('#hist', el), linhas: lista, vazioTxt: 'Ainda não há caixas registados',
      colunas: [
        { t: 'Dia', v: (c) => `<b>${date(c.data)}</b>` },
        { t: 'Fundo', cls: 'r', v: (c) => money(c.fundo) },
        { t: 'Entradas', cls: 'r', v: (c) => `<span class="green-t">${money(c.entradas + c.reforcos)}</span>` },
        { t: 'Saídas', cls: 'r', v: (c) => `<span class="red-t">${money(c.saidas + c.sangrias)}</span>` },
        { t: 'Esperado', cls: 'r', v: (c) => money(c.esperado) },
        { t: 'Contado', cls: 'r', v: (c) => (c.estado === 'fechado' ? money(c.contado) : '—') },
        { t: 'Diferença', cls: 'r', v: (c) => (c.estado === 'fechado' ? pillDif(c.diferenca) : '—') },
        { t: 'Estado', v: (c) => `<span class="pill" style="--c:${c.estado === 'fechado' ? '#6b7f99' : '#11ae9d'}">${c.estado === 'fechado' ? 'Fechado' : 'Aberto'}</span>` },
      ],
      onClick: (c, e) => menu(e.target.closest('tr'), [
        { label: 'Ver relatório (PDF)', icon: 'print', acao: () => import('../docs.js').then((m) => m.relatorioCaixa({ ...c, linhas: movimentos(c) })) },
        ...(c.estado === 'fechado' ? [{ label: 'Reabrir caixa', icon: 'refresh', acao: () => reabrir(c, draw) }] : []),
        { label: 'Eliminar registo', icon: 'trash', perigo: true, acao: async () => {
          if (await confirmar(`Eliminar o registo do caixa de ${date(c.data)}? As receitas e despesas desse dia não são apagadas.`, { ok: 'Eliminar', perigo: true })) { db.remove('caixas', c.id); draw(); toast('Registo eliminado'); }
        } },
      ]),
    });
  };
  draw();
}

const pillDif = (d) => (Math.abs(d) < 0.005 ? '<span class="pill" style="--c:#0e9f6e">Certo</span>'
  : `<span class="pill" style="--c:${d > 0 ? '#5577d7' : '#e5574f'}">${d > 0 ? 'Sobra' : 'Falta'} ${money(Math.abs(d))}</span>`);

function semCaixa(hoje, conta) {
  const ult = ultimoFechado();
  return `<section class="panel cx-vazio">
    <span class="cx-ic">${icon('wallet', 30)}</span>
    <div class="panel-t">O caixa de hoje ainda não foi aberto</div>
    <p class="muted">Abra o caixa com o fundo de troco. Daí em diante, as receitas e despesas pagas na conta <b>${esc(contaNome(conta) || '—')}</b> entram sozinhas no caixa do dia.</p>
    ${ult ? `<p class="muted small">Último fecho: ${date(ult.data)} · ficou em caixa ${money(ult.fundoSeguinte ?? 0)}</p>` : ''}
    <button class="btn primary" id="abrir">${icon('wallet', 16)} Abrir caixa</button>
  </section>`;
}

function vistaCaixa(c) {
  const fechado = c.estado === 'fechado', mov = movimentos(c);
  const kpi = (t, v, cor, ic, sub) => `<div class="kpi" style="--c:${cor}"><div class="kpi-top"><span>${t}</span><i class="kpi-ic">${icon(ic, 17)}</i></div><div class="kpi-v">${v}</div><div class="kpi-b"><span class="kpi-hint">${sub}</span></div></div>`;
  return `
    <div class="kpis">
      ${kpi('Fundo de troco', money(c.fundo), '#6b7f99', 'wallet', `Aberto às ${esc(new Date(c.abertoEm).toTimeString().slice(0, 5))}${c.abertoPor ? ' por ' + esc(c.abertoPor.split(' ')[0]) : ''}`)}
      ${kpi('Entradas', money(c.entradas + c.reforcos), '#0e9f6e', 'downLeft', `${money(c.entradas)} recebido · ${money(c.reforcos)} reforço`)}
      ${kpi('Saídas', money(c.saidas + c.sangrias), '#e5574f', 'upRight', `${money(c.saidas)} pago · ${money(c.sangrias)} sangria`)}
      ${fechado ? kpi('Contado no fecho', money(c.contado), '#8372cf', 'lock', `Esperado ${money(c.esperado)}`) : kpi('Saldo esperado em caixa', money(c.esperado), '#11ae9d', 'financas', 'Fundo + entradas − saídas')}
    </div>
    ${fechado ? `<section class="panel cx-fechado">
      <div class="panel-h"><div><div class="panel-t">Caixa de ${dateLong(c.data)} fechado</div><div class="panel-s">Fechado às ${esc(new Date(c.fechadoEm).toTimeString().slice(0, 5))}${c.fechadoPor ? ' por ' + esc(c.fechadoPor) : ''}</div></div>${pillDif(c.diferenca)}</div>
      <div class="cx-res">
        <div><small>Esperado</small><b>${money(c.esperado)}</b></div><div><small>Contado</small><b>${money(c.contado)}</b></div>
        <div><small>Diferença</small><b class="${c.diferenca < -0.004 ? 'red-t' : c.diferenca > 0.004 ? 'sobra-t' : 'green-t'}">${money(c.diferenca)}</b></div>
        <div><small>Fica em caixa</small><b>${money(c.fundoSeguinte)}</b></div><div><small>A depositar / retirar</small><b>${money(cent(c.contado - c.fundoSeguinte))}</b></div>
      </div>
      ${c.obs ? `<p class="cx-obs">${esc(c.obs)}</p>` : ''}
      <div class="cx-acts"><button class="btn outline" id="reabrir">${icon('refresh', 16)} Reabrir caixa</button><button class="btn primary" id="pdf">${icon('print', 16)} Relatório (PDF)</button></div>
    </section>` : ''}
    <section class="panel">
      <div class="panel-h"><div><div class="panel-t">Movimentos de ${dateLong(c.data)}</div><div class="panel-s">Conta ${esc(contaNome(c.conta))} · ${mov.length} ${mov.length === 1 ? 'movimento' : 'movimentos'}</div></div>
        ${fechado ? '' : `<div class="cx-novos"><button class="btn outline small" data-novo="receitas">${icon('plus', 15)} Recebimento</button><button class="btn outline small" data-novo="despesas">${icon('plus', 15)} Pagamento</button></div>`}</div>
      <div class="rows">${mov.map((m) => { const [nome, cor, ic] = TIPO[m.tipo];
        return `<div class="row"><span class="ini" style="--c:${cor}">${icon(ic, 16)}</span><span class="row-m"><b>${esc(m.desc)}</b><small>${esc(nome)}${m.hora ? ' · ' + esc(m.hora) : ''}</small></span>
          <span class="row-v"><b class="${m.valor < 0 ? 'red-t' : m.tipo === 'abertura' ? '' : 'green-t'}">${m.valor < 0 ? '−' : '+'} ${money(Math.abs(m.valor))}</b></span>
          ${!fechado && (m.tipo === 'reforco' || m.tipo === 'sangria') ? `<button class="icon-btn danger" data-delmov="${m.id}" aria-label="Remover">${icon('trash', 16)}</button>` : ''}</div>`; }).join('')}</div>
      ${fechado ? '' : `<p class="cx-dica">${icon('info', 14)} Recebimentos e pagamentos em numerário: registe-os em Receitas/Despesas com a conta <b>${esc(contaNome(c.conta))}</b> e marcados como pagos, ou use os botões acima.</p>`}
    </section>`;
}

function abrir(draw) {
  const aberto = caixaAberto();
  if (aberto) return toast(`Feche primeiro o caixa de ${date(aberto.data)}.`, 'erro');
  const ult = ultimoFechado(), conta = contaCaixa();
  if (!conta) return toast('Crie primeiro uma conta em Definições › Contas, cartões e carteiras.', 'erro');
  const { el } = painel({
    titulo: 'Abrir caixa', guardarTexto: 'Abrir caixa', largura: 480,
    corpo: `<div class="form">
      ${input({ name: 'data', label: 'Dia', type: 'date', value: today(), icon: 'calendar', cls: 'filled', attrs: `max="${today()}"` })}
      ${input({ name: 'fundo', label: 'Fundo de troco (dinheiro na gaveta)', value: num(ult?.fundoSeguinte ?? 0), icon: 'wallet', cls: 'filled num', attrs: 'inputmode="decimal"' })}
      <p class="muted small">${ult ? `No último fecho (${date(ult.data)}) ficaram ${money(ult.fundoSeguinte ?? 0)} em caixa.` : 'Conte o dinheiro que está na gaveta antes de começar.'} Conta do caixa: <b>${esc(contaNome(conta))}</b>.</p>
      ${textarea({ name: 'obs', label: 'Observações (opcional)', rows: 2 })}</div>`,
    onSave: (ov) => {
      const f = lerForm(ov);
      if (!f.data || f.data > today()) { toast('Escolha um dia até hoje.', 'erro'); return false; }
      if (caixaDoDia(f.data)) { toast(`Já existe um caixa para ${date(f.data)}.`, 'erro'); return false; }
      db.save('caixas', { data: f.data, conta, fundo: cent(parseNum(f.fundo)), movimentos: [], estado: 'aberto', abertoEm: new Date().toISOString(), abertoPor: operador(), obsAbertura: f.obs || '' });
      toast('Caixa aberto'); draw();
    },
  });
  formatarNum(el);
}

function movimento(cx, tipo, draw) {
  const r = tipo === 'reforco';
  const { el } = painel({
    titulo: r ? 'Reforço de caixa' : 'Sangria (retirada de dinheiro)', guardarTexto: 'Registar', largura: 460, corBotao: r ? 'primary' : 'danger',
    corpo: `<div class="form"><p class="muted small">${r ? 'Dinheiro que entra na gaveta sem ser uma venda (ex.: mais trocos).' : 'Dinheiro retirado da gaveta sem ser um pagamento (ex.: depósito no banco, levar para o cofre).'}</p>
      ${input({ name: 'valor', label: 'Valor', icon: 'receitas', cls: 'num', attrs: 'inputmode="decimal" autofocus' })}
      ${input({ name: 'motivo', label: 'Motivo', icon: 'text', placeholder: r ? 'Ex.: troco extra' : 'Ex.: depósito no banco' })}</div>`,
    onSave: async (ov) => {
      const f = lerForm(ov), v = cent(parseNum(f.valor));
      if (!v || v < 0) { toast('Indique o valor.', 'erro'); return false; }
      const atual = db.get('caixas', cx.id);
      if (!r && v > calcular(atual).esperado + 0.001 && !(await confirmar(`A sangria (${money(v)}) é maior do que o saldo esperado em caixa (${money(calcular(atual).esperado)}). Registar mesmo assim?`, { ok: 'Registar' }))) return false;
      db.save('caixas', { ...atual, movimentos: [...(atual.movimentos || []), { id: uid(), tipo, valor: v, motivo: f.motivo.trim(), hora: agoraHora(), por: operador() }] });
      toast(r ? 'Reforço registado' : 'Sangria registada'); draw();
    },
  });
  formatarNum(el);
}

function fechar(cx, draw) {
  const c = calcular(db.get('caixas', cx.id));
  const linhaDen = (v) => `<div class="cx-den"><span>${den(v)}</span><input data-den="${v}" inputmode="numeric" placeholder="0" aria-label="Quantidade de ${den(v)}"><b data-sub="${v}">0,00 €</b></div>`;
  const { el } = painel({
    titulo: `Fechar caixa · ${date(c.data)}`, guardarTexto: 'Fechar caixa', largura: 640,
    topo: `<div class="cx-topo"><div><small>Esperado</small><b>${money(c.esperado)}</b></div><div><small>Contado</small><b id="tc">0,00 €</b></div><div><small>Diferença</small><b id="td">—</b></div></div>`,
    corpo: `<div class="form">
      ${secao('financas', 'Resumo do dia', `Conta ${contaNome(c.conta)}`)}
      <div class="cx-resumo">
        <span>Fundo de troco</span><b>${money(c.fundo)}</b>
        <span>Recebimentos (${c.nRec})</span><b class="green-t">+ ${money(c.entradas)}</b>
        <span>Pagamentos (${c.nDesp})</span><b class="red-t">− ${money(c.saidas)}</b>
        <span>Reforços</span><b class="green-t">+ ${money(c.reforcos)}</b>
        <span>Sangrias</span><b class="red-t">− ${money(c.sangrias)}</b>
        <span class="tot">Saldo esperado</span><b class="tot">${money(c.esperado)}</b>
      </div>
      <div class="secao-row">${secao('receitas', 'Contagem do dinheiro', 'Quantas notas e moedas há na gaveta')}
        <div class="seg-mini cx-modo"><button type="button" class="on" data-modo="den">Notas e moedas</button><button type="button" data-modo="tot">Só o total</button></div></div>
      <div id="m-den"><div class="cx-dens"><div><small class="muted">Notas</small>${NOTAS.map(linhaDen).join('')}</div><div><small class="muted">Moedas</small>${MOEDAS.map(linhaDen).join('')}</div></div></div>
      <div id="m-tot" hidden>${input({ name: 'total', label: 'Total contado', icon: 'receitas', cls: 'num', attrs: 'inputmode="decimal"' })}</div>
      ${secao('wallet', 'Depois do fecho')}
      ${input({ name: 'fundoSeguinte', label: 'Fica em caixa para o próximo dia (fundo de troco)', value: num(Math.min(c.fundo, c.esperado)), icon: 'wallet', cls: 'filled num', attrs: 'inputmode="decimal"' })}
      <p class="muted small" id="dep"></p>
      ${textarea({ name: 'obs', label: 'Observações (ex.: motivo de uma falta)', rows: 2 })}
    </div>`,
    onSave: async (ov) => {
      const { contado, contagem } = ler(), dif = cent(contado - c.esperado), f = lerForm(ov);
      const fundoSeguinte = cent(parseNum(f.fundoSeguinte));
      if (!contado && !(await confirmar('O total contado é 0,00 €. Fechar o caixa assim?', { ok: 'Fechar' }))) return false;
      if (fundoSeguinte > contado + 0.001) { toast('O valor que fica em caixa não pode ser maior do que o contado.', 'erro'); return false; }
      if (Math.abs(dif) >= 0.005 && !(await confirmar(`Há uma ${dif < 0 ? 'falta' : 'sobra'} de ${money(Math.abs(dif))}. Fechar o caixa mesmo assim?`, { titulo: 'O caixa não bate certo', ok: 'Fechar caixa' }))) return false;
      const atual = db.get('caixas', cx.id);
      const fechado = { ...atual, ...calcular(atual), estado: 'fechado', fechadoEm: new Date().toISOString(), fechadoPor: operador(), contado, contagem, diferenca: dif, fundoSeguinte, obs: f.obs || '' };
      fechado.linhas = movimentos(atual);
      delete fechado.nRec; delete fechado.nDesp;
      db.save('caixas', fechado);
      toast('Caixa fechado'); draw();
      import('../docs.js').then((m) => m.relatorioCaixa(calcular(db.get('caixas', cx.id))));
    },
  });
  let modo = 'den';
  const ler = () => {
    if (modo === 'tot') return { contado: cent(parseNum($('[name=total]', el).value)), contagem: null };
    const contagem = {};
    let t = 0;
    $$('[data-den]', el).forEach((i) => { const q = Math.max(0, Math.floor(+i.value || 0)); if (q) contagem[i.dataset.den] = q; t += q * +i.dataset.den; });
    return { contado: cent(t), contagem };
  };
  const upd = () => {
    $$('[data-den]', el).forEach((i) => ($(`[data-sub="${i.dataset.den}"]`, el).textContent = money(Math.max(0, Math.floor(+i.value || 0)) * +i.dataset.den)));
    const { contado } = ler(), dif = cent(contado - c.esperado), td = $('#td', el);
    $('#tc', el).textContent = money(contado);
    td.textContent = Math.abs(dif) < 0.005 ? 'Certo ✓' : `${dif < 0 ? 'Falta' : 'Sobra'} ${money(Math.abs(dif))}`;
    td.className = Math.abs(dif) < 0.005 ? 'green-t' : dif < 0 ? 'red-t' : 'sobra-t';
    const fs = cent(parseNum($('[name=fundoSeguinte]', el).value));
    $('#dep', el).textContent = `A depositar no banco ou guardar no cofre: ${money(Math.max(0, contado - fs))}`;
  };
  $$('[data-modo]', el).forEach((b) => (b.onclick = () => {
    modo = b.dataset.modo; $$('[data-modo]', el).forEach((x) => x.classList.toggle('on', x === b));
    $('#m-den', el).hidden = modo !== 'den'; $('#m-tot', el).hidden = modo !== 'tot'; upd();
  }));
  el.addEventListener('input', upd);
  formatarNum(el);
  upd();
}

async function reabrir(cx, draw) {
  const aberto = caixaAberto();
  if (aberto && aberto.id !== cx.id) return toast(`Feche primeiro o caixa de ${date(aberto.data)}.`, 'erro');
  if (!(await confirmar(`O caixa de ${date(cx.data)} volta a ficar aberto e os movimentos desse dia podem ser alterados. Terá de o fechar de novo.`, { titulo: 'Reabrir caixa?', ok: 'Reabrir' }))) return;
  const { linhas, esperado, entradas, saidas, reforcos, sangrias, contado, contagem, diferenca, fechadoEm, fechadoPor, ...resto } = db.get('caixas', cx.id);
  db.save('caixas', { ...resto, estado: 'aberto', historico: [...(resto.historico || []), { fechadoEm, fechadoPor, contado, diferenca, reabertoEm: new Date().toISOString(), reabertoPor: operador() }] });
  toast('Caixa reaberto'); draw();
}

function formatarNum(el) {
  el.addEventListener('focusout', (e) => { if (e.target.closest('.field.num') && e.target.value.trim()) e.target.value = num(parseNum(e.target.value)); });
}
