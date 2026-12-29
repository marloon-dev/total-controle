// Sincronização entre a cópia do dispositivo e o ficheiro no Google Drive.
// - Cada alteração fica logo guardada no dispositivo e sobe para o Drive ~1,5 s depois.
// - De minuto a minuto (e ao voltar à app ou à internet) traz o que a equipa alterou.
// - Sem internet, tudo continua a funcionar; o que ficou pendente sobe quando a ligação volta.
import { db, COLLECTIONS, normalizar, semLocais } from './db.js';
import { juntar, iguais } from './juntar.js';
import * as drive from './drive.js';

const CHAVE_FICHEIRO = (email) => `tc:ficheiro:${email}`;
const CHAVE_PENDENTE = (id) => `tc:pendente:${id}`;

let ficheiro = null;   // { id, name, ownedByMe, owners, capabilities }
let estado = 'parado'; // parado | sincronizando | ok | offline | erro
let erro = '';
let ultimo = null;
let correndo = null, outraVez = false, temporizador = 0, intervalo = 0;
const ouvintes = new Set();

const avisar = () => ouvintes.forEach((fn) => fn({ estado, erro, ultimo, ficheiro }));
export const onEstado = (fn) => { ouvintes.add(fn); fn({ estado, erro, ultimo, ficheiro }); return () => ouvintes.delete(fn); };
export const ficheiroAtual = () => ficheiro;
export const souDono = () => !!ficheiro?.ownedByMe;

function marcarPendente(v) {
  if (!ficheiro) return;
  if (v) localStorage.setItem(CHAVE_PENDENTE(ficheiro.id), '1');
  else localStorage.removeItem(CHAVE_PENDENTE(ficheiro.id));
}
const pendente = () => !!ficheiro && localStorage.getItem(CHAVE_PENDENTE(ficheiro.id)) === '1';

db.onLocal(() => {
  if (!ficheiro) return;
  marcarPendente(true);
  clearTimeout(temporizador);
  temporizador = setTimeout(() => sincronizar(), 1500);
});

/**
 * Escolhe o ficheiro de dados desta conta.
 * Devolve 'ok' (já aberto), 'escolher' (há mais de um: { opcoes }) ou 'novo' (ainda não há dados).
 */
export async function iniciar(email) {
  const guardado = localStorage.getItem(CHAVE_FICHEIRO(email));
  if (guardado) {
    try {
      const f = await drive.info(guardado);
      if (f && !f.trashed) { await abrir(f, email); return { r: 'ok' }; }
    } catch (e) {
      // Sem internet: abre a cópia do dispositivo e sincroniza quando a ligação voltar.
      if (semRede(e)) { await abrir({ id: guardado, name: '', ownedByMe: localStorage.getItem(`tc:dono:${guardado}`) === '1' }, email, { offline: true }); return { r: 'ok' }; }
    }
    localStorage.removeItem(CHAVE_FICHEIRO(email));
  }
  const opcoes = await drive.listarNegocios();
  if (opcoes.length === 1) { await abrir(opcoes[0], email); return { r: 'ok' }; }
  if (opcoes.length > 1) return { r: 'escolher', opcoes };
  return { r: 'novo' };
}

export async function abrir(f, email, { offline = false } = {}) {
  parar();
  ficheiro = f;
  localStorage.setItem(CHAVE_FICHEIRO(email), f.id);
  localStorage.setItem(`tc:dono:${f.id}`, f.ownedByMe ? '1' : '0');
  db.abrir(f.id);
  avisar();
  if (!offline) await sincronizar();
  else { estado = 'offline'; avisar(); }
  intervalo = setInterval(() => sincronizar(), 60_000);
  addEventListener('online', aoVoltar);
  document.addEventListener('visibilitychange', aoVoltar);
}

/** Cria o ficheiro de um negócio novo com os dados que estão no dispositivo (ou vazio). */
export async function criar(email, nomeNegocio, dadosIniciais) {
  const dados = semLocais(normalizar(dadosIniciais || db.partilhado()));
  const f = await drive.criarNegocio(nomeNegocio, dados);
  await abrir(f, email);
  return f;
}

function aoVoltar() { if (document.visibilityState !== 'hidden') sincronizar(); }

export function parar() {
  clearInterval(intervalo); clearTimeout(temporizador);
  removeEventListener('online', aoVoltar);
  document.removeEventListener('visibilitychange', aoVoltar);
  ficheiro = null; estado = 'parado'; avisar();
}

const semRede = (e) => e instanceof TypeError || !navigator.onLine;

/** Traz o ficheiro do Drive, junta com o do dispositivo e envia o resultado se mudou. */
export function sincronizar() {
  if (!ficheiro) return Promise.resolve();
  if (correndo) { outraVez = true; return correndo; }
  correndo = (async () => {
    estado = 'sincronizando'; avisar();
    try {
      const id = ficheiro.id;
      const remoto = semLocais(normalizar(await drive.ler(id)));
      const localAgora = db.partilhado(), v = db.versao;
      const junto = juntar(localAgora, remoto, COLLECTIONS);
      if (!iguais(junto, remoto)) await drive.gravar(id, junto);
      if (ficheiro?.id !== id) return;
      // Se a pessoa alterou algo enquanto isto corria, junta outra vez na próxima volta.
      if (db.versao === v) { if (!iguais(junto, localAgora)) db.substituir(junto); marcarPendente(false); }
      else outraVez = true;
      estado = 'ok'; erro = ''; ultimo = new Date();
    } catch (e) {
      estado = semRede(e) ? 'offline' : 'erro';
      erro = e?.status === 404 || e?.status === 403 ? 'Já não tem acesso a estes dados.' : (e?.message || String(e));
    } finally {
      correndo = null; avisar();
      if (outraVez) { outraVez = false; setTimeout(() => sincronizar(), 300); }
    }
  })();
  return correndo;
}

export const temPendentes = pendente;
