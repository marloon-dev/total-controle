import { db } from '../db.js';
import { LOGO, icon } from '../icons.js';
import { $, toast } from '../ui.js';

const KEY = 'tc:contas';
const contas = () => JSON.parse(localStorage.getItem(KEY) || '{}');
async function hash(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('tc:' + s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function render(onLogin) {
  let modo = 'entrar';
  const draw = () => {
    const entrar = modo === 'entrar';
    document.body.innerHTML = `<div class="auth">
      <aside class="auth-hero">
        <div class="auth-brand">${LOGO(44)}<div><div class="brand-name">total<span>controle</span></div><div class="brand-cap">GESTÃO SIMPLIFICADA</div></div></div>
        <div class="auth-pitch">
          <h1>O seu negócio,<br><span>sob controlo.</span></h1>
          <p>Pedidos, orçamentos, finanças, caixa, agenda e stock — tudo num só lugar, no padrão de Portugal.</p>
          <ul>${[['pedidos', 'Orçamentos, ordens de serviço e recibos em PDF'], ['caixa', 'Abertura e fecho de caixa com contagem'], ['financas', 'Receitas, despesas e saldos sempre à vista'], ['shield', 'Os seus dados ficam guardados neste dispositivo']].map(([i, t]) => `<li><span>${icon(i, 17)}</span>${t}</li>`).join('')}</ul>
        </div>
        <small class="auth-foot">© ${new Date().getFullYear()} TC — Total Controle · pt-PT · €</small>
      </aside>
      <main class="auth-main">
        <div class="auth-card">
          <div class="auth-brand so-movel">${LOGO(40)}<div><div class="brand-name">total<span>controle</span></div><div class="brand-cap">GESTÃO SIMPLIFICADA</div></div></div>
          <h2>${entrar ? 'Bem-vindo de volta' : 'Criar a sua conta'}</h2>
          <p class="auth-sub">${entrar ? 'Inicie sessão para continuar.' : 'Comece já a organizar o seu negócio. É grátis.'}</p>
          <form id="f" novalidate>
            ${entrar ? '' : `<label class="auth-field"><span>Nome</span><input name="nome" required autocomplete="name" placeholder="O seu nome"></label>`}
            <label class="auth-field"><span>E-mail</span><input name="email" type="email" required autocomplete="email" placeholder="nome@empresa.pt"></label>
            <label class="auth-field"><span>Palavra-passe ${entrar ? '<a href="#" id="esqueci">Esqueceu-se?</a>' : '<em>mínimo 6 caracteres</em>'}</span>
              <div class="auth-pw"><input name="senha" type="password" required minlength="6" autocomplete="${entrar ? 'current-password' : 'new-password'}" placeholder="••••••••">
              <button type="button" class="icon-btn" id="olho" aria-label="Mostrar palavra-passe">${icon('eye', 18)}</button></div></label>
            ${entrar ? `<label class="chk"><input type="checkbox" name="manter" checked> Manter sessão iniciada</label>` : ''}
            <button class="btn primary wide auth-go">${entrar ? 'Entrar' : 'Criar conta'} ${icon('arrow', 17)}</button>
          </form>
          <p class="auth-troca">${entrar ? 'Ainda não tem conta?' : 'Já tem conta?'} <button type="button" id="troca">${entrar ? 'Criar conta' : 'Iniciar sessão'}</button></p>
        </div>
      </main></div>`;
    $('[name=' + (entrar ? 'email' : 'nome') + ']').focus();
    $('#troca').onclick = () => { modo = modo === 'entrar' ? 'criar' : 'entrar'; draw(); };
    $('#olho').onclick = (e) => { const i = $('[name=senha]'), ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; e.currentTarget.innerHTML = icon(ver ? 'eyeOff' : 'eye', 18); e.currentTarget.setAttribute('aria-label', ver ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'); };
    $('#f').addEventListener('input', (e) => e.target.closest('.auth-field')?.classList.remove('erro'));
    $('#esqueci')?.addEventListener('click', (e) => { e.preventDefault(); toast('Nesta versão local, os dados ficam só neste dispositivo. A recuperação por e-mail chega com a sincronização na nuvem.', 'info'); });
    $('#f').onsubmit = async (e) => {
      e.preventDefault();
      const inval = [...e.target.querySelectorAll('input')].find((i) => !i.checkValidity());
      if (inval) {
        inval.closest('.auth-field')?.classList.add('erro'); inval.focus();
        return toast(inval.name === 'email' ? 'Indique um e-mail válido.' : inval.name === 'senha' ? 'A palavra-passe precisa de pelo menos 6 caracteres.' : 'Indique o seu nome.', 'erro');
      }
      const d = Object.fromEntries(new FormData(e.target));
      const email = d.email.trim().toLowerCase();
      const cs = contas();
      if (modo === 'criar') {
        if (cs[email]) return toast('Já existe uma conta com este e-mail.', 'erro');
        cs[email] = { nome: d.nome.trim(), h: await hash(d.senha) };
        localStorage.setItem(KEY, JSON.stringify(cs));
        if (!db.settings.perfil.nome) db.setSettings({ perfil: { nome: d.nome.trim(), email } });
      } else if (!cs[email] || cs[email].h !== (await hash(d.senha))) {
        return toast('E-mail ou palavra-passe incorretos.', 'erro');
      }
      db.setSessao({ email, nome: cs[email].nome });
      onLogin();
    };
  };
  draw();
}
