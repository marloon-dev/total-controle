// Entrada com a conta Google e escolha do negócio (os dados ficam no Google Drive do dono).
import { db } from '../db.js';
import { LOGO, icon } from '../icons.js';
import { $, $$, toast } from '../ui.js';
import { esc } from '../fmt.js';
import * as auth from '../auth/index.js';
import * as sync from '../sync.js';

const G = `<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

const MARCA = (n, cls = '') => `<div class="auth-brand ${cls}">${LOGO(n)}<div><div class="brand-name">total<span>controle</span></div><div class="brand-cap">GESTÃO SIMPLIFICADA</div></div></div>`;

function moldura(card) {
  document.body.innerHTML = `<div class="auth">
    <aside class="auth-hero">
      ${MARCA(44)}
      <div class="auth-pitch">
        <h1>O seu negócio,<br><span>sob controlo.</span></h1>
        <p>Pedidos, orçamentos, finanças, caixa, agenda e stock — tudo num só lugar, no padrão de Portugal.</p>
        <ul>${[['pedidos', 'Orçamentos, ordens de serviço e recibos em PDF'], ['caixa', 'Abertura e fecho de caixa com contagem'], ['utilizadores', 'A sua equipa a trabalhar nos mesmos dados'], ['shield', 'Os dados ficam no seu Google Drive, não num servidor nosso']].map(([i, t]) => `<li><span>${icon(i, 17)}</span>${t}</li>`).join('')}</ul>
      </div>
      <small class="auth-foot">© ${new Date().getFullYear()} TC — Total Controle · pt-PT · €</small>
    </aside>
    <main class="auth-main"><div class="auth-card">${MARCA(40, 'so-movel')}${card}</div></main></div>`;
}

const mensagemErro = (e) => {
  const m = String(e?.message || e);
  if (m === 'cancelled') return '';
  if (m === 'drive-denied') return 'Para guardar os seus dados, autorize o acesso ao Google Drive (marque a caixa do Drive).';
  if (m === 'config-missing') return 'O início de sessão com o Google ainda não está configurado nesta versão.';
  if (e instanceof TypeError || !navigator.onLine) return 'Sem ligação à internet. Tente de novo quando estiver ligado.';
  return m;
};

/** Ecrã de entrada. onPronto() é chamado quando já há sessão e um negócio aberto. */
export function render(onPronto) {
  moldura(`<h2>Bem-vindo</h2>
    <p class="auth-sub">Entre com a sua conta Google para continuar.</p>
    <button class="btn wide auth-google" id="google">${G}<span>Entrar com o Google</span></button>
    <div class="auth-nota">${icon('shield', 18)}<p>Os seus dados ficam guardados no <b>seu Google Drive</b>, na pasta <b>Total Controle</b>. A app só acede aos ficheiros que ela própria cria ou que escolher.</p></div>
    <p class="auth-legal"><a href="./privacidade.html" target="_blank" rel="noopener">Política de privacidade</a> · <a href="./lancamento/" target="_blank" rel="noopener">Sobre o Total Controle</a></p>`);
  const b = $('#google');
  b.onclick = async () => {
    b.disabled = true; b.classList.add('a-carregar');
    try {
      const s = await auth.signIn();
      await depoisDeEntrar(s.user, onPronto);
    } catch (e) {
      const m = mensagemErro(e); if (m) toast(m, 'erro');
      b.disabled = false; b.classList.remove('a-carregar');
    }
  };
}

/** Com a sessão Google iniciada: abre o negócio desta conta, ou pergunta qual. */
export async function depoisDeEntrar(user, onPronto) {
  db.setSessao({ nome: user.name || user.email, email: (user.email || '').toLowerCase(), foto: user.picture || '' });
  moldura(`<div class="auth-espera"><span class="spinner"></span><p>A abrir os seus dados…</p></div>`);
  try {
    const r = await sync.iniciar(db.sessao.email);
    if (r.r === 'ok') return onPronto();
    if (r.r === 'escolher') return escolherNegocio(r.opcoes, onPronto);
    return novoNegocio(onPronto);
  } catch (e) {
    moldura(`<h2>Não foi possível abrir os dados</h2><p class="auth-sub">${esc(mensagemErro(e))}</p>
      <button class="btn primary wide auth-go" id="denovo">${icon('refresh', 17)} Tentar de novo</button>
      <p class="auth-troca"><button type="button" id="outra">Entrar com outra conta</button></p>`);
    $('#denovo').onclick = () => depoisDeEntrar(user, onPronto);
    $('#outra').onclick = async () => { await auth.signOut().catch(() => {}); render(onPronto); };
  }
}

function escolherNegocio(opcoes, onPronto) {
  moldura(`<h2>Escolha o negócio</h2>
    <p class="auth-sub">A sua conta tem acesso a mais de um negócio.</p>
    <div class="auth-lista">${opcoes.map((f, i) => `<button class="auth-op" data-i="${i}"><span class="ws-av">${esc((f.name || '?')[0].toUpperCase())}</span>
      <span class="grow"><b>${esc(String(f.name || '').replace(/ — dados\.json$/, ''))}</b><small>${f.ownedByMe ? 'O seu negócio' : `Partilhado por ${esc(f.owners?.[0]?.displayName || f.owners?.[0]?.emailAddress || 'outra pessoa')}`}</small></span>${icon('right', 18)}</button>`).join('')}</div>
    <p class="auth-troca"><button type="button" id="outra">Entrar com outra conta</button></p>`);
  $$('.auth-op').forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    try { await sync.abrir(opcoes[+b.dataset.i], db.sessao.email); onPronto(); }
    catch (e) { toast(mensagemErro(e), 'erro'); b.disabled = false; }
  }));
  $('#outra').onclick = async () => { await auth.signOut().catch(() => {}); render(onPronto); };
}

// Dados da versão anterior (só neste dispositivo), para levar para o Drive ao criar o negócio.
function dadosAntigos() {
  try {
    const v1 = JSON.parse(localStorage.getItem('tc:v1'));
    if (v1 && ['pedidos', 'clientes', 'receitas', 'despesas', 'produtos', 'servicos'].some((c) => v1[c]?.length)) return v1;
  } catch { /* nada */ }
  return null;
}

function novoNegocio(onPronto) {
  const antigos = dadosAntigos();
  const s = db.sessao;
  moldura(`<h2>Olá, ${esc((s.nome || '').split(/\s+/)[0])}!</h2>
    <p class="auth-sub">Ainda não há dados do Total Controle nesta conta Google.</p>
    <div class="auth-escolha">
      <form class="auth-op grande" id="criar">
        <span class="auth-op-ic">${icon('plus', 20)}</span>
        <span class="grow"><b>Criar o meu negócio</b><small>Os dados ficam no seu Google Drive. Pode convidar a sua equipa depois.</small>
          <label class="auth-field"><span>Nome do negócio</span><input name="empresa" required placeholder="Ex.: Silva Eletricidade" value="${esc(antigos?.settings?.perfil?.empresa || '')}"></label>
          ${antigos ? `<label class="chk"><input type="checkbox" name="trazer" checked> Levar os dados que já tem neste dispositivo</label>` : ''}
          <button class="btn primary wide auth-go">Criar e começar ${icon('arrow', 17)}</button></span>
      </form>
      <button class="auth-op grande" id="partilhado">
        <span class="auth-op-ic">${icon('utilizadores', 20)}</span>
        <span class="grow"><b>Entrar no negócio de outra pessoa</b><small>Se o dono do negócio o convidou, recebeu um e-mail do Google Drive. Escolha esse ficheiro no seu Drive.</small></span>${icon('right', 18)}
      </button>
    </div>
    <p class="auth-troca"><button type="button" id="outra">Entrar com outra conta</button></p>`);
  $('#criar').onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const nome = String(f.empresa || '').trim();
    if (!nome) { $('[name=empresa]').focus(); return toast('Indique o nome do negócio.', 'erro'); }
    const btn = e.target.querySelector('button'); btn.disabled = true;
    try {
      const base = f.trazer && antigos ? structuredClone(antigos) : { settings: {} };
      base.settings ||= {}; base.settings.perfil = { ...(base.settings.perfil || {}), empresa: nome, email: base.settings.perfil?.email || s.email, nome: base.settings.perfil?.nome || s.nome };
      delete base.sessao;
      await sync.criar(s.email, nome, base);
      if (f.trazer && antigos) localStorage.setItem('tc:v1:levado', new Date().toISOString());
      onPronto();
    } catch (err) { toast(mensagemErro(err), 'erro'); btn.disabled = false; }
  };
  $('#partilhado').onclick = async () => {
    try {
      const { escolherFicheiro } = await import('../picker.js');
      const id = await escolherFicheiro();
      if (!id) return;
      const drive = await import('../drive.js');
      const f = await drive.info(id);
      if (f.appProperties?.totalcontrole !== 'dados' && !/dados\.json$/.test(f.name || '')) return toast('Este ficheiro não é de dados do Total Controle.', 'erro');
      await sync.abrir(f, s.email);
      onPronto();
    } catch (e) { const m = mensagemErro(e); if (m) toast(m, 'erro'); }
  };
  $('#outra').onclick = async () => { await auth.signOut().catch(() => {}); render(onPronto); };
}
