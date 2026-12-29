// Camada de dados: as páginas só falam com este módulo.
// Guarda uma cópia no dispositivo; sync.js mantém-na igual ao ficheiro no Google Drive.

const DEFAULT_STATUS = [
  { id: 'cancelado', nome: 'Cancelado', cor: '#6b7280' },
  { id: 'aguardando', nome: 'Aguardando', cor: '#e53935' },
  { id: 'pendente', nome: 'Pendente de aprovação', cor: '#f59e0b' },
  { id: 'aprovado', nome: 'Aprovado', cor: '#10b981' },
  { id: 'andamento', nome: 'Em curso', cor: '#1e88e5' },
  { id: 'garantia', nome: 'Garantia', cor: '#d4a017' },
  { id: 'aguard_pag', nome: 'A aguardar pagamento', cor: '#f97316' },
  { id: 'concluido', nome: 'Concluído', cor: '#2e7d32' },
];

export const DEFAULT_SETTINGS = {
  perfil: { nome: '', empresa: '', nif: '', email: '', telefone: '', morada: '', codigoPostal: '', localidade: '', logo: '', assinatura: '' },
  tema: 'claro',
  moeda: '€',
  ivaPadrao: 23,
  contas: [{ id: 'c1', nome: 'Carteira', tipo: 'Carteira' }],
  formasPagamento: ['Numerário', 'Multibanco', 'MB WAY', 'Transferência bancária', 'Cartão de crédito', 'Cartão de débito', 'Referência Multibanco', 'Cheque'],
  condicoesPagamento: ['Pronto pagamento', '30 dias', '50% na adjudicação + 50% na entrega', '3 prestações'],
  qrPagamento: { iban: '', mbway: '', link: '' },
  status: DEFAULT_STATUS,
  statusInicial: 'aguardando',
  camposPersonalizados: [
    { id: 'cp1', nome: 'Texto curto', tipo: 'texto' },
    { id: 'cp2', nome: 'Texto curto', tipo: 'texto' },
    { id: 'cp3', nome: 'Data', tipo: 'data' },
    { id: 'cp4', nome: 'Hora', tipo: 'hora' },
  ],
  clausulas: '',
  informacoesPadrao: '',
  numeracao: { proximo: 1, reiniciarAnual: false },
  telaInicial: 'inicio',
  qualidadeImagens: 'media',
  categoriasDespesa: ['Aluguer', 'Água', 'Eletricidade', 'Internet', 'Combustível', 'Material', 'Salários', 'Impostos', 'Outros'],
  categoriasProduto: [],
  categoriasServico: [],
  pdf: {
    termoGarantia: '',
    modelo: 'moderno',
    corDestaque: '#0b3a66',
    agradecimento: 'Obrigado pela preferência!',
    configurarAntes: true,
    tituloProdutos: 'nome',
    exibirImagens: true,
    deslocamentoTitulo: 'Deslocação',
    subtotalDetalhado: false,
    ondeSubtotal: 'final',
    fonte: 'sans',
    valorNaOS: true,
    imagensProdutos: true,
    exibirCodigos: true,
    campoAssinatura: true,
    exibirAssinatura: false,
    ocultarNif: false,
    dadosCompletosCliente: true,
    medidas: 'total',
    colunasCampos: 2,
  },
};

export const COLLECTIONS = ['pedidos', 'receitas', 'despesas', 'caixas', 'compromissos', 'clientes', 'fornecedores', 'produtos', 'servicos', 'utilizadores'];

// Cópia local dos dados (funciona offline). A fonte partilhada é o ficheiro no Google Drive
// do dono do negócio; sync.js junta as duas cópias registo a registo (o mais recente ganha).
const PREFIXO = 'tc:v2:';
let chave = PREFIXO + 'local';

function vazio() {
  const s = { settings: structuredClone(DEFAULT_SETTINGS), _ts: {}, _apagados: {} };
  for (const c of COLLECTIONS) s[c] = [];
  return s;
}

export function normalizar(raw) {
  if (!raw || typeof raw !== 'object') return vazio();
  const s = { ...raw };
  s.settings = deepMerge(structuredClone(DEFAULT_SETTINGS), raw.settings || {});
  s._ts ||= {}; s._apagados ||= {};
  for (const c of COLLECTIONS) { s[c] = Array.isArray(raw[c]) ? raw[c] : []; s._apagados[c] ||= {}; }
  delete s.sessao;
  return s;
}

function load() {
  try { return normalizar(JSON.parse(localStorage.getItem(chave))); } catch { return vazio(); }
}

function deepMerge(base, over) {
  for (const k of Object.keys(over)) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') deepMerge(base[k], over[k]);
    else base[k] = over[k];
  }
  return base;
}

// Preferências deste aparelho (não vão para o Drive nem para a equipa)
const LOCAIS = ['pin', 'tema'];
const CHAVE_DISP = 'tc:dispositivo';
const disp = () => { try { return JSON.parse(localStorage.getItem(CHAVE_DISP)) || {}; } catch { return {}; } };
export function semLocais(s) { for (const k of LOCAIS) { delete s.settings[k]; delete s._ts?.[k]; } return s; }
function comLocais(s) { const d = disp(); for (const k of LOCAIS) if (k in d) s.settings[k] = d[k]; return s; }

let state = vazio();
let sessao = null;
const listeners = new Set();
const remotos = new Set(); // dados que chegaram do Drive (alterações da equipa)
const local = new Set(); // alterações feitas aqui (sync.js envia para o Drive)
let versao = 0;        // conta as alterações locais

function persist({ alterado = true } = {}) {
  try { localStorage.setItem(chave, JSON.stringify(state)); } catch { /* armazenamento cheio: fica em memória */ }
  if (alterado) { versao++; local.forEach((fn) => fn()); }
  listeners.forEach((fn) => fn());
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const agora = () => new Date().toISOString();

export const db = {
  list: (col) => state[col],
  get: (col, id) => state[col].find((x) => x.id === id),
  save(col, item) {
    const now = agora();
    if (item.id && this.get(col, item.id)) {
      item = { ...item, atualizado: now };
      state[col] = state[col].map((x) => (x.id === item.id ? item : x));
    } else {
      item = { ...item, id: item.id || uid(), criado: now, atualizado: now };
      state[col].push(item);
    }
    persist();
    return item;
  },
  remove(col, id) {
    state[col] = state[col].filter((x) => x.id !== id);
    state._apagados[col][id] = agora();
    persist();
  },
  get settings() { return state.settings; },
  setSettings(patch) {
    state.settings = deepMerge(state.settings, patch);
    const now = agora(), d = disp();
    let partilhado = false;
    for (const k of Object.keys(patch)) {
      if (LOCAIS.includes(k)) d[k] = patch[k];
      else { state._ts[k] = now; partilhado = true; }
    }
    localStorage.setItem(CHAVE_DISP, JSON.stringify(d));
    persist({ alterado: partilhado });
  },
  // Pessoa com sessão iniciada (conta Google). Não vai para o Drive.
  get sessao() { return sessao; },
  setSessao(s) { sessao = s; },
  proximoNumeroPedido() {
    const n = state.settings.numeracao;
    if (n.reiniciarAnual) {
      const ano = new Date().getFullYear();
      if (n.ano !== ano) { n.ano = ano; n.proximo = 1; }
    }
    const max = Math.max(0, ...state.pedidos.map((p) => +p.numero || 0));
    return Math.max(n.proximo, max + 1);
  },
  exportar: () => JSON.stringify(state, null, 2),
  // Restaurar uma cópia: tudo o que vem da cópia passa a ser a versão mais recente.
  importar(json) {
    const s = normalizar(JSON.parse(json)), now = agora();
    for (const c of COLLECTIONS) s[c] = s[c].map((x) => ({ ...x, atualizado: now }));
    for (const k of Object.keys(s.settings)) s._ts[k] = now;
    for (const c of COLLECTIONS) for (const x of state[c]) if (!s[c].some((y) => y.id === x.id)) s._apagados[c][x.id] = now;
    state = comLocais(s); persist();
  },
  limpar() { localStorage.removeItem(chave); state = comLocais(vazio()); persist({ alterado: false }); },
  onChange: (fn) => listeners.add(fn),

  // ---- usado por sync.js ----
  abrir(id) { chave = PREFIXO + id; state = comLocais(load()); listeners.forEach((fn) => fn()); },
  fechar() { chave = PREFIXO + 'local'; state = comLocais(vazio()); },
  get estado() { return state; },
  /** Cópia sem as preferências deste aparelho: é o que vai para o Drive. */
  partilhado: () => semLocais(structuredClone(state)),
  get versao() { return versao; },
  substituir(novo) { state = comLocais(normalizar(novo)); persist({ alterado: false }); remotos.forEach((fn) => fn()); },
  onRemoto: (fn) => remotos.add(fn),
  onLocal: (fn) => local.add(fn),
};
