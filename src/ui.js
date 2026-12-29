import { icon } from './icons.js';
import { esc } from './fmt.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

// ---------- Toast ----------
export function toast(msg, tipo = 'ok') {
  let pilha = $('.toasts');
  if (!pilha) { pilha = h('<div class="toasts" role="status" aria-live="polite"></div>'); document.body.append(pilha); }
  const ic = { ok: 'check', erro: 'info', info: 'info' }[tipo] || 'check';
  const el = h(`<div class="toast ${tipo}"><span class="toast-ic">${icon(ic, 16)}</span><span>${esc(msg)}</span></div>`);
  pilha.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); }, tipo === 'erro' ? 4200 : 2600);
}

// ---------- Overlay base ----------
function overlay(cls) {
  const ov = h(`<div class="overlay ${cls}"></div>`);
  document.body.append(ov);
  requestAnimationFrame(() => ov.classList.add('in'));
  const close = () => { ov.classList.remove('in'); setTimeout(() => ov.remove(), 200); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape' && ov === $$('.overlay').at(-1)) ov._esc ? ov._esc() : close(); };
  document.addEventListener('keydown', onKey);
  return { ov, close };
}

// ---------- Diálogo de confirmação ----------
export function confirmar(msg, { ok = 'Sim', cancel = 'Cancelar', perigo = false, titulo = '' } = {}) {
  return new Promise((res) => {
    const { ov, close } = overlay('center');
    ov.innerHTML = `<div class="dialog">${titulo ? `<h3>${esc(titulo)}</h3>` : ''}<p>${esc(msg)}</p>
      <div class="dialog-actions"><button class="btn ghost" data-r="0">${esc(cancel)}</button><button class="btn ${perigo ? 'danger' : 'primary'}" data-r="1">${esc(ok)}</button></div></div>`;
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (b || e.target === ov) { close(); res(b?.dataset.r === '1'); }
    });
  });
}

export function prompt(titulo, valor = '', { multiline = false, label = '' } = {}) {
  return new Promise((res) => {
    const { ov, close } = overlay('center');
    ov.innerHTML = `<div class="dialog"><h3>${esc(titulo)}</h3>
      <label class="field">${label ? `<span>${esc(label)}</span>` : ''}${multiline ? `<textarea rows="6">${esc(valor)}</textarea>` : `<input value="${esc(valor)}">`}</label>
      <div class="dialog-actions"><button class="btn ghost" data-r="0">Cancelar</button><button class="btn primary" data-r="1">Guardar</button></div></div>`;
    const inp = $('input,textarea', ov); setTimeout(() => inp.focus(), 50);
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (b || e.target === ov) { close(); res(b?.dataset.r === '1' ? inp.value : null); }
    });
  });
}

// ---------- Painel lateral/central (formulários) ----------
// opts: { titulo, cor, valorLabel, onSave(painel) -> bool|Promise, largura }
export function painel({ titulo, corBotao = 'primary', topo = '', corpo = '', onSave, guardarTexto = 'Guardar', confirmarFecho = true, largura = 600, semGuardar = false }) {
  const { ov, close } = overlay('ov-sheet');
  ov.innerHTML = `<div class="sheet" style="--w:${largura}px">
    <header class="sheet-head">
      <div class="sheet-title">${esc(titulo)}</div>
      ${semGuardar ? '' : `<button class="btn ${corBotao}" data-act="save">${esc(guardarTexto)}</button><span class="sep"></span>`}
      <button class="icon-btn" data-act="close" aria-label="Fechar">${icon('x')}</button>
    </header>
    ${topo ? `<div class="sheet-top">${topo}</div>` : ''}
    <div class="sheet-body">${corpo}</div>
  </div>`;
  let sujo = false;
  ov.addEventListener('input', () => (sujo = true));
  const tentarFechar = async () => {
    if (sujo && confirmarFecho && !semGuardar) {
      if (!(await confirmar('Deseja sair sem guardar as alterações?', { titulo: 'Sair sem guardar?' }))) return;
    }
    close();
  };
  ov._esc = tentarFechar;
  ov.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'close' || e.target === ov) tentarFechar();
    if (a === 'save') { const r = await onSave?.(ov); if (r !== false) close(); }
  });
  ov.marcarSujo = () => (sujo = true);
  return { el: ov, close };
}

// ---------- Seletor (lista com pesquisa) ----------
export function escolher({ titulo, itens, render = (x) => esc(x.nome ?? x), pesquisa = true, onNovo, vazio = 'Nenhum resultado' }) {
  return new Promise((res) => {
    const { ov, close } = overlay('center');
    ov.innerHTML = `<div class="dialog picker"><div class="picker-head"><h3>${esc(titulo)}</h3>${onNovo ? `<button class="btn small primary" data-novo>${icon('plus', 16)} Novo</button>` : ''}</div>
      ${pesquisa ? `<label class="search">${icon('search', 18)}<input placeholder="Pesquisar"></label>` : ''}
      <div class="picker-list"></div><div class="dialog-actions"><button class="btn ghost" data-r>Cancelar</button></div></div>`;
    const list = $('.picker-list', ov);
    const draw = (q = '') => {
      const f = itens.filter((x) => !q || JSON.stringify(x).toLowerCase().includes(q.toLowerCase()));
      list.innerHTML = f.length ? f.map((x, i) => `<button class="picker-item" data-i="${itens.indexOf(x)}">${render(x)}</button>`).join('') : `<div class="muted pad">${esc(vazio)}</div>`;
    };
    draw();
    $('input', ov)?.addEventListener('input', (e) => draw(e.target.value));
    ov.addEventListener('click', async (e) => {
      const it = e.target.closest('[data-i]');
      if (it) { close(); res(itens[+it.dataset.i]); }
      else if (e.target.closest('[data-novo]')) { close(); res(await onNovo()); }
      else if (e.target.closest('[data-r]') || e.target === ov) { close(); res(null); }
    });
  });
}

// ---------- Menu de contexto ----------
export function menu(anchor, opcoes) {
  $$('.popmenu').forEach((m) => m.remove());
  const r = anchor.getBoundingClientRect();
  const m = h(`<div class="popmenu" role="menu">${opcoes.map((o, i) => o === '-' ? '<hr>' : `<button role="menuitem" data-i="${i}" class="${o.perigo ? 'danger' : ''}">${o.icon ? icon(o.icon, 18) : ''}${esc(o.label)}</button>`).join('')}</div>`);
  document.body.append(m);
  const mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(r.right - mw, innerWidth - mw - 8)) + 'px';
  m.style.top = (r.bottom + mh + 8 > innerHeight ? r.top - mh - 4 : r.bottom + 4) + 'px';
  const off = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', off); } };
  setTimeout(() => document.addEventListener('mousedown', off));
  m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    m.remove(); document.removeEventListener('mousedown', off);
    opcoes[+b.dataset.i].acao();
  });
}

// ---------- Gaveta de filtros ----------
export function gaveta({ titulo, corpo, onAplicar, onLimpar }) {
  const { ov, close } = overlay('ov-drawer');
  ov.innerHTML = `<aside class="drawer"><header><button class="icon-btn" data-x aria-label="Fechar">${icon('x')}</button><span>${esc(titulo)}</span></header>
    <div class="drawer-body">${corpo}</div>
    <footer><button class="btn outline" data-limpar>Limpar</button><button class="btn primary" data-aplicar>Aplicar</button></footer></aside>`;
  ov.addEventListener('click', (e) => {
    if (e.target.closest('[data-x]') || e.target === ov) close();
    if (e.target.closest('[data-aplicar]')) { onAplicar(ov); close(); }
    if (e.target.closest('[data-limpar]')) { onLimpar(); close(); }
  });
  return ov;
}

// ---------- Componentes HTML ----------
export const vazio = (txt = 'Nenhum resultado') => `<div class="empty">
  <svg class="empty-ill" width="120" height="96" viewBox="0 0 120 96" fill="none" aria-hidden="true"><rect class="e1" x="20" y="14" width="80" height="62" rx="10"/><rect class="e2" x="30" y="27" width="44" height="6" rx="3"/><rect class="e3" x="30" y="39" width="58" height="6" rx="3"/><rect class="e3" x="30" y="51" width="34" height="6" rx="3"/><circle class="e4" cx="84" cy="62" r="14" stroke-width="4"/><path class="e5" d="m94 72 10 10" stroke-width="5" stroke-linecap="round"/></svg>
  <p>${esc(txt)}</p></div>`;

export function input({ name, label, value = '', type = 'text', icon: ic, placeholder = '', attrs = '', cls = '' }) {
  return `<label class="field ${cls} ${ic ? 'has-ic' : ''}">${ic ? icon(ic, 18) : ''}<span>${esc(label)}</span>
    <input name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder || ' ')}" ${attrs}></label>`;
}
export function textarea({ name, label, value = '', rows = 3 }) {
  return `<label class="field"><span>${esc(label)}</span><textarea name="${name}" rows="${rows}" placeholder=" ">${esc(value)}</textarea></label>`;
}
export function select({ name, label, value = '', options, icon: ic }) {
  return `<label class="field ${ic ? 'has-ic' : ''} filled">${ic ? icon(ic, 18) : ''}<span>${esc(label)}</span><select name="${name}">${options.map((o) => {
    const v = typeof o === 'object' ? o.v : o, l = typeof o === 'object' ? o.l : o;
    return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`;
  }).join('')}</select></label>`;
}
export function toggle({ name, label, checked = false, icon: ic, sub = '' }) {
  return `<label class="row-toggle">${ic ? icon(ic, 20) : ''}<span class="grow">${sub ? `<small>${esc(sub)}</small>` : ''}${esc(label)}</span>
    <input type="checkbox" name="${name}" ${checked ? 'checked' : ''} class="switch"></label>`;
}
export const secao = (ic, titulo, sub = '') => `<div class="secao">${icon(ic, 20)}<div><b>${esc(titulo)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>`;

// Linha "expansível" com botão + (padrão dos formulários)
export function linhaMais({ key, ic, label, aberto = false, conteudo = '', resumo = '' }) {
  return `<div class="linha-mais ${aberto ? 'aberto' : ''}" data-linha="${key}">
    <div class="lm-head">${icon(ic, 20)}<span class="grow">${esc(label)}${resumo ? `<small class="lm-res">${resumo}</small>` : ''}</span>
      <button type="button" class="icon-btn lm-add" aria-label="Adicionar ${esc(label)}">${icon('plus', 20)}</button>
      <button type="button" class="icon-btn lm-del danger" aria-label="Remover ${esc(label)}">${icon('trash', 20)}</button></div>
    <div class="lm-body">${conteudo}</div></div>`;
}
export function ligarLinhas(root) {
  root.addEventListener('click', (e) => {
    const l = e.target.closest('.linha-mais'); if (!l) return;
    if (e.target.closest('.lm-add') || (e.target.closest('.lm-head') && !l.classList.contains('aberto') && !e.target.closest('.lm-del'))) {
      l.classList.add('aberto'); l.dispatchEvent(new CustomEvent('abrir', { bubbles: true }));
      $('input,textarea,select', $('.lm-body', l))?.focus();
    } else if (e.target.closest('.lm-del')) {
      l.classList.remove('aberto');
      $$('input:not([type=checkbox]),textarea', $('.lm-body', l)).forEach((i) => (i.value = ''));
      l.dispatchEvent(new CustomEvent('remover', { bubbles: true }));
      root.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}

// Lê os campos [name] de um contentor
export function lerForm(root) {
  const o = {};
  $$('[name]', root).forEach((el) => {
    if (el.closest('.linha-mais:not(.aberto)')) return;
    o[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  });
  return o;
}

// Tabela com paginação "Linhas por página"
export function tabela({ el, colunas, linhas, onClick, porPagina = 20, vazioTxt }) {
  let pag = 0, pp = porPagina;
  const draw = () => {
    if (!linhas.length) { el.innerHTML = vazio(vazioTxt) + pagHtml(0, 0, 0); return bind(); }
    const ini = pag * pp, fim = Math.min(linhas.length, ini + pp);
    const prim = colunas.findIndex((c) => c.t);
    const cel = (c, j, l) => {
      const v = String(c.v(l) ?? ''), txt = v.replace(/<[^>]*>/g, '').trim();
      const tipo = j === prim ? 'td-prim' : !c.t ? (/<button/.test(v) ? 'td-acao' : 'td-img') : !txt || txt === '—' ? 'td-vazio' : '';
      const pre = j === prim && /^\d+$/.test(txt) ? `<span class="td-pre">${esc(c.t)} </span>` : '';
      return `<td class="${c.cls || ''} ${tipo}" data-label="${esc(c.t)}">${pre}${v}</td>`;
    };
    el.innerHTML = `<div class="table-wrap"><table class="tbl"><thead><tr>${colunas.map((c) => `<th class="${c.cls || ''}" scope="col">${esc(c.t)}</th>`).join('')}</tr></thead>
      <tbody>${linhas.slice(ini, fim).map((l, i) => `<tr data-i="${ini + i}" tabindex="0">${colunas.map((c, j) => cel(c, j, l)).join('')}</tr>`).join('')}</tbody></table></div>` + pagHtml(ini + 1, fim, linhas.length);
    bind();
  };
  const pagHtml = (a, b, t) => `<div class="pager"><label>Linhas por página: <select>${[10, 20, 50, 100].map((n) => `<option ${n === pp ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <span>${t ? a : 0} - ${b} de ${t}</span><button class="icon-btn" data-p="-1" ${pag === 0 ? 'disabled' : ''}>${icon('left')}</button><button class="icon-btn" data-p="1" ${(pag + 1) * pp >= t ? 'disabled' : ''}>${icon('right')}</button></div>`;
  const bind = () => {
    $('.pager select', el).onchange = (e) => { pp = +e.target.value; pag = 0; draw(); };
    $$('[data-p]', el).forEach((b) => (b.onclick = () => { pag += +b.dataset.p; draw(); }));
    $$('tbody tr', el).forEach((tr) => {
      tr.onclick = (e) => onClick?.(linhas[+tr.dataset.i], e);
      tr.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(linhas[+tr.dataset.i], { target: tr.querySelector('.td-acao button') || tr }); } };
    });
  };
  draw();
}

// Leitura de ficheiro de imagem com redução de qualidade
export function lerImagem(file, maxLado = 1200, q = 0.8) {
  return new Promise((res) => {
    const fr = new FileReader();
    fr.onload = () => {
      if (!file.type.startsWith('image/')) return res(fr.result);
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, maxLado / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', q));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
export function escolherFicheiro(accept = 'image/*', multiple = false) {
  return new Promise((res) => {
    const i = h(`<input type="file" accept="${accept}" ${multiple ? 'multiple' : ''} hidden>`);
    i.onchange = () => res([...i.files]); document.body.append(i); i.click(); setTimeout(() => i.remove(), 60000);
  });
}
