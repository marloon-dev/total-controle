import { db, uid } from '../db.js';
import { icon } from '../icons.js';
import { $, $$, painel, confirmar, toast, prompt, escolher, lerForm, input, textarea, select, toggle, escolherFicheiro, lerImagem } from '../ui.js';
import { esc, nifValido, nifMask, cpMask } from '../fmt.js';
import { aplicarTema, sair } from '../app.js';
import { exportar, importar } from './ajuda.js';

let aba = 'conta';
const S = () => db.settings;
const P = () => db.settings.pdf;
const setPdf = (patch) => db.setSettings({ pdf: patch });

export function render(el, q) {
  const draw = () => {
    const linhas = ITENS[aba]();
    el.innerHTML = `<div class="center-x top-tabs"><div class="tabs seg">${[['conta', 'Conta'], ['pref', 'Preferências'], ['pdf', 'PDF']].map(([k, l]) => `<button data-aba="${k}" class="${aba === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <section class="card list-card">${linhas.map((l, i) => l.sep ? `<div class="list-sep">${esc(l.sep)}</div>` : `<button class="list-row ${l.perigo ? 'danger' : ''}" data-i="${i}">${icon(l.ic, 22)}<div class="grow"><b>${esc(l.t)}</b><small>${esc(l.d)}</small></div>
        ${l.sw !== undefined ? `<input type="checkbox" class="switch" ${l.sw ? 'checked' : ''} tabindex="-1" aria-hidden="true">` : l.v ? `<span class="muted small">${esc(l.v)}</span>` : icon('right')}</button>`).join('')}</section>`;
    $$('[data-aba]', el).forEach((b) => (b.onclick = () => { aba = b.dataset.aba; draw(); }));
    $$('[data-i]', el).forEach((b) => (b.onclick = async () => { await linhas[+b.dataset.i].a(); draw(); }));
  };
  draw();
  if (q?.get('abrir') === 'campos') { aba = 'pref'; draw(); editarCampos().then(draw); }
}

const ITENS = {
  conta: () => [
    { ic: 'clientes', t: 'Dados do perfil', d: 'Altere os seus dados pessoais ou os dados da empresa.', a: perfil },
    { ic: 'utilizadores', t: 'Utilizadores e permissões', d: 'Adicione e gira utilizadores e as suas permissões.', a: () => (location.hash = '#/utilizadores') },
    { ic: 'lock', t: 'Acesso seguro', d: 'Abra a app apenas com PIN.', sw: !!S().pin, a: async () => {
      if (S().pin) { db.setSettings({ pin: '' }); return toast('PIN desativado'); }
      const p = await prompt('Definir PIN de acesso', '', { label: '4 a 8 algarismos' });
      if (p && /^\d{4,8}$/.test(p)) { db.setSettings({ pin: p }); toast('PIN ativado'); } else if (p !== null) toast('O PIN deve ter 4 a 8 algarismos.', 'erro');
    } },
    { ic: 'mail', t: 'Alterar e-mail de sessão', d: 'Altera apenas o e-mail de início de sessão, não o e-mail do perfil.', a: alterarEmail },
    { ic: 'lock', t: 'Alterar palavra-passe', d: 'Alterar a palavra-passe usada para entrar na app.', a: alterarSenha },
    { ic: 'download', t: 'Fazer cópia de segurança', d: 'Descarregue todos os seus dados num ficheiro.', a: exportar },
    { ic: 'upload', t: 'Restaurar cópia de segurança', d: 'Recupere os dados a partir de um ficheiro de cópia.', a: importar },
    { ic: 'doc', t: 'Termos de utilização e política de privacidade', d: 'Consulte como os seus dados são tratados (RGPD).', a: termos },
    { ic: 'trash', t: 'Eliminar conta', d: 'Elimina a sua conta e apaga todas as informações guardadas no Total Controle.', perigo: true, a: eliminarConta },
    { ic: 'logout', t: 'Terminar sessão', d: 'Sair da conta e voltar ao ecrã de início de sessão.', a: async () => { if (await confirmar('Terminar sessão?', { ok: 'Sair' })) sair(); } },
  ],
  pref: () => [
    { ic: 'palette', t: 'Alterar o tema', d: 'Altere as cores e o tema da app.', v: { claro: 'Claro', escuro: 'Escuro', sistema: 'Sistema' }[S().tema], a: tema },
    { ic: 'wallet', t: 'Contas, cartões e carteiras', d: 'Registe contas, cartões e carteiras para as suas receitas e despesas.', a: contas },
    { ic: 'file', t: 'Campos personalizados', d: 'Adicione novos campos de dados personalizados aos pedidos e documentos.', a: editarCampos },
    { ic: 'doc', t: 'Cláusulas contratuais', d: 'As cláusulas contratuais serão adicionadas ao criar novos pedidos.', a: () => texto('Cláusulas contratuais', 'clausulas') },
    { ic: 'info', t: 'Informações padrão', d: 'Este texto será sempre adicionado aos novos pedidos.', a: () => texto('Informações padrão', 'informacoesPadrao') },
    { ic: 'card', t: 'Formas de pagamento', d: 'Configure as formas de pagamento aceites e mostre-as nos documentos em PDF.', a: () => lista('Formas de pagamento', 'formasPagamento') },
    { ic: 'wallet', t: 'Condições de pagamento', d: 'Configure as condições de pagamento que serão mostradas aos clientes.', a: () => lista('Condições de pagamento', 'condicoesPagamento') },
    { ic: 'qr', t: 'Dados de pagamento (IBAN / MB WAY)', d: 'IBAN, número MB WAY ou link de pagamento a incluir nos pedidos.', a: qrPag },
    { ic: 'percent', t: 'Taxa de IVA padrão', d: 'Taxa aplicada por omissão a novos serviços, produtos e itens.', v: S().ivaPadrao ? S().ivaPadrao + ' %' : 'Isento', a: ivaPadrao },
    { ic: 'check', t: 'Estados dos pedidos', d: 'Personalize os nomes e as cores dos estados dos pedidos.', a: estados },
    { ic: 'category', t: 'Categorias de despesa', d: 'Gira as categorias usadas nas despesas.', a: () => lista('Categorias de despesa', 'categoriasDespesa') },
    { ic: 'image', t: 'Qualidade das imagens', d: 'Altere a qualidade das imagens dos anexos e produtos.', v: { baixa: 'Baixa', media: 'Média', alta: 'Alta' }[S().qualidadeImagens], a: async () => {
      const r = await escolher({ titulo: 'Qualidade das imagens', pesquisa: false, itens: [{ k: 'baixa', nome: 'Baixa (ocupa menos espaço)' }, { k: 'media', nome: 'Média' }, { k: 'alta', nome: 'Alta' }] }); if (r) db.setSettings({ qualidadeImagens: r.k });
    } },
    { ic: 'home', t: 'Alterar ecrã inicial', d: 'Escolha o ecrã que a app abre ao iniciar.', a: async () => {
      const r = await escolher({ titulo: 'Ecrã inicial', pesquisa: false, itens: [['inicio', 'Início'], ['pedidos', 'Pedidos'], ['receitas', 'Receitas'], ['despesas', 'Despesas'], ['financas', 'Finanças'], ['agenda', 'Agenda'], ['clientes', 'Clientes']].map(([k, nome]) => ({ k, nome })) });
      if (r) db.setSettings({ telaInicial: r.k });
    } },
    { ic: 'hash', t: 'Definições de numeração', d: 'Configure a numeração e o reinício automático dos pedidos.', a: numeracao },
    { ic: 'receitas', t: 'Alterar moeda', d: 'Altere o símbolo da moeda usada na app.', v: S().moeda, a: async () => {
      const r = await escolher({ titulo: 'Moeda', pesquisa: false, itens: [['€', 'Euro (€)'], ['£', 'Libra (£)'], ['US$', 'Dólar (US$)'], ['CHF', 'Franco suíço (CHF)'], ['Kz', 'Kwanza (Kz)'], ['MT', 'Metical (MT)'], ['CVE', 'Escudo cabo-verdiano (CVE)']].map(([k, nome]) => ({ k, nome })) });
      if (r) db.setSettings({ moeda: r.k });
    } },
  ],
  pdf: () => [
    { ic: 'badge', t: 'Termo de garantia', d: 'Este termo aparece nos documentos em PDF gerados na app.', a: () => texto('Termo de garantia', 'termoGarantia', true) },
    { ic: 'doc', t: 'Modelo do documento em PDF', d: 'O formato e o estilo do documento em PDF.', v: { moderno: 'Moderno', classico: 'Clássico' }[P().modelo], a: async () => { const r = await escolher({ titulo: 'Modelo', pesquisa: false, itens: [{ k: 'moderno', nome: 'Moderno' }, { k: 'classico', nome: 'Clássico' }] }); if (r) setPdf({ modelo: r.k, fonte: r.k === 'classico' ? 'serif' : 'sans' }); } },
    { ic: 'palette', t: 'Cor de destaque dos documentos', d: 'A cor de destaque dos documentos gerados na app.', v: P().corDestaque, a: corDestaque },
    { ic: 'receipt', t: 'Agradecimento no recibo', d: 'Este texto aparece no fundo dos recibos em PDF.', a: () => texto('Agradecimento no recibo', 'agradecimento', true) },
    sw('configurarAntes', 'settings', 'Perguntar documento ao guardar', 'Desative para não perguntar que documento gerar ao criar um pedido.'),
    { ic: 'stock', t: 'Título dos produtos', d: 'Defina como é mostrado o título dos produtos nos documentos.', v: { nome: 'Nome', nomeMarca: 'Nome + marca', nomeModelo: 'Nome + modelo' }[P().tituloProdutos], a: async () => { const r = await escolher({ titulo: 'Título dos produtos', pesquisa: false, itens: [{ k: 'nome', nome: 'Nome' }, { k: 'nomeMarca', nome: 'Nome + marca' }, { k: 'nomeModelo', nome: 'Nome + modelo' }] }); if (r) setPdf({ tituloProdutos: r.k }); } },
    sw('exibirImagens', 'image', 'Mostrar imagens e informações', 'Define se o documento mostra as imagens adicionadas ao pedido.'),
    { ic: 'truck', t: 'Frete ou deslocação', d: 'Defina o título apresentado nos documentos.', v: P().deslocamentoTitulo, a: async () => { const r = await escolher({ titulo: 'Título', pesquisa: false, itens: ['Deslocação', 'Portes', 'Transporte'].map((nome) => ({ nome })) }); if (r) setPdf({ deslocamentoTitulo: r.nome }); } },
    sw('subtotalDetalhado', 'financas', 'Subtotal detalhado', 'Mostra o subtotal dos serviços e dos produtos em separado.'),
    { ic: 'menu', t: 'Onde mostrar o subtotal', d: 'Escolha onde aparece o subtotal dos serviços e produtos no PDF.', v: { final: 'No final', tabela: 'Em cada tabela' }[P().ondeSubtotal], a: async () => { const r = await escolher({ titulo: 'Subtotal', pesquisa: false, itens: [{ k: 'final', nome: 'No final' }, { k: 'tabela', nome: 'Em cada tabela' }] }); if (r) setPdf({ ondeSubtotal: r.k }); } },
    { ic: 'text', t: 'Tipo de letra do PDF', d: 'Escolha o tipo de letra dos documentos gerados na app.', v: { sans: 'Sem serifa', serif: 'Com serifa', mono: 'Monoespaçada' }[P().fonte], a: async () => { const r = await escolher({ titulo: 'Tipo de letra', pesquisa: false, itens: [{ k: 'sans', nome: 'Sem serifa' }, { k: 'serif', nome: 'Com serifa' }, { k: 'mono', nome: 'Monoespaçada' }] }); if (r) setPdf({ fonte: r.k }); } },
    sw('valorNaOS', 'receitas', 'Valores na ordem de serviço e na lista de produtos', 'Define se a ordem de serviço e a lista de produtos mostram valores.'),
    sw('imagensProdutos', 'image', 'Imagens dos produtos', 'Mostrar as imagens dos produtos nos documentos.'),
    sw('exibirCodigos', 'qr', 'Mostrar códigos', 'Mostrar o código do produto nos documentos.'),
    sw('campoAssinatura', 'edit', 'Mostrar campo de assinatura', 'Mostrar as linhas para assinatura nos documentos.'),
    { ic: 'edit', t: 'Mostrar a sua assinatura', d: S().perfil.assinatura ? 'Mostrar a sua assinatura digitalizada nos documentos.' : 'Carregue uma imagem da sua assinatura para a mostrar nos documentos.', sw: P().exibirAssinatura, a: async () => {
      if (!S().perfil.assinatura) { const [f] = await escolherFicheiro('image/*'); if (!f) return; db.setSettings({ perfil: { assinatura: await lerImagem(f, 600, 0.9) } }); }
      setPdf({ exibirAssinatura: !P().exibirAssinatura || !S().perfil.assinatura });
    } },
    sw('ocultarNif', 'shield', 'Ocultar parte do NIF do cliente', 'Protege o NIF do cliente nos documentos em PDF.'),
    sw('dadosCompletosCliente', 'clientes', 'Mostrar dados completos do cliente', 'Mostrar contactos e morada do cliente nos recibos em PDF.'),
    { ic: 'menu', t: 'Colunas dos campos personalizados', d: 'Em quantas colunas são mostrados os campos personalizados no PDF.', v: String(P().colunasCampos), a: async () => { const r = await escolher({ titulo: 'Colunas', pesquisa: false, itens: [1, 2, 3].map((n) => ({ n, nome: `${n} coluna${n > 1 ? 's' : ''}` })) }); if (r) setPdf({ colunasCampos: r.n }); } },
  ],
};

function sw(key, ic, t, d) { return { ic, t, d, sw: !!P()[key], a: () => setPdf({ [key]: !P()[key] }) }; }

function perfil() {
  const p = S().perfil;
  return new Promise((res) => {
    const { el } = painel({
      titulo: 'Dados do perfil',
      corpo: `<form class="form">
        <div class="foto-box"><div class="foto" id="logo">${p.logo ? `<img src="${p.logo}" alt="">` : `${icon('image', 36)}<small>Logótipo</small>`}</div><div><b>Logótipo da empresa</b><small class="muted">Aparece nos documentos em PDF.</small><button type="button" class="btn success small" id="addLogo">Escolher imagem</button>${p.logo ? '<button type="button" class="btn ghost small" id="rmLogo">Remover</button>' : ''}</div></div>
        ${input({ name: 'nome', label: 'O seu nome', value: p.nome })}${input({ name: 'empresa', label: 'Nome da empresa / nome comercial', value: p.empresa })}
        ${input({ name: 'nif', label: 'NIF', value: nifMask(p.nif), attrs: 'inputmode="numeric"' })}
        ${input({ name: 'telefone', label: 'Telemóvel', value: p.telefone, type: 'tel' })}${input({ name: 'email', label: 'E-mail', value: p.email, type: 'email' })}
        ${input({ name: 'morada', label: 'Morada', value: p.morada })}
        <div class="grid2">${input({ name: 'codigoPostal', label: 'Código postal', value: p.codigoPostal, placeholder: '0000-000' })}${input({ name: 'localidade', label: 'Localidade', value: p.localidade })}</div></form>`,
      onSave: (ov) => {
        const f = lerForm(ov);
        if (f.nif && !nifValido(f.nif)) { toast('O NIF não é válido.', 'erro'); return false; }
        db.setSettings({ perfil: { ...f, nif: f.nif.replace(/\D/g, ''), logo: p._logo ?? p.logo } }); toast('Perfil guardado'); res();
      },
    });
    const f = $('.form', el);
    f.addEventListener('input', (e) => { if (e.target.name === 'codigoPostal') e.target.value = cpMask(e.target.value); });
    $('#addLogo', f).onclick = async () => { const [x] = await escolherFicheiro('image/*'); if (!x) return; p._logo = await lerImagem(x, 600, 0.9); $('#logo', f).innerHTML = `<img src="${p._logo}" alt="">`; el.marcarSujo(); };
    $('#rmLogo', f)?.addEventListener('click', () => { p._logo = ''; $('#logo', f).innerHTML = icon('image', 36); el.marcarSujo(); });
  });
}

async function tema() {
  const r = await escolher({ titulo: 'Tema', pesquisa: false, itens: [{ k: 'claro', nome: 'Claro' }, { k: 'escuro', nome: 'Escuro' }, { k: 'sistema', nome: 'Igual ao sistema' }] });
  if (!r) return;
  const c = await escolher({ titulo: 'Cor principal', pesquisa: false, itens: [['#11ae9d', 'Verde-água TC'], ['#1e88e5', 'Azul'], ['#2e7d32', 'Verde'], ['#8e24aa', 'Roxo'], ['#e53935', 'Vermelho'], ['#f97316', 'Laranja']].map(([k, nome]) => ({ k, nome })), render: (x) => `<span class="pill" style="--c:${x.k}">${x.nome}</span>` });
  db.setSettings({ tema: r.k, ...(c ? { corTema: c.k } : {}) }); aplicarTema();
}

async function texto(titulo, key, pdf = false) {
  const v = await prompt(titulo, pdf ? P()[key] : S()[key], { multiline: true });
  if (v !== null) { pdf ? setPdf({ [key]: v }) : db.setSettings({ [key]: v }); toast('Guardado'); }
}

async function lista(titulo, key) {
  const v = await prompt(titulo, S()[key].join('\n'), { multiline: true, label: 'Um por linha' });
  if (v !== null) { db.setSettings({ [key]: v.split('\n').map((x) => x.trim()).filter(Boolean) }); toast('Guardado'); }
}

async function ivaPadrao() {
  const r = await escolher({ titulo: 'Taxa de IVA padrão', pesquisa: false, itens: [{ v: 23, nome: 'Normal — 23 % (Continente)' }, { v: 13, nome: 'Intermédia — 13 %' }, { v: 6, nome: 'Reduzida — 6 %' }, { v: 22, nome: 'Normal — 22 % (Madeira)' }, { v: 16, nome: 'Normal — 16 % (Açores)' }, { v: 0, nome: 'Isento (art. 53.º ou outro)' }] });
  if (r) db.setSettings({ ivaPadrao: r.v });
}

function qrPag() {
  const q = S().qrPagamento;
  return new Promise((res) => painel({ titulo: 'Dados de pagamento',
    corpo: `<form class="form">${input({ name: 'iban', label: 'IBAN', value: q.iban, placeholder: 'PT50 0000 0000 0000 0000 0000 0' })}${input({ name: 'mbway', label: 'Número MB WAY', value: q.mbway, type: 'tel' })}${input({ name: 'link', label: 'Link de pagamento (opcional)', value: q.link })}</form>`,
    onSave: (ov) => { db.setSettings({ qrPagamento: lerForm(ov) }); toast('Guardado'); res(); } }));
}

function contas() {
  return new Promise((res) => {
    const linha = (c) => `<div class="edit-row" data-id="${c.id}"><input class="c-nome" value="${esc(c.nome)}" placeholder="Nome (ex.: Millennium, Cartão Visa)" aria-label="Nome">
      <select class="c-tipo" aria-label="Tipo">${['Conta bancária', 'Cartão', 'Carteira'].map((t) => `<option ${t === c.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select><button type="button" class="icon-btn danger" data-del aria-label="Remover">${icon('trash', 18)}</button></div>`;
    const { el } = painel({ titulo: 'Contas, cartões e carteiras',
      corpo: `<div class="form"><div id="lst">${S().contas.map(linha).join('')}</div><button type="button" class="btn outline small" id="add">${icon('plus', 16)} Adicionar</button></div>`,
      onSave: (ov) => { db.setSettings({ contas: $$('.edit-row', ov).map((r) => ({ id: r.dataset.id, nome: $('.c-nome', r).value.trim(), tipo: $('.c-tipo', r).value })).filter((c) => c.nome) }); toast('Guardado'); res(); } });
    $('#add', el).onclick = () => $('#lst', el).insertAdjacentHTML('beforeend', linha({ id: uid(), nome: '', tipo: 'Conta bancária' }));
    el.addEventListener('click', (e) => e.target.closest('[data-del]')?.closest('.edit-row').remove());
  });
}

export function editarCampos() {
  return new Promise((res) => {
    const linha = (c) => `<div class="edit-row" data-id="${c.id}"><input class="c-nome" value="${esc(c.nome)}" placeholder="Nome do campo" aria-label="Nome do campo">
      <select class="c-tipo" aria-label="Tipo">${[['texto', 'Texto'], ['numero', 'Número'], ['data', 'Data'], ['hora', 'Hora']].map(([k, l]) => `<option value="${k}" ${k === c.tipo ? 'selected' : ''}>${l}</option>`).join('')}</select><button type="button" class="icon-btn danger" data-del aria-label="Remover">${icon('trash', 18)}</button></div>`;
    const { el } = painel({ titulo: 'Campos personalizados',
      corpo: `<div class="form"><p class="muted small">Estes campos aparecem em todos os pedidos e nos documentos em PDF (ex.: Matrícula, Nº de série, Data de entrega).</p><div id="lst">${S().camposPersonalizados.map(linha).join('')}</div><button type="button" class="btn outline small" id="add">${icon('plus', 16)} Adicionar campo</button></div>`,
      onSave: (ov) => { db.setSettings({ camposPersonalizados: $$('.edit-row', ov).map((r) => ({ id: r.dataset.id, nome: $('.c-nome', r).value.trim(), tipo: $('.c-tipo', r).value })).filter((c) => c.nome) }); toast('Guardado'); res(); } });
    $('#add', el).onclick = () => $('#lst', el).insertAdjacentHTML('beforeend', linha({ id: uid(), nome: '', tipo: 'texto' }));
    el.addEventListener('click', (e) => e.target.closest('[data-del]')?.closest('.edit-row').remove());
  });
}

function estados() {
  return new Promise((res) => {
    const { el } = painel({ titulo: 'Estados dos pedidos',
      corpo: `<div class="form">${S().status.map((s) => `<div class="edit-row" data-id="${s.id}"><input type="color" class="c-cor" value="${s.cor}" aria-label="Cor"><input class="c-nome" value="${esc(s.nome)}" aria-label="Nome do estado"></div>`).join('')}</div>`,
      onSave: (ov) => { db.setSettings({ status: $$('.edit-row', ov).map((r) => ({ id: r.dataset.id, nome: $('.c-nome', r).value.trim() || r.dataset.id, cor: $('.c-cor', r).value })) }); toast('Guardado'); res(); } });
  });
}

function numeracao() {
  const n = S().numeracao;
  return new Promise((res) => painel({ titulo: 'Definições de numeração',
    corpo: `<form class="form">${input({ name: 'proximo', label: 'Próximo número de pedido', value: db.proximoNumeroPedido(), type: 'number', attrs: 'min="1"' })}
      ${toggle({ name: 'reiniciarAnual', label: 'Reiniciar a numeração no início de cada ano', checked: n.reiniciarAnual, icon: 'refresh' })}</form>`,
    onSave: (ov) => { const f = lerForm(ov); db.setSettings({ numeracao: { ...n, proximo: Math.max(1, +f.proximo || 1), reiniciarAnual: f.reiniciarAnual, ano: new Date().getFullYear() } }); toast('Guardado'); res(); } }));
}

async function corDestaque() {
  const r = await escolher({ titulo: 'Cor de destaque', pesquisa: false, itens: [['#11ae9d', 'Verde-água TC'], ['#0b3a66', 'Azul-marinho'], ['#1e88e5', 'Azul'], ['#2e7d32', 'Verde'], ['#e53935', 'Vermelho'], ['#8e24aa', 'Roxo'], ['#f97316', 'Laranja'], ['#333333', 'Grafite']].map(([k, nome]) => ({ k, nome })), render: (x) => `<span class="pill" style="--c:${x.k}">${x.nome}</span>` });
  if (r) setPdf({ corDestaque: r.k });
}

async function hashSenha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('tc:' + s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
async function alterarSenha() {
  const nova = await prompt('Nova palavra-passe', '', { label: 'Mínimo 6 caracteres' });
  if (!nova) return; if (nova.length < 6) return toast('A palavra-passe deve ter pelo menos 6 caracteres.', 'erro');
  const cs = JSON.parse(localStorage.getItem('tc:contas') || '{}'); cs[db.sessao.email].h = await hashSenha(nova);
  localStorage.setItem('tc:contas', JSON.stringify(cs)); toast('Palavra-passe alterada');
}
async function alterarEmail() {
  const novo = (await prompt('Novo e-mail de sessão', db.sessao.email))?.trim().toLowerCase();
  if (!novo || novo === db.sessao.email) return; if (!novo.includes('@')) return toast('E-mail inválido.', 'erro');
  const cs = JSON.parse(localStorage.getItem('tc:contas') || '{}');
  if (cs[novo]) return toast('Já existe uma conta com este e-mail.', 'erro');
  cs[novo] = cs[db.sessao.email]; delete cs[db.sessao.email]; localStorage.setItem('tc:contas', JSON.stringify(cs));
  db.setSessao({ ...db.sessao, email: novo }); toast('E-mail alterado'); location.reload();
}
async function eliminarConta() {
  if (!(await confirmar('Todos os seus dados serão apagados deste dispositivo. Esta ação não pode ser desfeita.', { titulo: 'Eliminar conta?', ok: 'Eliminar tudo', perigo: true }))) return;
  const cs = JSON.parse(localStorage.getItem('tc:contas') || '{}'); delete cs[db.sessao.email]; localStorage.setItem('tc:contas', JSON.stringify(cs));
  db.limpar(); location.hash = ''; location.reload();
}
function termos() {
  painel({ titulo: 'Termos e privacidade', semGuardar: true, corpo: `<div class="form prose">
    <h3>Privacidade (RGPD)</h3><p>Nesta versão, todos os dados que introduz no Total Controle ficam guardados apenas neste dispositivo e neste navegador. Não são enviados para nenhum servidor.</p>
    <p>É responsável pelos dados pessoais dos seus clientes e fornecedores que regista na app. Registe só os dados necessários e apague-os quando deixarem de ser precisos.</p>
    <h3>Documentos</h3><p>Os orçamentos, ordens de serviço, recibos e relatórios gerados não são faturas. A emissão de faturas em Portugal exige software certificado pela Autoridade Tributária.</p>
    <h3>Cópias de segurança</h3><p>Faça cópias de segurança regularmente em Definições › Conta. Se limpar os dados do navegador sem cópia, os registos perdem-se.</p></div>` });
}
