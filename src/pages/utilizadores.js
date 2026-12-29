// Equipa: o dono partilha o ficheiro de dados do Google Drive com cada colega
// e escolhe que menus cada pessoa vê.
import { db } from '../db.js';
import { icon } from '../icons.js';
import { $, $$, painel, confirmar, toast, lerForm, input, toggle, secao } from '../ui.js';
import { esc } from '../fmt.js';
import { MODULOS } from '../acesso.js';
import * as sync from '../sync.js';
import * as drive from '../drive.js';

const ENDERECO = 'https://marloon-dev.github.io/total-controle/';
const mensagem = () => {
  const empresa = db.settings.perfil?.empresa || 'o meu negócio';
  return `Olá! Convido-o a trabalhar comigo no Total Controle de ${empresa}.\n\n1. Abra ${ENDERECO} (ou a app Total Controle).\n2. Entre com esta conta Google.\n3. Escolha "Entrar no negócio de outra pessoa" e selecione este ficheiro.`;
};

export function render(el) {
  let partilhas = null; // e-mails com acesso no Drive (null = a carregar)
  const draw = () => {
    const s = db.sessao;
    const estado = (u) => {
      if (!u.ativo) return ['Inativo', '#6b7280'];
      if (partilhas === null) return ['…', '#9aa5b4'];
      return partilhas.has((u.email || '').toLowerCase()) ? ['Com acesso', '#2e7d32'] : ['Sem acesso', '#e5a75c'];
    };
    el.innerHTML = `<div class="toolbar so-acoes"><div class="tb-acoes"><button class="btn primary" id="novo">${icon('plus', 17)} Convidar utilizador</button></div></div>
      <section class="card list-card">
        <div class="list-row"><span class="avatar">${esc((s.nome || '?')[0])}</span><div class="grow"><b>${esc(s.nome)}</b><small>${esc(s.email)}</small></div><span class="pill" style="--c:var(--acc)">Proprietário</span></div>
        ${db.list('utilizadores').map((u) => { const [t, c] = estado(u); return `<button class="list-row" data-u="${u.id}"><span class="avatar">${esc((u.nome || '?')[0])}</span><div class="grow"><b>${esc(u.nome)}</b><small>${esc(u.email)} · ${Object.values(u.permissoes || {}).filter(Boolean).length} permissões</small></div><span class="pill" style="--c:${c}">${t}</span></button>`; }).join('')}
      </section>
      <p class="nota-info">${icon('info', 16)}<span>Ao convidar alguém, o Google Drive envia-lhe um e-mail e partilha consigo o ficheiro de dados do negócio. A pessoa entra no Total Controle com essa conta Google e escolhe <b>Entrar no negócio de outra pessoa</b>. Desativar ou eliminar um utilizador retira-lhe o acesso no Drive.</span></p>`;
    $('#novo', el).onclick = () => abrirForm(null, recarregar);
    $$('[data-u]', el).forEach((b) => (b.onclick = () => abrirForm(db.get('utilizadores', b.dataset.u), recarregar)));
  };
  const recarregar = async () => {
    draw();
    const f = sync.ficheiroAtual();
    if (!f) return;
    try { partilhas = new Set((await drive.permissoes(f.id)).map((p) => (p.emailAddress || '').toLowerCase())); }
    catch { partilhas = new Set(); }
    if (el.isConnected) draw();
  };
  recarregar();
}

function abrirForm(u, depois) {
  const novo = !u;
  u = u || { ativo: true, permissoes: Object.fromEntries(MODULOS.map(([k]) => [k, k !== 'definicoes'])) };
  const p = painel({
    titulo: novo ? 'Convidar utilizador' : 'Editar utilizador',
    corpo: `<form class="form">${input({ name: 'nome', label: 'Nome', value: u.nome })}${input({ name: 'email', label: 'E-mail da conta Google', type: 'email', value: u.email })}
      ${toggle({ name: 'ativo', label: 'Utilizador ativo (com acesso aos dados)', checked: u.ativo, icon: 'check' })}
      ${secao('lock', 'Permissões', 'Escolha que menus este utilizador vê')}
      ${MODULOS.map(([k, l]) => toggle({ name: 'p_' + k, label: l, checked: k in (u.permissoes || {}) ? u.permissoes[k] : (k === 'caixa' ? u.permissoes?.receitas : false) })).join('')}
      ${novo ? '' : '<button type="button" class="btn danger-o wide" id="del">Eliminar utilizador</button>'}</form>`,
    onSave: async (ov) => {
      const f = lerForm(ov);
      const email = f.email.trim().toLowerCase();
      if (!f.nome.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('Indique o nome e um e-mail válido.', 'erro'); return false; }
      if (email === db.sessao.email) { toast('Esse é o seu próprio e-mail.', 'erro'); return false; }
      if (db.list('utilizadores').some((x) => x.id !== u.id && (x.email || '').toLowerCase() === email)) { toast('Já existe um utilizador com este e-mail.', 'erro'); return false; }
      const antes = (u.email || '').toLowerCase();
      const guardado = db.save('utilizadores', { ...u, nome: f.nome.trim(), email, ativo: f.ativo, permissoes: Object.fromEntries(MODULOS.map(([k]) => [k, f['p_' + k]])) });
      await acertarPartilha(antes && antes !== email ? antes : null, guardado);
      depois();
    },
  });
  p.el.addEventListener('click', async (e) => {
    if (e.target.id !== 'del' || !(await confirmar(`Eliminar ${u.nome}? Deixa de ter acesso aos dados.`, { ok: 'Eliminar', perigo: true }))) return;
    db.remove('utilizadores', u.id);
    document.querySelector('.overlay.ov-sheet')?.remove();
    await acertarPartilha(u.email, null);
    depois();
  });
}

/** Dá ou retira o acesso ao ficheiro no Google Drive. */
async function acertarPartilha(emailAntigo, u) {
  const f = sync.ficheiroAtual();
  if (!f) return;
  try {
    if (emailAntigo) await drive.deixarDePartilhar(f.id, emailAntigo);
    if (u?.ativo) { await drive.partilhar(f.id, u.email, mensagem()); toast(`Convite enviado a ${u.email}`); }
    else if (u) { await drive.deixarDePartilhar(f.id, u.email); toast('Acesso retirado'); }
    else toast('Utilizador eliminado e acesso retirado');
  } catch (e) {
    toast(`Guardado, mas o Google Drive não aceitou a partilha: ${e.message}`, 'erro');
  }
}
