// Clientes e Fornecedores
import { db } from '../db.js';
import { icon } from '../icons.js';
import { $, $$, painel, confirmar, toast, menu, tabela, lerForm, input, textarea, toggle, secao } from '../ui.js';
import { esc, date, today, nifValido, nifMask, cpMask } from '../fmt.js';
import { topo, ligarTopo, abas } from '../comum.js';

const T = { clientes: { um: 'cliente', Novo: 'Novo cliente' }, fornecedores: { um: 'fornecedor', Novo: 'Novo fornecedor' } };
const est = { clientes: { aba: 'ativos', q: '' }, fornecedores: { aba: 'ativos', q: '' } };
const DISTRITOS = ['Aveiro', 'Beja', 'Braga', 'Bragança', 'Castelo Branco', 'Coimbra', 'Évora', 'Faro', 'Guarda', 'Leiria', 'Lisboa', 'Portalegre', 'Porto', 'Santarém', 'Setúbal', 'Viana do Castelo', 'Vila Real', 'Viseu', 'Região Autónoma dos Açores', 'Região Autónoma da Madeira'];

export function render(el, col, q) {
  const t = T[col], st = est[col];
  const draw = () => {
    let lista = db.list(col).filter((p) => (st.aba === 'arquivados') === !!p.arquivado);
    if (st.q) lista = lista.filter((p) => JSON.stringify([p.nome, p.nif, p.email, p.telefone1, p.localidade]).toLowerCase().includes(st.q.toLowerCase()));
    lista.sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt'));
    el.innerHTML = `${topo({ novo: t.Novo, opcoes: 1, extra: `<label class="search pill-search">${icon('search', 18)}<input placeholder="Pesquisar ${col}" value="${esc(st.q)}"></label>` })}
      <section class="card">${abas([['ativos', 'Ativos'], ['arquivados', 'Arquivados']], st.aba)}<div id="tbl"></div></section>`;
    ligarTopo(el, { onNovo: () => abrirForm(col, null, draw), opcoes: [
      { label: 'Exportar (CSV)', icon: 'download', acao: () => exportarCsv(col) },
    ] });
    const inp = $('.pill-search input', el);
    inp.oninput = () => { st.q = inp.value; clearTimeout(inp._t); inp._t = setTimeout(() => { draw(); const n = $('.pill-search input', el); n.focus(); n.setSelectionRange(99, 99); }, 250); };
    $$('[data-aba]', el).forEach((b) => (b.onclick = () => { st.aba = b.dataset.aba; draw(); }));
    tabela({
      el: $('#tbl', el), linhas: lista,
      colunas: [
        { t: 'Nome', v: (p) => `<b>${esc(p.nome || '(sem nome)')}</b>${p.empresa && p.contacto ? `<br><small class="muted">${esc(p.contacto)}</small>` : ''}` },
        { t: 'NIF', v: (p) => esc(nifMask(p.nif)) },
        { t: 'Telemóvel', v: (p) => esc(p.telefone1 || '') },
        { t: 'E-mail', v: (p) => esc(p.email || '') },
        { t: 'Localidade', v: (p) => esc(p.localidade || '') },
        { t: '', cls: 'r', v: () => `<button class="icon-btn" aria-label="Opções">${icon('more')}</button>` },
      ],
      onClick: (p, e) => menu(e.target.closest('button') || e.target.closest('tr'), [
        { label: 'Abrir / editar', icon: 'edit', acao: () => abrirForm(col, p, draw) },
        ...(col === 'clientes' ? [{ label: 'Novo pedido para este cliente', icon: 'pedidos', acao: () => { location.hash = `#/pedidos?novo=1&cliente=${p.id}`; } }] : []),
        ...(p.telefone1 ? [{ label: 'Abrir WhatsApp', icon: 'chat', acao: () => open(`https://wa.me/${waNum(p.telefone1)}`, '_blank') }] : []),
        { label: p.arquivado ? 'Desarquivar' : 'Arquivar', icon: 'stock', acao: () => { db.save(col, { ...p, arquivado: !p.arquivado }); draw(); } },
        { label: 'Eliminar', icon: 'trash', perigo: true, acao: async () => { if (await confirmar(`Eliminar ${p.nome}?`, { ok: 'Eliminar', perigo: true })) { db.remove(col, p.id); draw(); toast('Eliminado'); } } },
      ]),
    });
  };
  draw();
  if (q?.get('novo')) abrirForm(col, null, draw);
}

const waNum = (t) => { t = t.replace(/\D/g, ''); return t.length === 9 ? '351' + t : t; };

function exportarCsv(col) {
  const campos = ['nome', 'nif', 'telefone1', 'telefone2', 'email', 'morada', 'numero', 'andar', 'codigoPostal', 'freguesia', 'localidade', 'concelho', 'distrito', 'observacoes'];
  const csv = [campos.join(';'), ...db.list(col).map((p) => campos.map((c) => `"${String(p[c] ?? '').replace(/"/g, '""')}"`).join(';'))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = `${col}.csv`; a.click();
}

export function abrirForm(col, p, draw, onCriado) {
  if (typeof draw === 'function' && draw.length === 1 && !onCriado) { onCriado = draw; draw = null; }
  const t = T[col], novo = !p;
  p = p ? { ...p } : { dataRegisto: today() };
  const corpo = `<form class="form">
    ${toggle({ name: 'empresa', label: 'Empresa (pessoa coletiva)', checked: p.empresa, icon: 'building' })}
    ${secao('clientes', 'Dados pessoais')}
    ${input({ name: 'nome', label: 'Nome', value: p.nome })}
    <div class="so-emp" ${p.empresa ? '' : 'hidden'}>${input({ name: 'contacto', label: 'Pessoa de contacto', value: p.contacto })}</div>
    ${input({ name: 'nif', label: 'NIF', value: nifMask(p.nif), attrs: 'inputmode="numeric" autocomplete="off"' })}
    <div class="so-part" ${p.empresa ? 'hidden' : ''}>${input({ name: 'cc', label: 'Cartão de Cidadão', value: p.cc })}</div>
    ${secao('phone', 'Contactos')}
    ${input({ name: 'telefone1', label: 'Telemóvel', value: p.telefone1, type: 'tel' })}
    ${input({ name: 'telefone2', label: 'Telefone', value: p.telefone2, type: 'tel' })}
    ${input({ name: 'email', label: 'E-mail', value: p.email, type: 'email' })}
    ${secao('pin', 'Morada')}
    ${input({ name: 'codigoPostal', label: 'Código postal', value: p.codigoPostal, placeholder: '0000-000', attrs: 'inputmode="numeric" maxlength="8"' })}
    ${input({ name: 'morada', label: 'Rua / Avenida', value: p.morada })}
    <div class="grid2">${input({ name: 'numero', label: 'Número da porta', value: p.numero })}${input({ name: 'andar', label: 'Andar / Fração', value: p.andar })}</div>
    ${input({ name: 'freguesia', label: 'Freguesia', value: p.freguesia })}
    ${input({ name: 'localidade', label: 'Localidade', value: p.localidade })}
    ${input({ name: 'concelho', label: 'Concelho', value: p.concelho })}
    <label class="field"><span>Distrito / Região</span><input name="distrito" list="distl" value="${esc(p.distrito || '')}" placeholder=" "></label><datalist id="distl">${DISTRITOS.map((d) => `<option value="${d}">`).join('')}</datalist>
    ${p.lat ? '' : ''}
    <a class="btn small outline" id="mapa" target="_blank" rel="noopener">${icon('pin', 16)} Ver localização no mapa</a>
    ${secao('plus', 'Dados adicionais')}
    ${col === 'clientes' ? input({ name: 'nascimento', label: 'Data de nascimento', type: 'date', value: p.nascimento, icon: 'calendar', cls: 'filled' }) : input({ name: 'website', label: 'Website', value: p.website })}
    ${input({ name: 'dataRegisto', label: 'Data do registo', type: 'date', value: p.dataRegisto, icon: 'calendar', cls: 'filled' })}
    ${toggle({ name: 'arquivado', label: 'Arquivar', checked: p.arquivado, icon: 'stock' })}
    ${textarea({ name: 'observacoes', label: 'Observações', value: p.observacoes })}
  </form>`;
  const { el } = painel({
    titulo: novo ? t.Novo : p.nome || `Editar ${t.um}`, corpo,
    onSave: (ov) => {
      const f = lerForm(ov);
      if (!f.nome.trim()) { toast('Indique o nome.', 'erro'); return false; }
      if (f.nif && !nifValido(f.nif)) { toast('O NIF não é válido. Verifique os dígitos.', 'erro'); return false; }
      const item = db.save(col, { ...p, ...f, nome: f.nome.trim(), nif: f.nif.replace(/\D/g, '') });
      toast(novo ? `${t.um[0].toUpperCase() + t.um.slice(1)} registado` : 'Guardado');
      draw?.(); onCriado?.(item);
    },
  });
  const form = $('.form', el);
  const mapa = $('#mapa', form);
  const upMapa = () => { const f = lerForm(form); mapa.href = `https://www.google.com/maps/search/${encodeURIComponent([f.morada, f.numero, f.codigoPostal, f.localidade, 'Portugal'].filter(Boolean).join(' '))}`; };
  upMapa();
  form.addEventListener('input', (e) => {
    if (e.target.name === 'codigoPostal') e.target.value = cpMask(e.target.value);
    if (e.target.name === 'nif') e.target.value = nifMask(e.target.value);
    upMapa();
  });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'empresa') { $('.so-emp', form).hidden = !e.target.checked; $('.so-part', form).hidden = e.target.checked; }
  });
}
