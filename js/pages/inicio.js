import { db } from '../db.js';
import { icon } from '../icons.js';
import { $, $$ } from '../ui.js';
import { esc, money, date, today, addDays, isoDate, periodoRange, inRange, PERIODOS } from '../fmt.js';
import { escolherPeriodo, nomeCliente, totaisPedido } from '../comum.js';
import { area, spark, COR } from '../charts.js';
import { pillEstado } from './lancamentos.js';

const ATALHOS = [
  ['Novo pedido', 'pedidos', 'plus', '#11ae9d'], ['Nova receita', 'receitas', 'receitas', '#0e9f6e'],
  ['Nova despesa', 'despesas', 'despesas', '#e4876a'], ['Novo compromisso', 'agenda', 'agenda', '#8372cf'],
  ['Novo cliente', 'clientes', 'clientes', '#5577d7'], ['Novo fornecedor', 'fornecedores', 'fornecedores', '#e5a75c'],
  ['Novo produto', 'stock', 'stock', '#3fa9d6'], ['Novo serviço', 'servicos', 'servicos', '#d9668f'],
  ['Caixa do dia', 'caixa', 'caixa', '#6b7f99'],
];
const TINTAS = ['#11ae9d', '#5577d7', '#8372cf', '#e4876a', '#e5a75c', '#3fa9d6'];
const iniciais = (n) => String(n || '?').trim().split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '#';
const tinta = (s) => TINTAS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTAS.length];
const soma = (arr) => arr.reduce((s, l) => s + (+l.valor || 0), 0);

export function render(el) {
  let ro;
  const draw = () => {
    const S = db.settings, per = S.periodoInicio || '30d', range = periodoRange(per), oculto = S.ocultarValores;
    const m = (v) => (oculto ? '•••••' : money(v));
    const hoje = today();

    // período anterior com a mesma duração (para as tendências)
    const fim = range[1] > '9000' ? hoje : range[1];
    const ini = range[0] < '1000' ? ([...db.list('receitas'), ...db.list('despesas')].map((l) => l.dataPago || l.vencimento).filter(Boolean).sort()[0] || addDays(hoje, -29)) : range[0];
    const dias = Math.max(1, Math.round((new Date(fim) - new Date(ini)) / 864e5) + 1);
    const ant = per === 'tudo' ? null : [addDays(ini, -dias), addDays(ini, -1)];

    const pagos = (col, r) => db.list(col).filter((l) => l.pago && inRange(l.dataPago || l.vencimento, r));
    const rec = soma(pagos('receitas', range)), desp = soma(pagos('despesas', range));
    const recA = ant ? soma(pagos('receitas', ant)) : 0, despA = ant ? soma(pagos('despesas', ant)) : 0;
    const pedidos = db.list('pedidos');
    const abertos = pedidos.filter((p) => !['concluido', 'cancelado'].includes(p.status));
    const novos = pedidos.filter((p) => inRange(p.data, range)).length;

    // séries para o gráfico e as mini linhas
    const porMes = dias > 62;
    const chaves = [], lbl = [];
    if (porMes) {
      const a = new Date(ini + 'T00:00'), b = new Date(fim + 'T00:00');
      for (let d = new Date(a.getFullYear(), a.getMonth(), 1); d <= b; d.setMonth(d.getMonth() + 1)) { chaves.push(isoDate(d).slice(0, 7)); lbl.push(`${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`); }
    } else for (let i = 0; i < dias; i++) { const d = addDays(ini, i); chaves.push(d); lbl.push(d.slice(8, 10)); }
    const serie = (col) => { const L = pagos(col, [ini, fim]); return chaves.map((k) => soma(L.filter((l) => (l.dataPago || l.vencimento).startsWith(k)))); };
    const sR = serie('receitas'), sD = serie('despesas');
    const acum = (arr) => { let t = 0; return arr.map((v) => (t += v)); };
    const sSaldo = acum(sR.map((v, i) => v - sD[i]));
    const sPed = chaves.map((k) => pedidos.filter((p) => (p.data || '').startsWith(k)).length);

    const tendencia = (v, va, menosEBom = false) => {
      if (!ant) return '<span class="trend neutro">—</span>';
      if (!va) return v ? `<span class="trend ${menosEBom ? 'mau' : 'bom'}">${icon('upRight', 12)} novo</span>` : '<span class="trend neutro">0 %</span>';
      const p = ((v - va) / Math.abs(va)) * 100, sobe = p >= 0, bom = menosEBom ? !sobe : sobe;
      return `<span class="trend ${Math.abs(p) < 0.05 ? 'neutro' : bom ? 'bom' : 'mau'}">${icon(sobe ? 'upRight' : 'downRight', 12)}${Math.abs(p).toFixed(1).replace('.', ',')} %</span>`;
    };
    const kpi = (titulo, valor, trend, hint, ic, cor, serieV, href) => `<a class="kpi" href="${href}" style="--c:${cor}"><div class="kpi-top"><span>${titulo}</span><i class="kpi-ic">${icon(ic, 17)}</i></div>
      <div class="kpi-v">${valor}</div><div class="kpi-b">${trend}<span class="kpi-hint">${hint}</span>${spark(serieV)}</div></a>`;
    const vsAnt = ant ? 'vs. período anterior' : 'todo o período';

    const ultPed = [...pedidos].sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.criado || '').localeCompare(a.criado || '')).slice(0, 5);
    const agenda = db.list('compromissos').filter((c) => c.inicio <= hoje && (c.fim || c.inicio) >= hoje)
      .sort((a, b) => (a.diaInteiro ? '' : a.horaInicio || '').localeCompare(b.diaInteiro ? '' : b.horaInicio || ''));
    const agora = new Date().toTimeString().slice(0, 5);
    const proximo = agenda.find((c) => !c.diaInteiro && (c.horaFim || c.horaInicio) >= agora);
    const ult = (col) => [...db.list(col)].sort((a, b) => (b.vencimento || '').localeCompare(a.vencimento || '') || (b.criado || '').localeCompare(a.criado || '')).slice(0, 4);
    const vazio = (ic, txt, rota, botao) => `<div class="vazio-p">${icon(ic, 28)}<span>${txt}</span><a class="btn outline small" href="#/${rota}?novo=1">${icon('plus', 15)} ${botao}</a></div>`;
    const dif = rec - desp, difA = recA - despA;

    el.innerHTML = `
      <div class="dash-acts">
        <button class="chip" id="per" title="Período de acompanhamento">${icon('calendar', 15)} ${esc(PERIODOS[per])} ${icon('down', 14)}</button>
        <button class="chip" id="olho">${icon(oculto ? 'eyeOff' : 'eye', 15)} ${oculto ? 'Mostrar valores' : 'Ocultar valores'}</button>
        <span class="grow"></span>
        <a class="btn primary" href="#/pedidos?novo=1">${icon('plus', 17)} Novo pedido</a>
      </div>

      <div class="kpis">
        ${kpi('Saldo do período', m(dif), tendencia(dif, difA), vsAnt, 'wallet', '#11ae9d', sSaldo, '#/financas')}
        ${kpi('Receitas recebidas', m(rec), tendencia(rec, recA), vsAnt, 'downLeft', '#5577d7', sR, '#/receitas')}
        ${kpi('Despesas pagas', m(desp), tendencia(desp, despA, true), vsAnt, 'upRight', '#e4876a', sD, '#/despesas')}
        ${kpi('Pedidos em aberto', String(abertos.length).padStart(2, '0'), `<span class="trend ${novos ? 'bom' : 'neutro'}">${novos} ${novos === 1 ? 'novo' : 'novos'}</span>`, 'no período', 'clipboard', '#8372cf', sPed, '#/pedidos')}
      </div>

      <section class="dash-grid">
        <div class="panel">
          <div class="panel-h"><div><div class="panel-t">Visão financeira</div><div class="panel-s">Receitas e despesas pagas · ${esc(PERIODOS[per].toLowerCase())}</div></div>
            <button class="chip" id="per2">${esc(PERIODOS[per])} ${icon('down', 14)}</button></div>
          <div class="chart-key"><span><i style="background:${COR.receita}"></i> Receitas <strong>${m(rec)}</strong></span><span><i style="background:${COR.despesa}"></i> Despesas <strong>${m(desp)}</strong></span>
            ${ant && recA ? `<span class="delta" style="color:${rec >= recA ? '#0b9f8b' : '#dd8565'}">${icon(rec >= recA ? 'trendUp' : 'downRight', 14)} ${Math.abs(((rec - recA) / recA) * 100).toFixed(1).replace('.', ',')} %</span>` : ''}</div>
          <div class="area" id="area"></div>
          <div class="panel-foot"><span><i class="live"></i> Atualizado agora · dados deste dispositivo</span><a class="link" href="#/financas">Ver relatório completo ${icon('arrow', 14)}</a></div>
        </div>
        <div class="panel">
          <div class="panel-h"><div><div class="panel-t">Pedidos recentes</div><div class="panel-s">As suas últimas movimentações</div></div><a class="icon-btn" href="#/pedidos" aria-label="Ver todos os pedidos">${icon('more', 18)}</a></div>
          ${ultPed.length ? `<div class="rows">${ultPed.map((p) => {
            const s = S.status.find((x) => x.id === p.status) || {}, nome = nomeCliente(p.clienteId) || p.referencia || 'Sem cliente';
            return `<a class="row" href="#/pedidos?id=${p.id}"><span class="ini" style="--c:${tinta(nome)}">${esc(iniciais(nome))}</span><span class="row-m"><b>${esc(nome)}</b><small>Nº ${esc(p.numero)} · ${date(p.data)}</small></span>
              <span class="row-v"><b>${m(totaisPedido(p).total)}</b></span><span class="pill" style="--c:${s.cor || '#8b95a5'}">${esc(s.nome || '—')}</span></a>`;
          }).join('')}</div><a class="panel-link" href="#/pedidos">Ver todos os pedidos ${icon('arrow', 14)}</a>`
            : vazio('pedidos', 'Crie pedidos para gerar orçamentos, ordens de serviço e recibos.', 'pedidos', 'Criar pedido')}
        </div>
      </section>

      <section class="dash-grid b">
        <div class="panel">
          <div class="panel-h"><div><div class="panel-t">A sua agenda</div><div class="panel-s">Hoje, ${date(hoje).slice(0, 5)}${agenda.length ? `<span class="badge-hoje">${agenda.length} ${agenda.length === 1 ? 'compromisso' : 'compromissos'}</span>` : ''}</div></div>
            <a class="icon-btn" href="#/agenda" aria-label="Abrir agenda">${icon('arrow', 17)}</a></div>
          ${agenda.length ? `<div class="ag">${agenda.slice(0, 4).map((c) => `<a class="ag-i" href="#/agenda" style="--c:${c.cor || '#11ae9d'}"><span class="ag-t">${c.diaInteiro ? 'Dia' : esc(c.horaInicio || '')}</span><span class="ag-l"></span>
              <span class="ag-d"><b>${esc(c.titulo || '(sem título)')}</b><small>${esc(c.clienteId ? nomeCliente(c.clienteId) : c.diaInteiro ? 'Dia inteiro' : `${c.horaInicio} – ${c.horaFim}`)}</small></span>${c === proximo ? `<span class="now">${c.horaInicio <= agora ? 'AGORA' : 'A SEGUIR'}</span>` : ''}</a>`).join('')}</div>
              <a class="panel-link" href="#/agenda">Abrir agenda completa ${icon('arrow', 14)}</a>`
            : vazio('agenda', 'Não tem compromissos para hoje.', 'agenda', 'Agendar')}
        </div>
        <div class="panel">
          <div class="panel-h"><div><div class="panel-t">Acesso rápido</div><div class="panel-s">O que quer fazer?</div></div><span class="spark-ic">${icon('sparkles', 16)}</span></div>
          <div class="quick">${ATALHOS.map(([l, r, i, c]) => `<a class="qa" href="#/${r}?novo=1" style="--c:${c}"><span class="qa-ic">${icon(i, 17)}</span><span>${l}</span>${icon('arrow', 14)}</a>`).join('')}</div>
        </div>
      </section>

      <section class="dash-grid c">
        ${['receitas', 'despesas'].map((col) => { const L = ult(col), rec = col === 'receitas'; return `<div class="panel">
          <div class="panel-h"><div><div class="panel-t">Últimas ${col}</div><div class="panel-s">${rec ? 'O que entrou ou vai entrar' : 'O que saiu ou vai sair'}</div></div><a class="icon-btn" href="#/${col}" aria-label="Ver ${col}">${icon('arrow', 17)}</a></div>
          ${L.length ? `<div class="rows">${L.map((l) => { const t = l.referencia || (rec ? nomeCliente(l.clienteId) : l.categoria) || (rec ? 'Receita' : 'Despesa');
            return `<a class="row" href="#/${col}"><span class="ini" style="--c:${rec ? '#0e9f6e' : '#e4876a'}">${icon(rec ? 'downLeft' : 'upRight', 16)}</span><span class="row-m"><b>${esc(t)}</b><small>${date(l.vencimento)}</small></span>
              <span class="row-v"><b class="${rec ? 'green-t' : 'red-t'}">${rec ? '+' : '−'} ${m(l.valor)}</b></span>${pillEstado(col, l)}</a>`; }).join('')}</div><a class="panel-link" href="#/${col}">Ver todas ${icon('arrow', 14)}</a>`
            : vazio(col, `Registe ${col} para ter total controlo sobre as suas finanças.`, col, rec ? 'Nova receita' : 'Nova despesa')}</div>`; }).join('')}
      </section>

      <div class="nota"><b>${icon('activity', 14)} TC</b> O seu negócio, sob controlo. <span>Os dados ficam guardados neste dispositivo</span></div>`;

    const box = $('#area', el);
    const pinta = () => { if (box.isConnected) box.innerHTML = area(lbl, [{ nome: 'Receitas', cor: COR.receita, valores: sR }, { nome: 'Despesas', cor: COR.despesa, valores: sD }], { fmt: m, W: box.clientWidth }); };
    pinta();
    ro?.disconnect();
    let w = box.clientWidth;
    ro = new ResizeObserver(() => { if (Math.abs(box.clientWidth - w) > 4) { w = box.clientWidth; pinta(); } });
    ro.observe(box);

    $('#olho', el).onclick = () => { db.setSettings({ ocultarValores: !oculto }); draw(); };
    $$('#per, #per2', el).forEach((b) => (b.onclick = (e) => escolherPeriodo(e.currentTarget, per, (k) => { db.setSettings({ periodoInicio: k }); draw(); })));
  };
  draw();
}
