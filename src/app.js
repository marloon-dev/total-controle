import { db } from './db.js';
import { icon, LOGO } from './icons.js';
import { $, $$, h, toast } from './ui.js';
import { esc } from './fmt.js';
import * as auth from './auth/index.js';
import * as sync from './sync.js';
import { pode, acessoAtual } from './acesso.js';

const MENU = [
  ['inicio', 'Início', 'layout', 'O resumo do seu negócio hoje.'],
  ['pedidos', 'Pedidos', 'pedidos', 'Orçamentos, ordens de serviço e recibos.'],
  ['receitas', 'Receitas', 'receitas', 'Tudo o que entra no seu negócio.'],
  ['despesas', 'Despesas', 'despesas', 'Tudo o que sai do seu negócio.'],
  ['financas', 'Finanças', 'financas', 'Saldos, gráficos e comparação com o período anterior.'],
  ['caixa', 'Caixa', 'caixa', 'Abertura, movimentos e fecho do caixa do dia.'],
  ['agenda', 'Agenda', 'agenda', 'Compromissos, visitas e entregas.'],
  ['clientes', 'Clientes', 'clientes', 'Relações que fazem o seu negócio crescer.'],
  ['fornecedores', 'Fornecedores', 'fornecedores', 'Quem fornece produtos e serviços ao seu negócio.'],
  ['stock', 'Stock', 'stock', 'Produtos, quantidades e movimentos.'],
  ['servicos', 'Serviços', 'servicos', 'O catálogo de serviços que presta.'],
  ['utilizadores', 'Utilizadores e permissões', 'utilizadores', 'Quem tem acesso à sua conta.'],
  ['ajuda', 'Ajuda e suporte', 'ajuda', 'Respostas e contactos.'],
];
const EXTRA = { definicoes: ['Definições', 'definicoes', 'Perfil, documentos, pedidos e preferências.'] };
const meta = (r) => { const m = MENU.find((x) => x[0] === r); return m ? [m[1], m[2], m[3]] : EXTRA[r]; };
const DIAS_SEM = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MESES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const iniciais = (n) => String(n || '?').trim().split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';
// Foto da conta Google (se houver); se não carregar (sem internet, foto removida), ficam as iniciais.
const avatar = (s) => esc(iniciais(s.nome)) + (/^https:\/\/[\w.-]+\.googleusercontent\.com\//.test(s.foto || '')
  ? `<img class="av-img" src="${esc(s.foto)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : '');
document.addEventListener('error', (e) => { if (e.target.classList?.contains('av-img')) e.target.remove(); }, true);

const loaders = {
  inicio: () => import('./pages/inicio.js'),
  pedidos: () => import('./pages/pedidos.js'),
  receitas: () => import('./pages/lancamentos.js').then((m) => ({ render: (el, q) => m.render(el, 'receitas', q) })),
  despesas: () => import('./pages/lancamentos.js').then((m) => ({ render: (el, q) => m.render(el, 'despesas', q) })),
  financas: () => import('./pages/financas.js'),
  caixa: () => import('./pages/caixa.js'),
  agenda: () => import('./pages/agenda.js'),
  clientes: () => import('./pages/pessoas.js').then((m) => ({ render: (el, q) => m.render(el, 'clientes', q) })),
  fornecedores: () => import('./pages/pessoas.js').then((m) => ({ render: (el, q) => m.render(el, 'fornecedores', q) })),
  stock: () => import('./pages/stock.js'),
  servicos: () => import('./pages/servicos.js'),
  utilizadores: () => import('./pages/utilizadores.js'),
  ajuda: () => import('./pages/ajuda.js'),
  definicoes: () => import('./pages/definicoes.js'),
};

export function go(rota) { location.hash = '#/' + rota; }

function aplicarTema() {
  const t = db.settings.tema;
  document.documentElement.dataset.tema = t === 'escuro' || (t === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'escuro' : 'claro';
  document.documentElement.style.setProperty('--acc', db.settings.corTema || '#11ae9d');
  const b = $('#themeSw');
  if (b) { const escuro = document.documentElement.dataset.tema === 'escuro'; b.innerHTML = icon(escuro ? 'sun' : 'moon', 18); b.title = escuro ? 'Tema claro' : 'Tema escuro'; }
}

let pararSync = null;
function shell() {
  const s = db.sessao, P = db.settings.perfil || {};
  const empresa = P.empresa || 'O meu negócio';
  document.body.innerHTML = `
  <a class="skip" href="#main">Saltar para o conteúdo</a>
  <div class="app">
    <button class="scrim" id="scrim" aria-label="Fechar menu" tabindex="-1"></button>
    <nav class="side" id="side" aria-label="Navegação principal">
      <div class="brand">${LOGO(38)}<div><div class="brand-name">total<span>controle</span></div><div class="brand-cap">GESTÃO SIMPLIFICADA</div></div>
        <button class="icon-btn side-x" id="sideClose" aria-label="Fechar menu">${icon('x', 18)}</button></div>
      <a class="workspace" href="#/definicoes"><span class="ws-av">${esc(iniciais(empresa)[0])}</span><span class="grow"><b>${esc(empresa)}</b><small>${esc(P.nif ? 'NIF ' + P.nif : 'Perfil da empresa')}</small></span>${icon('down', 15)}</a>
      <div class="nav-label">MENU PRINCIPAL</div>
      <div class="side-menu">${MENU.slice(0, -2).filter(([r]) => pode(r)).map(([r, l, i]) => `<a href="#/${r}" data-r="${r}">${icon(i, 19)}<span>${l}</span><small class="nav-n" data-n="${r}"></small></a>`).join('')}
        <div class="nav-label">CONTA</div>
        ${[...MENU.slice(-2), ['definicoes', 'Definições', 'definicoes']].filter(([r]) => pode(r)).map(([r, l, i]) => `<a href="#/${r}" data-r="${r}">${icon(i, 19)}<span>${l}</span></a>`).join('')}</div>
      <div class="side-foot">
        <div class="help-card"><span class="help-ic">${icon('sparkles', 16)}</span><b>Precisa de ajuda?</b><small>Estamos aqui para si.</small><a href="#/ajuda">Aceder ao suporte ${icon('arrow', 13)}</a></div>
        <a class="profile" href="#/definicoes"><span class="av">${avatar(s)}</span><span class="grow"><b>${esc(s.nome)}</b><small>${esc(s.email)}</small></span>${icon('more', 18)}</a>
      </div>
    </nav>
    <div class="main-area">
      <header class="header">
        <button class="icon-btn menu-btn" id="sideOpen" aria-label="Abrir menu">${icon('menu')}</button>
        <div class="crumb"><span>Total Controle</span><i>/</i><b id="crumb"></b></div>
        <div class="header-acts">
          <button class="sync" id="sync" data-e="parado" title="Sincronização com o Google Drive"><i></i><span>Drive</span></button>
          <button class="icon-btn" id="themeSw"></button>
          <span class="h-div"></span>
          <a class="top-av" href="#/definicoes" title="${esc(s.nome)}">${avatar(s)}</a>
        </div>
      </header>
      <div class="content">
        <div class="page-head" id="pageHead"></div>
        <main id="main" tabindex="-1"></main>
      </div>
      <nav class="tabbar" aria-label="Navegação rápida">
        ${[['inicio', 'Início', 'layout'], ['pedidos', 'Pedidos', 'pedidos'], ['caixa', 'Caixa', 'caixa'], ['agenda', 'Agenda', 'agenda']].map(([r, l, i]) => `<a href="#/${r}" data-tab="${r}">${icon(i, 21)}<span>${l}</span></a>`).join('')}
        <button id="tabMais" aria-label="Abrir o menu completo">${icon('menu', 21)}<span>Mais</span></button>
      </nav>
      <footer class="app-foot"><span>© ${new Date().getFullYear()} TC — Total Controle</span><span>Feito para facilitar o seu dia <b>♥</b></span></footer>
    </div>
  </div>`;
  const fechar = () => document.body.classList.remove('side-on');
  $('#sync').onclick = () => sync.sincronizar();
  pararSync?.();
  pararSync = sync.onEstado(({ estado, erro, ultimo }) => {
    const b = $('#sync'); if (!b) return;
    b.dataset.e = estado;
    const hora = ultimo ? ultimo.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '';
    const txt = { sincronizando: 'A guardar…', ok: 'Guardado', offline: 'Sem internet', erro: 'Erro', parado: 'Drive' }[estado];
    b.querySelector('span').textContent = sync.temPendentes() && estado !== 'sincronizando' ? (estado === 'offline' ? 'Por enviar' : txt) : txt;
    b.title = estado === 'erro' ? `Erro ao sincronizar: ${erro}. Clique para tentar de novo.`
      : estado === 'offline' ? 'Sem internet: as alterações ficam neste dispositivo e sobem quando a ligação voltar.'
      : `Dados no Google Drive${hora ? ` · sincronizado às ${hora}` : ''}. Clique para sincronizar agora.`;
  });
  $('#themeSw').onclick = () => { db.setSettings({ tema: document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro' }); aplicarTema(); };
  $('#sideClose').onclick = fechar;
  $('#scrim').onclick = fechar;
  $('#sideOpen').onclick = () => document.body.classList.add('side-on');
  $('#tabMais').onclick = () => document.body.classList.add('side-on');
  $('#side').addEventListener('click', (e) => { if (e.target.closest('a')) fechar(); });
  aplicarTema();
}

function cabecalho(rota) {
  const [titulo, , sub] = meta(rota);
  const d = new Date(), H = d.getHours();
  const nome = (db.sessao.nome || '').trim().split(/\s+/)[0];
  const ola = H < 12 ? 'Bom dia' : H < 20 ? 'Boa tarde' : 'Boa noite';
  $('#crumb').textContent = titulo;
  $('#pageHead').innerHTML = `<div class="eyebrow"><i></i>${DIAS_SEM[d.getDay()].toUpperCase()}, ${d.getDate()} DE ${MESES_L[d.getMonth()].toUpperCase()}</div>
    <h1>${rota === 'inicio' && nome ? `${ola}, ${esc(nome)} <span class="wave">✳</span>` : esc(titulo)}</h1><p>${esc(sub)}</p>`;
  const abertos = db.list('pedidos').filter((p) => !['concluido', 'cancelado'].includes(p.status)).length;
  const n = $('[data-n="pedidos"]'); if (n) n.textContent = abertos ? String(abertos).padStart(2, '0') : '';
  document.title = rota === 'inicio' ? 'Total Controle' : `${titulo} · Total Controle`;
}

let seq = 0;
async function route() {
  if (!db.sessao || !sync.ficheiroAtual()) return arrancar();
  if (acessoAtual() === 'inativo') return semAcesso();
  if (db.settings.pin && sessionStorage.getItem('tc:pin') !== 'ok') return ecraPin();
  if (!$('#main')) shell();
  let [rota, qs] = location.hash.replace(/^#\/?/, '').split('?');
  if (!loaders[rota]) rota = db.settings.telaInicial || 'inicio';
  if (!pode(rota)) rota = 'inicio';
  $$('.side a[data-r]').forEach((a) => { a.classList.toggle('on', a.dataset.r === rota); a.toggleAttribute('aria-current', a.dataset.r === rota); });
  $$('.tabbar [data-tab]').forEach((a) => a.classList.toggle('on', a.dataset.tab === rota));
  const mais = $('#tabMais'); if (mais) mais.classList.toggle('on', !['inicio', 'pedidos', 'caixa', 'agenda'].includes(rota));
  cabecalho(rota);
  const my = ++seq;
  const mod = await loaders[rota]();
  if (my !== seq) return;
  const main = $('#main');
  main.innerHTML = '';
  main.dataset.rota = rota;
  scrollTo(0, 0);
  mod.render(main, new URLSearchParams(qs || ''));
}

function ecraPin() {
  document.body.innerHTML = `<div class="pin-screen">${LOGO(64)}<h2 class="page-title">Introduza o seu PIN</h2>
    <input type="password" inputmode="numeric" maxlength="8" autocomplete="off" aria-label="PIN"><button class="btn ghost" id="sairPin">Terminar sessão</button></div>`;
  const i = $('.pin-screen input'); i.focus();
  i.oninput = () => { if (i.value === db.settings.pin) { sessionStorage.setItem('tc:pin', 'ok'); document.body.innerHTML = ''; route(); } else if (i.value.length >= db.settings.pin.length) { i.value = ''; toast('PIN incorreto', 'erro'); } };
  $('#sairPin').onclick = () => sair();
}

function onLogin() { sessionStorage.setItem('tc:pin', 'ok'); document.body.innerHTML = ''; route(); }

// Arranque: retoma a sessão Google (apps e computador fazem-no sozinhos; no navegador pede um clique).
let arrancando = null;
function arrancar() {
  arrancando ||= (async () => {
    const login = await import('./pages/login.js');
    document.body.innerHTML = '<div class="auth-espera" style="min-height:100vh;justify-content:center"><span class="spinner"></span></div>';
    const s = await auth.resume();
    if (s?.user) await login.depoisDeEntrar(s.user, onPronto);
    else login.render(onPronto);
  })().finally(() => { arrancando = null; });
  return arrancando;
}
function onPronto() { document.body.innerHTML = ''; aplicarTema(); if (db.settings.pin) sessionStorage.removeItem('tc:pin'); else sessionStorage.setItem('tc:pin', 'ok'); route(); }

function semAcesso() {
  document.body.innerHTML = `<div class="pin-screen">${LOGO(64)}<h2 class="page-title">O seu acesso foi desativado</h2>
    <p class="muted center" style="max-width:360px">Fale com o dono do negócio para voltar a ter acesso.</p><button class="btn ghost" id="sairPin">Terminar sessão</button></div>`;
  $('#sairPin').onclick = () => sair();
}

// Chegaram alterações da equipa: atualiza a página, se não houver nada aberto por cima.
db.onRemoto(() => {
  aplicarTema();
  if (!$('#main') || document.querySelector('.overlay')) return;
  if (location.hash.includes('?')) history.replaceState(null, '', location.hash.split('?')[0]);
  document.body.innerHTML = ''; route();
});


// "totalcontrole" com a mesma largura de "GESTÃO SIMPLIFICADA" (independente da fonte do sistema)
function ajustarMarcas() {
  document.querySelectorAll('.brand-name').forEach((n) => {
    const c = n.nextElementSibling;
    if (!c || !n.offsetParent) return;
    const rg = document.createRange();
    const larg = (el) => { rg.selectNodeContents(el); return rg.getBoundingClientRect().width; };
    const alvo = larg(c) - (parseFloat(getComputedStyle(c).letterSpacing) || 0);
    for (let k = 0; k < 3; k++) {
      const w = larg(n); if (!w || Math.abs(w - alvo) < 0.3) break;
      n.style.fontSize = (parseFloat(getComputedStyle(n).fontSize) * alvo / w).toFixed(2) + 'px';
    }
  });
}
let _marcaRaf = 0;
const agendarMarcas = () => { cancelAnimationFrame(_marcaRaf); _marcaRaf = requestAnimationFrame(ajustarMarcas); };
new MutationObserver(agendarMarcas).observe(document.body, { childList: true, subtree: true });
addEventListener('resize', agendarMarcas);
document.fonts?.ready.then(agendarMarcas);

addEventListener('hashchange', route);
aplicarTema();
route();


export { aplicarTema };
export async function sair() {
  await sync.sincronizar().catch(() => {});
  await auth.signOut().catch(() => {});
  sync.parar(); db.fechar(); db.setSessao(null);
  sessionStorage.removeItem('tc:pin');
  document.body.innerHTML = ''; location.hash = ''; route(); toast('Sessão terminada');
}
