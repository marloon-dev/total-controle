// Imprimir e guardar em PDF os documentos (orçamento, OS, recibo, relatórios), em cada plataforma:
// navegador (impressão do iframe), Android/iOS (plugin de impressão e partilha) e computador (Tauri).
import { isNative, isTauri } from './platform.js';

const PAGE = { w: 210, h: 297, mx: 12, top: 12, bottom: 14 }; // mm
const PX_PER_MM = 96 / 25.4;
const SCALE = 2;

export const nomeFicheiro = (titulo) => `${String(titulo || 'documento').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'documento'}.pdf`;

/** Imprime o documento HTML completo. `iframe` é a pré-visualização já aberta (navegador). */
export async function imprimir(titulo, html, iframe) {
  if (isNative()) {
    const { Printer } = await import('@capgo/capacitor-printer');
    await Printer.printHtml({ name: titulo, html });
    return;
  }
  if (isTauri()) {
    // O WebView do computador não imprime iframes: o documento entra numa área só visível na impressão.
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const css = [...doc.querySelectorAll('style')].map((s) => s.textContent).join('\n');
    const pagina = (css.match(/@page\{[^}]*\}/) || [''])[0];
    let root = document.getElementById('print-root');
    if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.append(root); }
    root.innerHTML = `<style>${pagina}@media print{${css.replace(/@page\{[^}]*\}/, '').replace(/\bbody\b/g, '#print-root')}}</style>${doc.body.innerHTML}`;
    const { invoke } = await import('@tauri-apps/api/core');
    try { await invoke('print_page'); } finally { setTimeout(() => { root.innerHTML = ''; }, 1500); }
    return;
  }
  iframe.contentWindow.focus();
  iframe.contentWindow.print();
}

async function gerarPdf(titulo, html) {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas-pro')]);
  const largura = Math.round((PAGE.w - 2 * PAGE.mx) * PX_PER_MM);
  const fr = document.createElement('iframe');
  fr.setAttribute('aria-hidden', 'true');
  fr.style.cssText = `position:fixed;left:-10000px;top:0;width:${largura}px;height:1200px;border:0;background:#fff`;
  document.body.append(fr);
  try {
    await new Promise((r) => { fr.onload = r; fr.srcdoc = html; });
    const d = fr.contentDocument;
    d.body.style.padding = '0'; d.body.style.margin = '0';
    await Promise.all([...d.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
    if (d.fonts?.ready) await d.fonts.ready;

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({ title: titulo, creator: 'Total Controle' });
    const util = PAGE.h - PAGE.top - PAGE.bottom;
    let y = PAGE.top, primeiro = true;
    for (const el of [...d.body.children].filter((x) => x.offsetHeight > 0)) {
      const gap = primeiro ? 0 : parseFloat(fr.contentWindow.getComputedStyle(el).marginTop || '0') / PX_PER_MM;
      const c = await html2canvas(el, { scale: SCALE, backgroundColor: '#ffffff', logging: false, windowWidth: largura });
      const hMm = c.height / SCALE / PX_PER_MM, wMm = c.width / SCALE / PX_PER_MM;
      if (hMm <= util) {
        if (!primeiro && y + gap + hMm > PAGE.h - PAGE.bottom) { pdf.addPage(); y = PAGE.top; } else y += gap;
        pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', PAGE.mx, y, wMm, hMm, undefined, 'FAST');
        y += hMm;
      } else {
        if (!primeiro) { pdf.addPage(); y = PAGE.top; }
        const fatia = Math.floor(util * PX_PER_MM * SCALE);
        for (let top = 0; top < c.height; top += fatia) {
          const parte = document.createElement('canvas');
          parte.width = c.width; parte.height = Math.min(fatia, c.height - top);
          parte.getContext('2d').drawImage(c, 0, -top);
          if (top > 0) { pdf.addPage(); y = PAGE.top; }
          const mm = parte.height / SCALE / PX_PER_MM;
          pdf.addImage(parte.toDataURL('image/jpeg', 0.92), 'JPEG', PAGE.mx, y, wMm, mm, undefined, 'FAST');
          y += mm;
        }
      }
      primeiro = false;
    }
    const n = pdf.getNumberOfPages();
    if (n > 1) {
      pdf.setFontSize(7); pdf.setTextColor(130, 140, 150);
      for (let i = 1; i <= n; i++) { pdf.setPage(i); pdf.text(`${i} / ${n}`, PAGE.w - PAGE.mx, PAGE.h - 7, { align: 'right' }); }
    }
    return pdf;
  } finally {
    fr.remove();
  }
}

/** Gera o PDF e entrega-o conforme o aparelho. Devolve false se a pessoa cancelar. */
export async function guardarPdf(titulo, html) {
  const pdf = await gerarPdf(titulo, html);
  const nome = nomeFicheiro(titulo);
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke('save_pdf', new Uint8Array(pdf.output('arraybuffer')), { headers: { 'file-name': nome } });
  }
  if (isNative()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const { uri } = await Filesystem.writeFile({ path: nome, data: pdf.output('datauristring').split(',')[1], directory: Directory.Cache });
    try { await Share.share({ title: nome, files: [uri], dialogTitle: 'Enviar o PDF' }); }
    catch (e) { if (/cancel/i.test(String(e?.message || e))) return false; throw e; }
    return true;
  }
  const blob = pdf.output('blob');
  const file = typeof File === 'function' ? new File([blob], nome, { type: 'application/pdf' }) : null;
  if (matchMedia('(pointer: coarse)').matches && file && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: nome }); return true; }
    catch (e) { if (e?.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
