// Documentos (pré-visualização, impressão e PDF): orçamento, OS, recibo, lista e relatórios
import { db } from './db.js';
import { icon, LOGO } from './icons.js';
import { h, toast } from './ui.js';
import { imprimir, guardarPdf } from './imprimir.js';
import { esc, money, num, date, nifMask, today } from './fmt.js';
import { totaisPedido } from './comum.js';

const TITULOS = { orcamento: 'Orçamento', os: 'Ordem de serviço', recibo: 'Recibo', lista: 'Lista de produtos' };

export function previsualizar(titulo, html) {
  const ov = h(`<div class="overlay center in doc-prev"><div class="doc-box">
    <header><b class="grow">${esc(titulo)}</b>
      <button class="btn ghost" data-pdf>${icon('download', 18)} <span>Guardar PDF</span></button>
      <button class="btn primary" data-print>${icon('print', 18)} <span>Imprimir</span></button>
      <button class="icon-btn" data-x aria-label="Fechar">${icon('x')}</button></header>
    <iframe title="${esc(titulo)}"></iframe></div></div>`);
  document.body.append(ov);
  const fr = ov.querySelector('iframe');
  fr.srcdoc = html;
  const fechar = () => { ov.remove(); removeEventListener('keydown', k); };
  const ocupado = async (btn, fn) => {
    btn.disabled = true;
    try { await fn(); } catch (e) { toast(`Não foi possível concluir: ${e?.message || e}`, 'erro'); } finally { btn.disabled = false; }
  };
  ov.addEventListener('click', (e) => {
    if (e.target.closest('[data-x]') || e.target === ov) return fechar();
    const p = e.target.closest('[data-print]'), d = e.target.closest('[data-pdf]');
    if (p) ocupado(p, () => imprimir(titulo, html, fr));
    if (d) ocupado(d, async () => { if (await guardarPdf(titulo, html)) toast('PDF pronto'); });
  });
  const k = (e) => { if (e.key === 'Escape') fechar(); };
  addEventListener('keydown', k);
}

function base(titulo, corpo) {
  const P = db.settings.pdf, cor = P.corDestaque || '#0b3a66';
  const fonte = { sans: 'Helvetica, Arial, sans-serif', serif: 'Georgia, "Times New Roman", serif', mono: 'Menlo, Consolas, monospace' }[P.fonte] || 'Helvetica, Arial, sans-serif';
  const pf = db.settings.perfil;
  return `<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>
    @page{size:A4;margin:14mm}
    *{box-sizing:border-box} body{font-family:${fonte};color:#222;font-size:11.5px;margin:0;padding:18px}
    .hd{display:flex;gap:16px;align-items:center;border-bottom:3px solid ${cor};padding-bottom:12px;margin-bottom:14px}
    .hd img{max-height:64px;max-width:160px;object-fit:contain} .emp{flex:1} .emp b{font-size:16px;color:${cor}} .emp div{color:#555}
    .tit{text-align:right} .tit h1{margin:0;font-size:20px;color:${cor};text-transform:uppercase;letter-spacing:.5px} .tit div{color:#555}
    h3{font-size:12px;text-transform:uppercase;color:${cor};margin:16px 0 6px;letter-spacing:.4px}
    .box{border:1px solid #dde3ea;border-radius:6px;padding:8px 10px} .g{display:grid;grid-template-columns:repeat(${P.colunasCampos || 2},1fr);gap:4px 16px}
    table{width:100%;border-collapse:collapse} th{background:${cor};color:#fff;text-align:left;padding:6px;font-size:11px} td{padding:6px;border-bottom:1px solid #eee;vertical-align:top}
    .r{text-align:right} .tot{width:280px;margin-left:auto;margin-top:8px} .tot td{border:0;padding:3px 6px} .tot .big td{font-size:15px;font-weight:bold;color:${cor};border-top:2px solid ${cor}}
    .imgs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px} .imgs figure{margin:0} .imgs img{width:100%;height:140px;object-fit:cover;border-radius:4px} figcaption{font-size:10px;color:#555}
    .ass{display:flex;gap:40px;margin-top:50px} .ass div{flex:1;border-top:1px solid #333;text-align:center;padding-top:4px;font-size:10.5px}
    .ass img{max-height:50px;display:block;margin:0 auto -4px}
    .pre{white-space:pre-wrap} .muted{color:#777} .foot{margin-top:24px;text-align:center;color:#888;font-size:9.5px}
    .thumb{width:36px;height:36px;object-fit:cover;border-radius:3px;margin-right:6px;vertical-align:middle}
    .rec{font-size:13px;line-height:1.7;border:1px solid #dde3ea;border-radius:6px;padding:14px}
  </style></head><body>
  <div class="hd">${pf.logo ? `<img src="${pf.logo}" alt="">` : LOGO(54)}
    <div class="emp"><b>${esc(pf.empresa || pf.nome || 'A minha empresa')}</b>
      <div>${[pf.nif && 'NIF ' + nifMask(pf.nif), pf.telefone, pf.email].filter(Boolean).map(esc).join(' · ')}</div>
      <div>${esc([pf.morada, [pf.codigoPostal, pf.localidade].filter(Boolean).join(' ')].filter(Boolean).join(', '))}</div></div>
    <div class="tit">${titulo}</div></div>
  ${corpo}
  <div class="foot">Documento emitido no Total Controle · Este documento não serve de fatura.</div>
  </body></html>`;
}

function blocoCliente(c, completo = true) {
  if (!c) return '';
  const P = db.settings.pdf;
  const mor = [c.morada, c.numero && 'nº ' + c.numero, c.andar, c.freguesia, [c.codigoPostal, c.localidade].filter(Boolean).join(' '), c.distrito].filter(Boolean).join(', ');
  return `<h3>Cliente</h3><div class="box"><b>${esc(c.nome)}</b>${c.nif ? ` · NIF ${esc(nifMask(c.nif, P.ocultarNif))}` : ''}
    ${completo ? `<div>${esc([c.telefone1, c.telefone2, c.email].filter(Boolean).join(' · '))}</div>${mor ? `<div>${esc(mor)}</div>` : ''}` : ''}</div>`;
}

function tabelaItens(titulo, itens, comValor, produtos) {
  if (!itens?.length) return '';
  const P = db.settings.pdf;
  const imgDe = (i) => produtos && P.imagensProdutos && i.refId ? db.get('produtos', i.refId)?.foto : '';
  return `<h3>${titulo}</h3><table><thead><tr>${P.exibirCodigos && produtos ? '<th>Cód.</th>' : ''}<th>Descrição</th><th class="r">Qtd.</th>${comValor ? '<th class="r">Preço unit.</th><th class="r">IVA</th><th class="r">Total</th>' : ''}</tr></thead><tbody>
    ${itens.map((i) => { const im = imgDe(i); return `<tr>${P.exibirCodigos && produtos ? `<td>${esc(i.codigo || '')}</td>` : ''}<td>${im ? `<img class="thumb" src="${im}" alt="">` : ''}${esc(i.descricao)}</td><td class="r">${num(i.qtd).replace(/,00$/, '')}</td>
      ${comValor ? `<td class="r">${money(i.preco)}</td><td class="r">${i.iva ? i.iva + ' %' : 'Isento'}</td><td class="r">${money(i.qtd * i.preco)}</td>` : ''}</tr>`; }).join('')}
    </tbody></table>${comValor && P.subtotalDetalhado && P.ondeSubtotal === 'tabela' ? `<div class="r muted">Subtotal ${titulo.toLowerCase()}: ${money(itens.reduce((s, i) => s + i.qtd * i.preco, 0))}</div>` : ''}`;
}

function totais(p) {
  const t = totaisPedido(p), P = db.settings.pdf;
  return `<table class="tot">
    ${P.subtotalDetalhado && t.subServ ? `<tr><td>Serviços</td><td class="r">${money(t.subServ)}</td></tr>` : ''}
    ${P.subtotalDetalhado && t.subProd ? `<tr><td>Produtos</td><td class="r">${money(t.subProd)}</td></tr>` : ''}
    <tr><td>Subtotal (s/ IVA)</td><td class="r">${money(t.bruto)}</td></tr>
    ${t.desc ? `<tr><td>Desconto${p.desconto?.tipo === 'pct' ? ` (${num(p.desconto.valor)} %)` : ''}</td><td class="r">- ${money(t.desc)}</td></tr>` : ''}
    <tr><td>IVA</td><td class="r">${money(t.iva)}</td></tr>
    ${t.desloc ? `<tr><td>${esc(P.deslocamentoTitulo || 'Deslocação')}</td><td class="r">${money(t.desloc)}</td></tr>` : ''}
    <tr class="big"><td>Total</td><td class="r">${money(t.total)}</td></tr></table>`;
}

export function gerar(tipo, p) {
  const S = db.settings, P = S.pdf;
  const c = db.get('clientes', p.clienteId);
  const comValor = tipo === 'orcamento' || tipo === 'recibo' || ((tipo === 'os' || tipo === 'lista') && P.valorNaOS);
  const titulo = `<h1>${TITULOS[tipo]}</h1><div>Nº ${esc(p.numero)} · ${date(tipo === 'recibo' ? today() : p.data)}</div>`;
  const campos = S.camposPersonalizados.filter((x) => p.campos?.[x.id]).map((x) => `<div><span class="muted">${esc(x.nome)}:</span> ${esc(x.tipo === 'data' ? date(p.campos[x.id]) : p.campos[x.id])}</div>`).join('');
  const t = totaisPedido(p);
  let corpo = blocoCliente(c, tipo !== 'recibo' || P.dadosCompletosCliente);
  if (p.referencia) corpo += `<p><span class="muted">Referência:</span> ${esc(p.referencia)}</p>`;
  if (campos) corpo += `<h3>Informações</h3><div class="box g">${campos}</div>`;

  if (tipo === 'recibo') {
    corpo += `<h3>Recibo</h3><div class="rec">Recebemos de <b>${esc(c?.nome || '__________________')}</b>${c?.nif ? `, NIF ${esc(nifMask(c.nif, P.ocultarNif))},` : ''} a quantia de <b>${money(t.total)}</b> (${esc(extenso(t.total))}), referente ao pedido nº ${esc(p.numero)}${p.referencia ? ` — ${esc(p.referencia)}` : ''}${p.formaPagamento ? `, pago por ${esc(p.formaPagamento)}` : ''}.</div>`;
    corpo += tabelaItens('Serviços', p.servicos, true) + tabelaItens('Produtos', p.produtos, true, true) + totais(p);
    if (P.agradecimento) corpo += `<p style="text-align:center;margin-top:18px"><i>${esc(P.agradecimento)}</i></p>`;
  } else if (tipo === 'lista') {
    corpo += tabelaItens('Produtos', p.produtos, comValor, true);
  } else {
    corpo += tabelaItens('Serviços', p.servicos, comValor) + tabelaItens('Produtos', p.produtos, comValor, true);
    if (comValor) corpo += totais(p);
    const pag = [p.formaPagamento && `<div><span class="muted">Forma de pagamento:</span> ${esc(p.formaPagamento)}</div>`, p.condicaoPagamento && `<div><span class="muted">Condições:</span> ${esc(p.condicaoPagamento)}</div>`].filter(Boolean).join('');
    if (pag && comValor) corpo += `<h3>Pagamento</h3><div class="box">${pag}</div>`;
    if (p.qr && comValor) {
      const q = S.qrPagamento;
      corpo += `<div class="box" style="margin-top:6px">${q.iban ? `<div><span class="muted">IBAN:</span> <b>${esc(q.iban)}</b></div>` : ''}${q.mbway ? `<div><span class="muted">MB WAY:</span> <b>${esc(q.mbway)}</b></div>` : ''}${q.link ? `<div><span class="muted">Pagar online:</span> ${esc(q.link)}</div>` : ''}</div>`;
    }
    if (p.garantia) corpo += `<h3>Garantia</h3><div class="box">${esc(p.garantia)}${P.termoGarantia ? `<div class="pre muted" style="margin-top:6px">${esc(P.termoGarantia)}</div>` : ''}</div>`;
    if (p.clausulas) corpo += `<h3>Cláusulas contratuais</h3><div class="box pre">${esc(p.clausulas)}</div>`;
  }
  if (P.exibirImagens && p.imagens?.length && tipo !== 'lista') corpo += `<h3>Imagens</h3><div class="imgs">${p.imagens.map((i) => `<figure><img src="${i.src}" alt=""><figcaption>${esc(i.legenda || '')}</figcaption></figure>`).join('')}</div>`;
  if (p.info) corpo += `<h3>Informações adicionais</h3><div class="pre">${esc(p.info)}</div>`;
  if (P.campoAssinatura) {
    const pf = S.perfil;
    corpo += `<div class="ass"><div>${P.exibirAssinatura && pf.assinatura ? `<img src="${pf.assinatura}" alt="">` : ''}${esc(pf.empresa || pf.nome || 'Prestador')}</div><div>${esc(c?.nome || 'Cliente')}</div></div>`;
  }
  previsualizar(`${TITULOS[tipo]} nº ${p.numero}`, base(titulo, corpo));
}

export function relatorioPedidos(lista, a, b) {
  const S = db.settings;
  const linhas = lista.sort((x, y) => x.data.localeCompare(y.data)).map((p) => {
    const s = S.status.find((x) => x.id === p.status);
    return `<tr><td>${esc(p.numero)}</td><td>${date(p.data)}</td><td>${esc(db.get('clientes', p.clienteId)?.nome || '')}</td><td>${esc(s?.nome || '')}</td><td class="r">${money(totaisPedido(p).total)}</td></tr>`;
  }).join('');
  const porStatus = S.status.map((s) => { const l = lista.filter((p) => p.status === s.id); return l.length ? `<tr><td>${esc(s.nome)}</td><td class="r">${l.length}</td><td class="r">${money(l.reduce((t, p) => t + totaisPedido(p).total, 0))}</td></tr>` : ''; }).join('');
  const corpo = `<h3>Resumo por estado</h3><table><thead><tr><th>Estado</th><th class="r">Pedidos</th><th class="r">Total</th></tr></thead><tbody>${porStatus || '<tr><td colspan="3" class="muted">Sem pedidos no período</td></tr>'}</tbody></table>
    <h3>Pedidos</h3><table><thead><tr><th>Nº</th><th>Data</th><th>Cliente</th><th>Estado</th><th class="r">Total</th></tr></thead><tbody>${linhas}</tbody></table>
    <table class="tot"><tr class="big"><td>Total</td><td class="r">${money(lista.reduce((t, p) => t + totaisPedido(p).total, 0))}</td></tr></table>`;
  previsualizar('Relatório de pedidos', base(`<h1>Relatório de pedidos</h1><div>${date(a)} a ${date(b)}</div>`, corpo));
}

export function relatorioLancamentos(tipo, lista, a, b) {
  const rec = tipo === 'receitas';
  const corpo = `<table><thead><tr><th>Vencimento</th><th>Referência</th><th>${rec ? 'Cliente' : 'Categoria'}</th><th>Estado</th><th class="r">Valor</th></tr></thead><tbody>
    ${lista.map((l) => `<tr><td>${date(l.vencimento)}</td><td>${esc(l.referencia || l.descricao || '')}</td><td>${esc(rec ? db.get('clientes', l.clienteId)?.nome || '' : l.categoria || '')}</td><td>${l.pago ? (rec ? 'Recebida' : 'Paga') : 'Pendente'}</td><td class="r">${money(l.valor)}</td></tr>`).join('')}
    </tbody></table><table class="tot"><tr><td>${rec ? 'Recebido' : 'Pago'}</td><td class="r">${money(lista.filter((l) => l.pago).reduce((s, l) => s + l.valor, 0))}</td></tr>
    <tr><td>Pendente</td><td class="r">${money(lista.filter((l) => !l.pago).reduce((s, l) => s + l.valor, 0))}</td></tr>
    <tr class="big"><td>Total</td><td class="r">${money(lista.reduce((s, l) => s + l.valor, 0))}</td></tr></table>`;
  previsualizar(`Relatório de ${tipo}`, base(`<h1>Relatório de ${tipo}</h1><div>${date(a)} a ${date(b)}</div>`, corpo));
}

// Relatório de fecho de caixa
export function relatorioCaixa(c) {
  const hora = (iso) => (iso ? new Date(iso).toTimeString().slice(0, 5) : '');
  const conta = db.settings.contas.find((x) => x.id === c.conta)?.nome || '';
  const fechado = c.estado === 'fechado', dif = c.diferenca || 0;
  const linhas = c.linhas || [];
  const den = (v) => (v >= 1 ? `${v} €` : `${Math.round(v * 100)} cênt.`);
  const cont = c.contagem ? Object.entries(c.contagem).sort((a, b) => b[0] - a[0]) : [];
  const nomes = { abertura: 'Abertura', receita: 'Recebimento', despesa: 'Pagamento', reforco: 'Reforço', sangria: 'Sangria' };
  const corpo = `
    <h3>Resumo</h3>
    <table class="tot" style="width:100%;margin:0"><tr><td>Fundo de troco (abertura${c.abertoPor ? ' por ' + esc(c.abertoPor) : ''}, ${hora(c.abertoEm)})</td><td class="r">${money(c.fundo)}</td></tr>
      <tr><td>Recebimentos em caixa</td><td class="r">+ ${money(c.entradas)}</td></tr><tr><td>Pagamentos em caixa</td><td class="r">− ${money(c.saidas)}</td></tr>
      <tr><td>Reforços</td><td class="r">+ ${money(c.reforcos)}</td></tr><tr><td>Sangrias</td><td class="r">− ${money(c.sangrias)}</td></tr>
      <tr class="big"><td>Saldo esperado</td><td class="r">${money(c.esperado)}</td></tr>
      ${fechado ? `<tr><td>Contado no fecho (${hora(c.fechadoEm)}${c.fechadoPor ? ', ' + esc(c.fechadoPor) : ''})</td><td class="r"><b>${money(c.contado)}</b></td></tr>
      <tr><td>Diferença</td><td class="r"><b>${Math.abs(dif) < 0.005 ? 'Certo' : (dif < 0 ? 'Falta ' : 'Sobra ') + money(Math.abs(dif))}</b></td></tr>
      <tr><td>Fica em caixa para o próximo dia</td><td class="r">${money(c.fundoSeguinte)}</td></tr>
      <tr><td>A depositar / guardar</td><td class="r">${money(c.contado - c.fundoSeguinte)}</td></tr>` : '<tr><td colspan="2"><b>Caixa ainda aberto — valores provisórios.</b></td></tr>'}</table>
    ${cont.length ? `<h3>Contagem</h3><table><thead><tr><th>Notas / moedas</th><th class="r">Quantidade</th><th class="r">Total</th></tr></thead><tbody>
      ${cont.map(([v, q]) => `<tr><td>${den(+v)}</td><td class="r">${q}</td><td class="r">${money(q * v)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${linhas.length ? `<h3>Movimentos</h3><table><thead><tr><th>Hora</th><th>Tipo</th><th>Descrição</th><th class="r">Valor</th></tr></thead><tbody>
      ${linhas.map((m) => `<tr><td>${esc(m.hora || '')}</td><td>${nomes[m.tipo] || ''}</td><td>${esc(m.desc)}</td><td class="r">${m.valor < 0 ? '− ' : ''}${money(Math.abs(m.valor))}</td></tr>`).join('')}</tbody></table>` : ''}
    ${c.obs ? `<h3>Observações</h3><div class="box pre">${esc(c.obs)}</div>` : ''}
    ${(c.historico || []).length ? `<p class="muted">Este caixa foi reaberto ${c.historico.length} ${c.historico.length === 1 ? 'vez' : 'vezes'} (${c.historico.map((h) => `${date(h.reabertoEm.slice(0, 10))} ${hora(h.reabertoEm)}${h.reabertoPor ? ' por ' + esc(h.reabertoPor) : ''}`).join('; ')}).</p>` : ''}
    <div class="ass"><div>Operador de caixa</div><div>Responsável</div></div>`;
  previsualizar(`Fecho de caixa ${date(c.data)}`, base(`<h1>Fecho de caixa</h1><div>${date(c.data)}${conta ? ' · ' + esc(conta) : ''}</div>`, corpo));
}

// Valor por extenso (pt-PT)
const U = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezasseis', 'dezassete', 'dezoito', 'dezanove'];
const D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
function ate999(n) {
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100), r = n % 100, p = [];
  if (c) p.push(C[c]);
  if (r) p.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : ''));
  return p.join(' e ');
}
function inteiro(n) {
  if (n === 0) return 'zero';
  const grupos = [[1e9, 'mil milhões', 'mil milhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil']];
  const partes = [];
  for (const [v, s, pl] of grupos) {
    const q = Math.floor(n / v); n %= v;
    if (q) partes.push(v === 1e3 && q === 1 ? 'mil' : `${ate999(q)} ${q === 1 ? s : pl}`);
  }
  if (n) partes.push(ate999(n));
  if (partes.length > 1) { const ult = partes.pop(); return partes.join(', ') + (n && (n < 100 || n % 100 === 0) ? ' e ' : ' ') + ult; }
  return partes[0];
}
export function extenso(v) {
  v = Math.round((+v || 0) * 100);
  const e = Math.floor(v / 100), c = v % 100;
  const pe = e ? `${inteiro(e)} ${e === 1 ? 'euro' : 'euros'}` : '';
  const pc = c ? `${inteiro(c)} ${c === 1 ? 'cêntimo' : 'cêntimos'}` : '';
  return [pe, pc].filter(Boolean).join(' e ') || 'zero euros';
}
