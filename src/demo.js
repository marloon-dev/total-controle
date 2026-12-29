// Modo demonstração — SÓ em desenvolvimento (npm run dev, abrir com ?demo).
// Simula o login Google e o Drive dentro do navegador, para testar sem configurar o Google.
export const isDemo = () => import.meta.env.DEV && new URLSearchParams(location.search).has('demo');

const KEY = 'tc-demo-drive';
const ler = () => JSON.parse(localStorage.getItem(KEY) || '{}');
const gravar = (d) => localStorage.setItem(KEY, JSON.stringify(d));
const wait = (ms = 200) => new Promise((r) => setTimeout(r, ms));
const quem = () => new URLSearchParams(location.search).get('demo') || 'dono@exemplo.pt';

export const auth = {
  async signIn() { await wait(); const e = quem(); return { accessToken: 'demo', expiresAt: Date.now() + 3_600_000, user: { name: e === 'dono@exemplo.pt' ? 'Ana Ferreira' : 'Colega da Equipa', email: e, picture: '' } }; },
  async resume() { return this.signIn(); },
  async refresh() { return { accessToken: 'demo', expiresAt: Date.now() + 3_600_000 }; },
  async signOut() {},
};

const pub = (id, f) => ({ id, name: f.name, modifiedTime: f.modifiedTime, ownedByMe: f.owner === quem(), owners: [{ emailAddress: f.owner, displayName: f.owner }], capabilities: { canEdit: true, canShare: true }, shared: f.partilhas.length > 0 });
const acesso = (f) => f.owner === quem() || f.partilhas.includes(quem());
// Como no drive.file real: um ficheiro partilhado só aparece depois de escolhido no seletor.
const visivel = (f) => f.owner === quem() || (f.partilhas.includes(quem()) && (f.escolhidos || []).includes(quem()));

export const drive = {
  async listarNegocios() { await wait(); return Object.entries(ler()).filter(([, f]) => visivel(f)).map(([id, f]) => pub(id, f)); },
  async info(id) { await wait(); const f = ler()[id]; if (!f || !acesso(f)) throw Object.assign(new Error('Ficheiro não encontrado'), { status: 404 }); return pub(id, f); },
  async criarNegocio(nome, dados) { await wait(); const d = ler(); const id = 'demo-' + Date.now().toString(36); d[id] = { name: `${nome} — dados.json`, owner: quem(), partilhas: [], dados, modifiedTime: new Date().toISOString() }; gravar(d); return pub(id, d[id]); },
  async ler(id) { await wait(); const f = ler()[id]; if (!f || !acesso(f)) throw Object.assign(new Error('Ficheiro não encontrado'), { status: 404 }); return structuredClone(f.dados); },
  async gravar(id, dados) { await wait(300); const d = ler(); d[id].dados = dados; d[id].modifiedTime = new Date().toISOString(); gravar(d); },
  async permissoes(id) { const f = ler()[id]; return [{ id: 'o', emailAddress: f.owner, role: 'owner' }, ...f.partilhas.map((e, i) => ({ id: 'p' + i, emailAddress: e, role: 'writer' }))]; },
  async partilhar(id, email) { const d = ler(); if (!d[id].partilhas.includes(email)) d[id].partilhas.push(email); gravar(d); },
  async deixarDePartilhar(id, email) { const d = ler(); d[id].partilhas = d[id].partilhas.filter((e) => e !== email); gravar(d); },
  // No demo, "escolher no Drive" devolve o primeiro negócio partilhado com esta conta.
  async escolher() { await wait(); const d = ler(); const e = Object.entries(d).find(([, f]) => f.partilhas.includes(quem())); if (!e) return null; (e[1].escolhidos ||= []).push(quem()); gravar(d); return e[0]; },
};
