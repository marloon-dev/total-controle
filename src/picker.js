// Seletor de ficheiros do Google Drive (Google Picker): a pessoa escolhe o ficheiro de dados
// que o dono do negócio partilhou com ela. Com o escopo drive.file, é este gesto que dá à app
// acesso a um ficheiro criado por outra conta.
import { GOOGLE } from './config.js';
import { getAccessToken } from './auth/index.js';

let pronto;
function carregar() {
  pronto ||= new Promise((resolve, reject) => {
    const fim = () => window.gapi.load('picker', { callback: resolve, onerror: () => reject(new Error('Não foi possível abrir o seletor do Google Drive.')) });
    if (window.gapi) return fim();
    const s = document.createElement('script');
    s.src = 'https://apis.google.com/js/api.js';
    s.onload = fim;
    s.onerror = () => { pronto = null; reject(new Error('Sem ligação ao Google Drive.')); };
    document.head.append(s);
  });
  return pronto;
}

/** Abre o seletor e devolve o id do ficheiro escolhido (ou null se fechar). */
export async function escolherFicheiro() {
  if (import.meta.env.DEV) {
    const demo = await import('./demo.js');
    if (demo.isDemo()) return demo.drive.escolher();
  }
  if (!GOOGLE.apiKey || !GOOGLE.appId) throw new Error('O seletor do Google Drive ainda não está configurado.');
  const [token] = await Promise.all([getAccessToken(), carregar()]);
  const p = window.google.picker;
  return new Promise((resolve) => {
    const vista = new p.DocsView(p.ViewId.DOCS).setMimeTypes('application/json').setOwnedByMe(false).setQuery('Total Controle');
    const picker = new p.PickerBuilder()
      .setLocale('pt-PT')
      .setTitle('Escolha os dados do negócio partilhados consigo')
      .setAppId(GOOGLE.appId)
      .setDeveloperKey(GOOGLE.apiKey)
      .setOAuthToken(token)
      .addView(vista)
      .addView(new p.DocsView(p.ViewId.DOCS).setMimeTypes('application/json'))
      .setCallback((d) => {
        if (d[p.Response.ACTION] === p.Action.PICKED) resolve(d[p.Response.DOCUMENTS]?.[0]?.[p.Document.ID] || null);
        else if (d[p.Response.ACTION] === p.Action.CANCEL) resolve(null);
      })
      .build();
    picker.setVisible(true);
  });
}
