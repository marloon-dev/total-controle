// Camada de dados — hoje guarda no dispositivo (localStorage).
// Interface pensada para trocar por Supabase sem mexer nas páginas.
const KEY = 'tc:v1';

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

const DEFAULT_SETTINGS = {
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

const COLLECTIONS = ['pedidos', 'receitas', 'despesas', 'caixas', 'compromissos', 'clientes', 'fornecedores', 'produtos', 'servicos', 'utilizadores'];

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw) {
      raw.settings = deepMerge(structuredClone(DEFAULT_SETTINGS), raw.settings || {});
      for (const c of COLLECTIONS) raw[c] ||= [];
      return raw;
    }
  } catch {}
  const s = { settings: structuredClone(DEFAULT_SETTINGS), sessao: null };
  for (const c of COLLECTIONS) s[c] = [];
  return s;
}

function deepMerge(base, over) {
  for (const k of Object.keys(over)) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') deepMerge(base[k], over[k]);
    else base[k] = over[k];
  }
  return base;
}

let state = load();
const listeners = new Set();

function persist() {
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn());
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const db = {
  list: (col) => state[col],
  get: (col, id) => state[col].find((x) => x.id === id),
  save(col, item) {
    const now = new Date().toISOString();
    if (item.id && this.get(col, item.id)) {
      state[col] = state[col].map((x) => (x.id === item.id ? { ...item, atualizado: now } : x));
    } else {
      item = { ...item, id: item.id || uid(), criado: now };
      state[col].push(item);
    }
    persist();
    return item;
  },
  remove(col, id) {
    state[col] = state[col].filter((x) => x.id !== id);
    persist();
  },
  get settings() { return state.settings; },
  setSettings(patch) { state.settings = deepMerge(state.settings, patch); persist(); },
  get sessao() { return state.sessao; },
  setSessao(s) { state.sessao = s; persist(); },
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
  importar(json) { const s = JSON.parse(json); state = s; persist(); state = load(); },
  limpar() { localStorage.removeItem(KEY); state = load(); persist(); },
  onChange: (fn) => listeners.add(fn),
};
