import { db } from '../db.js';
import { icon } from '../icons.js';
import { $, $$, painel, confirmar, toast, lerForm, input, toggle, secao } from '../ui.js';
import { esc } from '../fmt.js';

const MODULOS = [['pedidos', 'Pedidos'], ['receitas', 'Receitas'], ['despesas', 'Despesas'], ['financas', 'Finanças'], ['agenda', 'Agenda'], ['clientes', 'Clientes'], ['fornecedores', 'Fornecedores'], ['stock', 'Stock'], ['servicos', 'Serviços'], ['definicoes', 'Definições']];

export function render(el) {
  const draw = () => {
    const s = db.sessao;
    el.innerHTML = `<div class="toolbar so-acoes"><div class="tb-acoes"><button class="btn primary" id="novo">${icon('plus', 17)} Registar novo utilizador</button></div></div>
      <section class="card list-card">
        <div class="list-row"><span class="avatar">${esc((s.nome || '?')[0])}</span><div class="grow"><b>${esc(s.nome)}</b><small>${esc(s.email)}</small></div><span class="pill" style="--c:var(--acc)">Proprietário</span></div>
        ${db.list('utilizadores').map((u) => `<button class="list-row" data-u="${u.id}"><span class="avatar">${esc((u.nome || '?')[0])}</span><div class="grow"><b>${esc(u.nome)}</b><small>${esc(u.email)} · ${Object.values(u.permissoes || {}).filter(Boolean).length} permissões</small></div><span class="pill" style="--c:${u.ativo ? '#2e7d32' : '#6b7280'}">${u.ativo ? 'Ativo' : 'Inativo'}</span></button>`).join('')}
      </section>
      <p class="nota-info">${icon('info', 16)}<span>Os utilizadores e as permissões ficam já configurados. O acesso de cada utilizador a partir do seu próprio dispositivo fica ativo quando ligar a sincronização na nuvem.</span></p>`;
    $('#novo', el).onclick = () => abrirForm(null, draw);
    $$('[data-u]', el).forEach((b) => (b.onclick = () => abrirForm(db.get('utilizadores', b.dataset.u), draw)));
  };
  draw();
}

function abrirForm(u, draw) {
  const novo = !u; u = u || { ativo: true, permissoes: Object.fromEntries(MODULOS.map(([k]) => [k, k !== 'definicoes'])) };
  painel({
    titulo: novo ? 'Novo utilizador' : 'Editar utilizador',
    corpo: `<form class="form">${input({ name: 'nome', label: 'Nome', value: u.nome })}${input({ name: 'email', label: 'E-mail', type: 'email', value: u.email })}
      ${toggle({ name: 'ativo', label: 'Utilizador ativo', checked: u.ativo, icon: 'check' })}
      ${secao('lock', 'Permissões', 'Escolha a que áreas este utilizador tem acesso')}
      ${MODULOS.map(([k, l]) => toggle({ name: 'p_' + k, label: l, checked: u.permissoes?.[k] })).join('')}
      ${novo ? '' : '<button type="button" class="btn danger-o wide" id="del">Eliminar utilizador</button>'}</form>`,
    onSave: (ov) => {
      const f = lerForm(ov);
      if (!f.nome.trim() || !f.email.includes('@')) { toast('Indique o nome e um e-mail válido.', 'erro'); return false; }
      db.save('utilizadores', { ...u, nome: f.nome.trim(), email: f.email.trim(), ativo: f.ativo, permissoes: Object.fromEntries(MODULOS.map(([k]) => [k, f['p_' + k]])) });
      toast('Utilizador guardado'); draw();
    },
  }).el.addEventListener('click', async (e) => {
    if (e.target.id === 'del' && (await confirmar(`Eliminar ${u.nome}?`, { ok: 'Eliminar', perigo: true }))) { db.remove('utilizadores', u.id); document.querySelector('.overlay.ov-sheet')?.remove(); draw(); }
  });
}
