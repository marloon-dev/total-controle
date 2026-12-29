import { db } from '../db.js';
import { icon } from '../icons.js';
import { $, confirmar, toast } from '../ui.js';

export function render(el) {
  el.innerHTML = `    <section class="card list-card">
      <a class="list-row" href="mailto:?subject=Total%20Controle%20-%20Suporte">${icon('chat', 22)}<div class="grow"><b>Contactar o suporte</b><small>Tire dúvidas, resolva problemas, faça consultas e envie sugestões para a app.</small></div>${icon('right')}</a>
      <button class="list-row" id="cache">${icon('refresh', 22)}<div class="grow"><b>Limpar cache de dados</b><small>Limpa a cache da app e reinicia-a. Os seus registos não são apagados.</small></div>${icon('right')}</button>
      <button class="list-row" id="exp">${icon('download', 22)}<div class="grow"><b>Fazer cópia de segurança</b><small>Descarrega um ficheiro com todos os seus dados.</small></div>${icon('right')}</button>
      <button class="list-row" id="imp">${icon('upload', 22)}<div class="grow"><b>Restaurar cópia de segurança</b><small>Substitui os dados atuais pelos de um ficheiro de cópia.</small></div>${icon('right')}</button>
    </section>`;
  $('#cache', el).onclick = async () => {
    if (!(await confirmar('A app vai reiniciar. Continuar?'))) return;
    if ('caches' in window) for (const k of await caches.keys()) await caches.delete(k);
    (await navigator.serviceWorker?.getRegistrations?.())?.forEach((r) => r.unregister());
    location.reload();
  };
  $('#exp', el).onclick = () => exportar();
  $('#imp', el).onclick = () => importar();
}

export function exportar() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([db.exportar()], { type: 'application/json' }));
  a.download = `total-controle-copia-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  toast('Cópia de segurança descarregada');
}
export function importar() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json';
  i.onchange = async () => {
    const f = i.files[0]; if (!f) return;
    if (!(await confirmar('Os dados atuais serão substituídos pelos da cópia. Continuar?', { ok: 'Restaurar', perigo: true }))) return;
    try { db.importar(await f.text()); toast('Cópia restaurada'); setTimeout(() => location.reload(), 600); }
    catch { toast('Ficheiro inválido.', 'erro'); }
  };
  i.click();
}
