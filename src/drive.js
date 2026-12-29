// Google Drive como base de dados: todos os dados do negócio ficam num ficheiro JSON
// ("Total Controle — dados.json") dentro da pasta "Total Controle" no Drive do dono.
// Com o escopo drive.file, a app só vê os ficheiros que criou ou que a pessoa escolheu no seletor.
import { getAccessToken } from './auth/index.js';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const PASTA = 'Total Controle';
const PASTA_MIME = 'application/vnd.google-apps.folder';
const APP = 'totalcontrole';

let demo = null;
if (import.meta.env?.DEV) {
  const m = await import('./demo.js');
  if (m.isDemo()) demo = m.drive;
}

async function call(url, options = {}, retry = true) {
  const token = await getAccessToken();
  const res = await fetch(url, { ...options, headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` } });
  if (res.status === 401 && retry) {
    await getAccessToken({ force: true });
    return call(url, options, false);
  }
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json())?.error?.message || ''; } catch { /* sem corpo */ }
    const error = new Error(detail || `Erro ${res.status} no Google Drive`);
    error.status = res.status;
    throw error;
  }
  return res.status === 204 ? null : res;
}
const q = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const CAMPOS = 'id,name,modifiedTime,ownedByMe,owners(displayName,emailAddress),capabilities(canEdit,canShare),shared';

async function pasta() {
  const query = `mimeType='${PASTA_MIME}' and appProperties has { key='${APP}' and value='pasta' } and trashed=false`;
  const res = await call(`${API}/files?${new URLSearchParams({ q: query, fields: 'files(id)', pageSize: '1', spaces: 'drive' })}`);
  const { files } = await res.json();
  if (files?.length) return files[0].id;
  const r = await call(`${API}/files?fields=id`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: PASTA, mimeType: PASTA_MIME, appProperties: { [APP]: 'pasta' } }),
  });
  return (await r.json()).id;
}

/** Ficheiros de dados que esta conta consegue abrir: os seus e os partilhados que já escolheu. */
export async function listarNegocios() {
  if (demo) return demo.listarNegocios();
  const query = `appProperties has { key='${APP}' and value='dados' } and trashed=false`;
  const res = await call(`${API}/files?${new URLSearchParams({ q: query, fields: `files(${CAMPOS})`, pageSize: '50', spaces: 'drive', orderBy: 'modifiedTime desc' })}`);
  return (await res.json()).files || [];
}

export async function info(id) {
  if (demo) return demo.info(id);
  return (await call(`${API}/files/${encodeURIComponent(id)}?fields=${encodeURIComponent(CAMPOS + ',trashed,appProperties')}`)).json();
}

/** Cria o ficheiro de dados de um negócio novo. */
export async function criarNegocio(nome, dados) {
  if (demo) return demo.criarNegocio(nome, dados);
  const parent = await pasta();
  const meta = {
    name: `${nome || 'Total Controle'} — dados.json`, mimeType: 'application/json', parents: [parent],
    description: 'Dados do Total Controle. Não edite este ficheiro à mão.', appProperties: { [APP]: 'dados' },
  };
  const id = await multipart(`${UPLOAD}/files?uploadType=multipart&fields=id`, 'POST', meta, dados);
  return info(id);
}

export async function ler(id) {
  if (demo) return demo.ler(id);
  const res = await call(`${API}/files/${encodeURIComponent(id)}?alt=media`, { cache: 'no-store' });
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

export async function gravar(id, dados) {
  if (demo) return demo.gravar(id, dados);
  await call(`${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=media&fields=id`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados),
  });
}

async function multipart(url, method, meta, dados) {
  const b = 'tc' + Math.random().toString(36).slice(2);
  const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`
    + `--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(dados)}\r\n--${b}--`;
  const res = await call(url, { method, headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body });
  return (await res.json()).id;
}

// ---- Partilha com a equipa ----
export async function permissoes(id) {
  if (demo) return demo.permissoes(id);
  const res = await call(`${API}/files/${encodeURIComponent(id)}/permissions?fields=permissions(id,emailAddress,role,type,displayName)`);
  return (await res.json()).permissions || [];
}

export async function partilhar(id, email, mensagem) {
  if (demo) return demo.partilhar(id, email);
  const ps = await permissoes(id);
  if (ps.some((p) => p.emailAddress?.toLowerCase() === email.toLowerCase())) return;
  await call(`${API}/files/${encodeURIComponent(id)}/permissions?${new URLSearchParams({ sendNotificationEmail: 'true', emailMessage: mensagem || '' })}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'user', role: 'writer', emailAddress: email }),
  });
}

export async function deixarDePartilhar(id, email) {
  if (demo) return demo.deixarDePartilhar(id, email);
  const p = (await permissoes(id)).find((x) => x.emailAddress?.toLowerCase() === email.toLowerCase() && x.role !== 'owner');
  if (p) await call(`${API}/files/${encodeURIComponent(id)}/permissions/${p.id}`, { method: 'DELETE' });
}
