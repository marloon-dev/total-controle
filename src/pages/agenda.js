import { db } from '../db.js';
import { icon } from '../icons.js';
import { $, $$, painel, confirmar, toast, menu, lerForm, input, textarea, toggle, linhaMais, ligarLinhas, gaveta, select } from '../ui.js';
import { esc, date, today, addDays, isoDate, MESES, dateLong } from '../fmt.js';
import { topo, ligarTopo, abas, refCampo, ligarRefs, nomeCliente } from '../comum.js';

const SEM = ['DOM.', 'SEG.', 'TER.', 'QUA.', 'QUI.', 'SEX.', 'SÁB.'];
const CORES = ['#11ae9d', '#5577d7', '#8372cf', '#e4876a', '#e5a75c', '#0e9f6e', '#d9668f', '#6b7f99'];
let st = { vista: 'cal', dia: today(), clienteId: '' };

const doDia = (d) => db.list('compromissos').filter((c) => c.inicio <= d && (c.fim || c.inicio) >= d && (!st.clienteId || c.clienteId === st.clienteId))
  .sort((a, b) => (a.diaInteiro ? '' : a.horaInicio).localeCompare(b.diaInteiro ? '' : b.horaInicio));

export function render(el, q) {
  const draw = () => {
    el.innerHTML = `${topo({ novo: 'Novo compromisso', onFiltro: 1, opcoes: 1, extra: abas([['cal', 'Calendário'], ['sem', 'Semana']], st.vista, 'seg') })}
      <section class="card agenda">${st.vista === 'cal' ? mes() : semana()}</section>`;
    ligarTopo(el, {
      onNovo: () => abrirForm(null, draw),
      onFiltro: () => gaveta({ titulo: 'Filtrar agenda', corpo: select({ name: 'clienteId', label: 'Cliente', value: st.clienteId, options: [{ v: '', l: 'Todos' }, ...db.list('clientes').map((c) => ({ v: c.id, l: c.nome }))] }),
        onAplicar: (ov) => { st.clienteId = lerForm(ov).clienteId; draw(); }, onLimpar: () => { st.clienteId = ''; draw(); } }),
      opcoes: [{ label: 'Ir para hoje', icon: 'calendar', acao: () => { st.dia = today(); draw(); } }, { label: 'Ativar lembretes no dispositivo', icon: 'bell', acao: pedirNotif }],
    });
    $$('[data-aba]', el).forEach((b) => (b.onclick = () => { st.vista = b.dataset.aba; draw(); }));
    $$('[data-nav]', el).forEach((b) => (b.onclick = () => {
      const d = new Date(st.dia + 'T00:00');
      if (st.vista === 'cal') d.setMonth(d.getMonth() + +b.dataset.nav, 1); else d.setDate(d.getDate() + 7 * b.dataset.nav);
      st.dia = isoDate(d); draw();
    }));
    $('[data-mes]', el)?.addEventListener('change', (e) => { if (e.target.value) { st.dia = e.target.value + '-01'; draw(); } });
    $$('[data-dia]', el).forEach((b) => (b.onclick = () => { st.dia = b.dataset.dia; draw(); }));
    $$('[data-ev]', el).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); acoes(b, db.get('compromissos', b.dataset.ev), draw); }));
  };
  draw();
  if (q?.get('novo')) abrirForm(null, draw);
}

function cabecalho(titulo, mesVal) {
  return `<div class="cal-head"><button class="icon-btn" data-nav="-1" aria-label="Anterior">${icon('left')}</button><button class="icon-btn" data-nav="1" aria-label="Seguinte">${icon('right')}</button>
    <label class="cal-title">${esc(titulo)} ${icon('down', 16)}<input type="month" data-mes value="${mesVal}" aria-label="Escolher mês"></label></div>`;
}

function mes() {
  const d = new Date(st.dia + 'T00:00'), y = d.getFullYear(), m = d.getMonth();
  const ini = new Date(y, m, 1 - new Date(y, m, 1).getDay());
  let cel = '';
  for (let i = 0; i < 42; i++) {
    const x = new Date(ini); x.setDate(ini.getDate() + i); const iso = isoDate(x);
    const evs = doDia(iso);
    cel += `<button class="cal-cell ${x.getMonth() !== m ? 'fora' : ''} ${iso === st.dia ? 'sel' : ''} ${iso === today() ? 'hoje' : ''}" data-dia="${iso}"><span>${x.getDate()}</span>
      <div class="dots">${evs.slice(0, 4).map((e) => `<i style="background:${e.cor}"></i>`).join('')}</div></button>`;
  }
  const evs = doDia(st.dia), dd = new Date(st.dia + 'T00:00');
  return `<div class="cal-wrap"><div class="cal-main">${cabecalho(`${MESES[m]} ${y}`, `${y}-${String(m + 1).padStart(2, '0')}`)}
    <div class="cal-grid">${SEM.map((s) => `<div class="cal-wd">${s}</div>`).join('')}${cel}</div></div>
    <div class="dia-lista"><div class="dia-hd"><div class="dia-badge"><small>${SEM[dd.getDay()]}</small><b>${dd.getDate()}</b></div><div><b>${dd.getDate()} de ${MESES[dd.getMonth()]}</b><small>${evs.length ? `${evs.length} ${evs.length === 1 ? 'compromisso' : 'compromissos'}` : 'Dia livre'}</small></div></div>
      <div class="grow">${evs.length ? evs.map(evHtml).join('') : `<div class="dia-vazio">${icon('agenda', 26)}<span>Sem compromissos neste dia</span></div>`}</div></div></div>`;
}

function semana() {
  const d = new Date(st.dia + 'T00:00'); d.setDate(d.getDate() - d.getDay());
  const dias = [...Array(7)].map((_, i) => addDays(isoDate(d), i));
  const a = new Date(dias[0] + 'T00:00'), b = new Date(dias[6] + 'T00:00');
  return `${cabecalho(`${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)} ${b.getFullYear()}`, `${a.getFullYear()}-${String(a.getMonth() + 1).padStart(2, '0')}`)}
    <div class="semana">${dias.map((iso) => { const x = new Date(iso + 'T00:00'); const evs = doDia(iso);
      return `<div class="sem-col ${iso === today() ? 'hoje' : ''}" data-dia="${iso}"><div class="sem-hd"><small>${SEM[x.getDay()]}</small><b>${x.getDate()}</b></div>${evs.map(evHtml).join('') || '<span class="muted small">—</span>'}</div>`; }).join('')}</div>`;
}

const evHtml = (e) => `<button class="ev" data-ev="${e.id}" style="--c:${e.cor}"><b>${esc(e.titulo || '(sem título)')}</b>
  <small>${e.diaInteiro ? 'Dia inteiro' : `${e.horaInicio} – ${e.horaFim}`}${e.clienteId ? ' · ' + esc(nomeCliente(e.clienteId)) : ''}</small></button>`;

function acoes(anchor, e, draw) {
  menu(anchor, [
    { label: 'Abrir / editar', icon: 'edit', acao: () => abrirForm(e, draw) },
    ...(e.morada ? [{ label: 'Abrir no mapa', icon: 'pin', acao: () => open(`https://www.google.com/maps/search/${encodeURIComponent(e.morada)}`, '_blank') }] : []),
    { label: 'Eliminar', icon: 'trash', perigo: true, acao: async () => { if (await confirmar('Eliminar este compromisso?', { ok: 'Eliminar', perigo: true })) { db.remove('compromissos', e.id); draw(); } } },
  ]);
}

function pedirNotif() {
  if (!('Notification' in window)) return toast('Este navegador não suporta notificações.', 'erro');
  Notification.requestPermission().then((p) => toast(p === 'granted' ? 'Lembretes ativados neste dispositivo.' : 'Permissão de notificações recusada.', p === 'granted' ? 'ok' : 'erro'));
}

function abrirForm(e, draw) {
  const novo = !e;
  e = e ? { ...e } : { inicio: st.dia, fim: st.dia, horaInicio: '09:00', horaFim: '10:00', cor: CORES[0] };
  const { el } = painel({
    titulo: novo ? 'Novo compromisso' : 'Editar compromisso',
    corpo: `<form class="form">
      ${input({ name: 'titulo', label: 'Título', value: e.titulo, icon: 'text' })}
      <div class="row-toggle">${icon('palette', 20)}<span class="grow">Cor</span><div class="cores">${CORES.map((c) => `<label><input type="radio" name="cor" value="${c}" ${c === e.cor ? 'checked' : ''}><i style="background:${c}"></i></label>`).join('')}</div></div>
      ${toggle({ name: 'diaInteiro', label: 'Dia inteiro', checked: e.diaInteiro, icon: 'clock' })}
      <div class="grid2">${input({ name: 'inicio', label: 'Data de início', type: 'date', value: e.inicio, icon: 'calendar', cls: 'filled' })}<div class="so-hora">${input({ name: 'horaInicio', label: 'Hora de início', type: 'time', value: e.horaInicio, icon: 'clock', cls: 'filled' })}</div>
      ${input({ name: 'fim', label: 'Data de fim', type: 'date', value: e.fim, icon: 'calendar', cls: 'filled' })}<div class="so-hora">${input({ name: 'horaFim', label: 'Hora de fim', type: 'time', value: e.horaFim, icon: 'clock', cls: 'filled' })}</div></div>
      ${toggle({ name: 'lembrete', label: '1 hora antes', checked: e.lembrete, icon: 'bell' })}
      ${refCampo({ key: 'pedidoId', ic: 'pedidos', label: 'Pedido', valor: e.pedidoId, texto: e.pedidoId ? `Pedido nº ${db.get('pedidos', e.pedidoId)?.numero ?? ''}` : '' })}
      ${refCampo({ key: 'clienteId', ic: 'clientes', label: 'Cliente', valor: e.clienteId, texto: nomeCliente(e.clienteId) })}
      ${linhaMais({ key: 'morada', ic: 'pin', label: 'Morada', aberto: !!e.morada, conteudo: `<input name="morada" class="inline-in" value="${esc(e.morada || '')}" aria-label="Morada">` })}
      ${textarea({ name: 'descricao', label: 'Descrição', value: e.descricao })}
    </form>`,
    onSave: (ov) => {
      const f = lerForm(ov);
      if (!f.titulo.trim()) { toast('Indique o título.', 'erro'); return false; }
      if ((f.fim || f.inicio) < f.inicio) { toast('A data de fim é anterior à data de início.', 'erro'); return false; }
      db.save('compromissos', { ...e, ...f, avisado: false, cor: $('[name=cor]:checked', ov)?.value || e.cor, fim: f.fim || f.inicio, morada: f.morada || '' });
      toast(novo ? 'Compromisso criado' : 'Guardado'); st.dia = f.inicio; draw();
    },
  });
  const form = $('.form', el);
  ligarLinhas(form); ligarRefs(form);
  const horas = () => $$('.so-hora', form).forEach((x) => (x.hidden = $('[name=diaInteiro]', form).checked));
  horas();
  form.addEventListener('change', (ev) => {
    if (ev.target.name === 'diaInteiro') horas();
    if (ev.target.name === 'inicio' && $('[name=fim]', form).value < ev.target.value) $('[name=fim]', form).value = ev.target.value;
  });
  form.addEventListener('ref', (ev) => {
    if (ev.detail.key === 'clienteId' && !$('[name=morada]', form).value) {
      const c = ev.detail.item, m = [c.morada, c.numero, c.codigoPostal, c.localidade].filter(Boolean).join(', ');
      if (m) { const l = $('[data-linha=morada]', form); l.classList.add('aberto'); $('[name=morada]', form).value = m; }
    }
  });
}

// Lembretes enquanto a app está aberta
setInterval(() => {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const agora = new Date(), daqui1h = new Date(agora.getTime() + 3600e3);
  for (const e of db.list('compromissos')) {
    if (!e.lembrete || e.diaInteiro || e.avisado) continue;
    const t = new Date(`${e.inicio}T${e.horaInicio}`);
    if (t > agora && t <= daqui1h) { new Notification('Total Controle', { body: `${e.titulo} às ${e.horaInicio}` }); db.save('compromissos', { ...e, avisado: true }); }
  }
}, 60000);
