import { apiMock } from "./mockApi.js";

/**
 * Integração progressiva com o backend.
 *
 * O `MODO_MOCK` booleano que existia aqui não servia mais: ele liga ou
 * desliga o mock do app INTEIRO, e hoje só o módulo de cliente tem
 * backend real. Virá-lo derrubaria catálogo, carrinho, pedidos e trocas.
 *
 * `PRONTOS` lista os métodos já implementados em Java. O objeto `api`
 * final é o mock com esses métodos substituídos pelos reais — nenhuma
 * tela sabe da diferença, porque todas continuam chamando
 * `api.algumaCoisa()`.
 *
 * Cada camada nova de backend acrescenta nomes a esta lista. Quando ela
 * cobrir todos os métodos do `apiReal`, este arquivo volta a ser só o
 * `apiReal` e os dois arquivos de mock podem ser apagados.
 */
const PRONTOS = [
  // Autenticação
  "login",
  "registrar",
  // Cadastro do cliente (RF0021, RF0022, RF0024, RF0028)
  "meuPerfil",
  "alterarCadastro",
  "alterarSenha",
  "inativarPropriaConta",
  // Endereços (RF0026)
  "meusEnderecos",
  "adicionarEndereco",
  "atualizarEndereco",
  "removerEndereco",
  "definirEnderecoPrincipal",
  // Cartões (RF0027)
  "meusCartoes",
  "adicionarCartao",
  "atualizarCartao",
  "removerCartao",
  // Favoritos da conta
  "meusFavoritos",
  "favoritar",
  "desfavoritar",
  "definirCartaoPreferencial",
  // Domínio (RN0025)
  "listarBandeiras",
  // Administração de clientes (RF0023, RF0024)
  "listarClientes",
  "inativarCliente",
  "ativarCliente",
  // Catálogo (RF0011) — rotas públicas
  "listarInstrumentos",
  "buscarInstrumento",
  // Carrinho (RF0031, RF0032, RF0034)
  "verCarrinho",
  "adicionarAoCarrinho",
  "atualizarQuantidadeCarrinho",
  "removerDoCarrinho",
  "preverFrete",
  // Carrinho — bloqueio e expiração (RN0044, RN0045, RNF0042)
  "restaurarItemRetirado",
  "descartarItemRetirado",
  "descartarItensRetirados",
  // Cupons (RF0037)
  "meusCupons",
  // Pedidos (RF0033, RF0038)
  "finalizarCompra",
  "meusPedidos",
  // Administração de pedidos (RF0039, RF0040, RN0037, RN0038)
  "listarPedidosAdmin",
  "confirmarPagamentoPedido",
  "despacharPedido",
  "confirmarEntregaAdmin",
  // Trocas (RF0041 a RF0045)
  "solicitarTroca",
  "minhasTrocas",
  "listarTrocasAdmin",
  "autorizarTroca",
  "negarTroca",
  "confirmarRecebimentoTroca",
  // Notificações (RN0046)
  "minhasNotificacoes",
  // Análise de vendas (RF0055) e a lista de categorias que ela usa (RN0012)
  "listarCategorias",
  "historicoVendas",
  // Preferências musicais (RNF0044)
  "minhasPreferencias",
  "salvarPreferencias",
  // Chatbot de recomendação (RNF0044)
  "conversaAtual",
  "novaConversa",
  "mensagensDaConversa",
  "enviarMensagemChat",
  "avaliarResposta",
  // Controle de estoque (RF0051, RF0052)
  "registrarEntradaEstoque",
  // Manutenção do catálogo (RF0011 a RF0016, RN0014 a RN0017)
  "listarFabricantes",
  "listarGruposPrecificacao",
  "listarInstrumentosAdmin",
  "buscarInstrumentoAdmin",
  "cadastrarInstrumento",
  "alterarInstrumento",
  "inativarInstrumento",
  "ativarInstrumento",
  "historicoStatusInstrumento",
  "categoriasInativacao",
  "categoriasAtivacao",
  "executarInativacaoAutomatica",
];

// Ainda no mock, de propósito:
//
// listarCategorias saiu desta lista com a RF0055 (GET /categorias). Além
// da análise de vendas, ela alimenta a Home e o filtro do Catálogo, que
// passam a mostrar as categorias reais (Guitarras, Pedais...) em vez das
// do mock (Cordas, Sopros...). O filtro por categoria continua sem efeito
// contra o backend, como antes: GET /instrumentos ainda não lê o
// `categoriaId`.
//
// Fora daqui porque o DRS não os prevê, e não por falta de tempo:
// cancelarPedido e confirmarRecebimentoPedido (quem move o pedido é o
// administrador, RF0039 e RF0040) e informarEnvioTroca / processarTroca (etapas
// que o protótipo inventou e que o ciclo de três estados do DRS não
// tem). As telas que os chamavam foram ajustadas; os nomes continuam no
// mock para não quebrar nada que tenha ficado para trás.

// O padrão já aponta para o backend com o prefixo de versão, para o
// projeto rodar recém-clonado sem ninguém precisar criar um .env.
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080/api/v1";

// ---------------------------------------------------------------------
// Servidor devagar
//
// O backend roda no plano gratuito do Render: sem visitas por uns 15 minutos
// ele dorme, e a primeira chamada depois disso leva de 30 a 60 segundos para
// ser atendida. Sem nenhuma explicação a tela parece quebrada (catálogo no
// esqueleto, "Entrando…" sem fim). Quando uma chamada passa de 4 segundos
// sem resposta, avisamos a tela (AvisoServidorLento), que explica a espera.
// ---------------------------------------------------------------------
const ATRASO_PARA_AVISAR_MS = 4000;
let chamadasLentas = 0;

function avisarServidorLento(ativo) {
  window.dispatchEvent(new CustomEvent("gakki:servidor-lento", { detail: ativo }));
}

async function fetchComAviso(url, opcoes, { semAviso = false } = {}) {
  if (semAviso) return fetch(url, opcoes);

  let lenta = false;
  const alarme = setTimeout(() => {
    lenta = true;
    chamadasLentas += 1;
    if (chamadasLentas === 1) avisarServidorLento(true);
  }, ATRASO_PARA_AVISAR_MS);

  try {
    return await fetch(url, opcoes);
  } finally {
    clearTimeout(alarme);
    if (lenta) {
      chamadasLentas -= 1;
      if (chamadasLentas === 0) avisarServidorLento(false);
    }
  }
}

function authHeaders() {
  const token = localStorage.getItem("gakki_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Extrai a mensagem de um erro no formato ProblemDetail (RFC 7807).
 *
 * Quando a falha é de validação de campo, o `detail` é genérico ("A
 * requisição contém campos inválidos") e o que interessa está em
 * `errors`. Juntar as mensagens de campo faz a tela mostrar "CPF
 * inválido" em vez da frase genérica.
 */
function mensagemDeErro(dados, status) {
  if (dados?.errors?.length) {
    return dados.errors.map((e) => e.mensagem).join(" ");
  }
  return dados?.detail || dados?.title || `Erro ${status}`;
}

// ---------------------------------------------------------------------
// Sessão
//
// O token de acesso vale 15 minutos (gakki.jwt.access-token-ttl). Passado
// esse prazo o backend responde 401 e, sem renovar, a pessoa continuaria
// "logada" na tela sem conseguir usar nada ("Autenticação necessária para
// acessar este recurso"). O refresh token (7 dias) é guardado no login
// justamente para renovar sem pedir a senha de novo.
// ---------------------------------------------------------------------
const CHAVES_SESSAO = ["gakki_token", "gakki_refresh", "gakki_nome", "gakki_perfil"];

// Várias chamadas podem tomar 401 ao mesmo tempo (a página de trocas faz
// duas em paralelo). Todas esperam a MESMA renovação, em vez de cada uma
// consumir o refresh token por conta própria.
let renovacaoEmAndamento = null;

/**
 * Troca o refresh token por uma sessão nova.
 * Devolve true (renovou), false (o backend recusou: token vencido,
 * inválido ou conta inativa) ou null (não deu para saber: servidor fora do
 * ar ou acordando, erro 5xx). No null a sessão NÃO é encerrada.
 */
function renovarToken() {
  const refreshToken = localStorage.getItem("gakki_refresh");
  if (!refreshToken) return Promise.resolve(false);

  if (!renovacaoEmAndamento) {
    renovacaoEmAndamento = fetchComAviso(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res) => {
        if (res.status >= 500) return null;
        if (!res.ok) return false;
        const sessao = await res.json();
        localStorage.setItem("gakki_token", sessao.token);
        if (sessao.refreshToken) localStorage.setItem("gakki_refresh", sessao.refreshToken);
        return true;
      })
      .catch(() => null)
      .finally(() => { renovacaoEmAndamento = null; });
  }
  return renovacaoEmAndamento;
}

// Limpa a sessão e avisa o AuthContext (que zera o usuário e deixa a
// RotaProtegida levar ao login). O aviso na tela de login vai por
// sessionStorage porque a navegação desmonta esta página.
function encerrarSessaoExpirada() {
  const tinhaSessao = !!localStorage.getItem("gakki_token");
  CHAVES_SESSAO.forEach((chave) => localStorage.removeItem(chave));
  if (!tinhaSessao) return; // outra chamada em paralelo já encerrou
  try { sessionStorage.setItem("gakki_sessao_expirada", "1"); } catch { /* sem sessionStorage: segue sem o aviso */ }
  window.dispatchEvent(new Event("gakki:sessao-expirada"));
}

// O token de acesso é um JWT: o prazo está no próprio token, dá para saber
// que venceu sem gastar uma chamada.
function tokenVencido(token) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp === "number" && payload.exp * 1000 <= Date.now() + 5000;
  } catch {
    return false;
  }
}

/**
 * Cabeçalho para chamada PÚBLICA que fica mais exata com o cliente
 * identificado: a vitrine desconta do disponível o que está nos carrinhos dos
 * OUTROS, nunca o que está no dele. Sem sessão, segue como visitante. Com token
 * vencido, tenta renovar antes; se não der, também segue como visitante e NÃO
 * encerra a sessão — isso fica com a primeira chamada que exige login.
 */
async function cabecalhoOpcional() {
  const token = localStorage.getItem("gakki_token");
  if (!token) return {};
  if (tokenVencido(token)) await renovarToken();
  return authHeaders();
}

async function request(path, { method = "GET", body, auth = false, opcional = false, semAviso = false, jaRenovou = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) Object.assign(headers, authHeaders());
  else if (opcional) Object.assign(headers, await cabecalhoOpcional());
  const tokenEnviado = auth ? localStorage.getItem("gakki_token") : null;

  const res = await fetchComAviso(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }, { semAviso });

  // 401 numa chamada autenticada = token de acesso vencido. O backend rejeita
  // antes de processar, então repetir a chamada é seguro (inclusive POST).
  // Só repete uma vez: se mesmo com token novo vier 401, o erro segue adiante.
  if (res.status === 401 && auth && !jaRenovou) {
    // Se outra chamada já renovou enquanto esta estava no ar, o token guardado
    // mudou: basta repetir com ele, sem gastar outra renovação.
    if (localStorage.getItem("gakki_token") !== tokenEnviado) {
      return request(path, { method, body, auth, semAviso, jaRenovou: true });
    }
    const renovou = await renovarToken();
    if (renovou === true) return request(path, { method, body, auth, semAviso, jaRenovou: true });
    if (renovou === false) {
      encerrarSessaoExpirada();
      throw new Error("Sua sessão expirou. Entre novamente.");
    }
    throw new Error("Não foi possível renovar sua sessão agora. Verifique a conexão e tente de novo.");
  }

  if (!res.ok) {
    let mensagem = `Erro ${res.status}`;
    try {
      mensagem = mensagemDeErro(await res.json(), res.status);
    } catch {
      /* corpo vazio ou não-JSON */
    }
    const erro = new Error(mensagem);
    // Quem precisa distinguir "não existe" (404) de "caiu a rede" lê o status.
    erro.status = res.status;
    throw erro;
  }

  if (res.status === 204) return null;
  const contentType = res.headers.get("content-type") || "";
  return contentType.includes("json") ? res.json() : res.text();
}

const apiReal = {
  // Autenticação
  login: (email, senha) => request("/auth/login", { method: "POST", body: { email, senha } }),
  registrar: (payload) => request("/auth/registrar", { method: "POST", body: payload }),
  renovarSessao: (refreshToken) => request("/auth/refresh", { method: "POST", body: { refreshToken } }),

  // Catálogo (público)
  listarInstrumentos: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/instrumentos?${qs}`, { opcional: true });
  },
  buscarInstrumento: (id) => request(`/instrumentos/${id}`, { opcional: true }),
  listarCategorias: () => request("/categorias"),
  listarFabricantes: () => request("/fabricantes"),

  // Domínio
  listarBandeiras: () => request("/bandeiras"),

  // Cliente autenticado
  meuPerfil: () => request("/clientes/me", { auth: true }),
  alterarCadastro: (payload) => request("/clientes/me", { method: "PUT", body: payload, auth: true }),
  alterarSenha: (payload) => request("/clientes/me/senha", { method: "PATCH", body: payload, auth: true }),
  inativarPropriaConta: () => request("/clientes/me/inativar", { method: "PATCH", auth: true }),
  meusEnderecos: () => request("/clientes/me/enderecos", { auth: true }),
  adicionarEndereco: (payload) => request("/clientes/me/enderecos", { method: "POST", body: payload, auth: true }),
  atualizarEndereco: (id, payload) => request(`/clientes/me/enderecos/${id}`, { method: "PUT", body: payload, auth: true }),
  removerEndereco: (id) => request(`/clientes/me/enderecos/${id}`, { method: "DELETE", auth: true }),
  definirEnderecoPrincipal: (id) => request(`/clientes/me/enderecos/${id}/principal`, { method: "PATCH", auth: true }),
  meusCartoes: () => request("/clientes/me/cartoes", { auth: true }),
  adicionarCartao: (payload) => request("/clientes/me/cartoes", { method: "POST", body: payload, auth: true }),
  atualizarCartao: (id, payload) => request(`/clientes/me/cartoes/${id}`, { method: "PUT", body: payload, auth: true }),
  removerCartao: (id) => request(`/clientes/me/cartoes/${id}`, { method: "DELETE", auth: true }),
  definirCartaoPreferencial: (id) => request(`/clientes/me/cartoes/${id}/preferencial`, { method: "PATCH", auth: true }),
  // Favoritos da conta: o GET traz { instrumentoIds } do mais recente ao mais
  // antigo; PUT e DELETE são idempotentes (repetir não dá erro) e devolvem 204.
  meusFavoritos: () => request("/clientes/me/favoritos", { auth: true }),
  favoritar: (instrumentoId) => request(`/clientes/me/favoritos/${instrumentoId}`, { method: "PUT", auth: true }),
  desfavoritar: (instrumentoId) => request(`/clientes/me/favoritos/${instrumentoId}`, { method: "DELETE", auth: true }),
  // RNF0044 — sem preferências cadastradas, o GET devolve 204 e vira null.
  minhasPreferencias: () => request("/clientes/me/preferencias", { auth: true }),
  salvarPreferencias: (payload) => request("/clientes/me/preferencias", { method: "PUT", body: payload, auth: true }),
  // Cupons do cliente: a rota é /cupons, não /clientes/me/cupons — cupom
  // pertence ao cliente mas não é sub-recurso do cadastro dele.
  meusCupons: () => request("/cupons", { auth: true }),

  // Carrinho
  verCarrinho: () => request("/carrinho", { auth: true }),
  adicionarAoCarrinho: (instrumentoId, quantidade) =>
    request("/carrinho/itens", { method: "POST", body: { instrumentoId, quantidade }, auth: true }),
  // PUT com corpo, não PATCH com query string: a quantidade é o estado
  // novo do item, não um parâmetro de busca.
  atualizarQuantidadeCarrinho: (itemId, quantidade) =>
    request(`/carrinho/itens/${itemId}`, { method: "PUT", body: { quantidade }, auth: true }),
  removerDoCarrinho: (itemId) => request(`/carrinho/itens/${itemId}`, { method: "DELETE", auth: true }),

  // RNF0042 — itens que saíram do carrinho quando o prazo venceu. As três
  // rotas devolvem o carrinho inteiro, já com `podeComprar` recalculado,
  // então a tela não precisa de um GET depois de cada ação.
  restaurarItemRetirado: (id) =>
    request(`/carrinho/retirados/${id}/restaurar`, { method: "POST", auth: true }),
  descartarItemRetirado: (id) =>
    request(`/carrinho/retirados/${id}`, { method: "DELETE", auth: true }),
  descartarItensRetirados: () =>
    request("/carrinho/retirados", { method: "DELETE", auth: true }),

  // Pedidos (cliente)
  finalizarCompra: (payload) => request("/pedidos", { method: "POST", body: payload, auth: true }),
  // A API devolve página; a tela espera lista. Desembrulhar aqui mantém o
  // Pedidos.jsx intacto — é exatamente o papel desta camada, adaptar dois
  // contratos sem contaminar nenhum dos dois.
  //
  // `sort=id,desc` porque o endpoint não ordena por conta própria: sem
  // isso a primeira página traz os pedidos mais ANTIGOS, e a compra que
  // o cliente acabou de fazer não aparece depois do vigésimo pedido.
  meusPedidos: () => request("/pedidos?sort=id,desc", { auth: true }).then((pagina) => pagina.content ?? []),

  /*
   * Trocas do cliente (RF0041, RN0041).
   *
   * O corpo é { pedidoId, itens: [{ itemPedidoId, quantidade }] }: a
   * RN0041 fala em "selecionar os itens" de uma compra entregue, no
   * plural, e o pedido de troca nasce com todos eles de uma vez. O
   * protótipo mandava um item por vez e uma justificativa — campo que o
   * DRS não pede em lugar nenhum.
   */
  solicitarTroca: (payload) => request("/trocas", { method: "POST", body: payload, auth: true }),
  minhasTrocas: () =>
    request("/trocas?sort=id,desc", { auth: true }).then((pagina) => pagina.content ?? []),

  // RN0046 — notificações do cliente; nesta fase, a autorização da troca.
  minhasNotificacoes: () =>
    request("/notificacoes?sort=id,desc", { auth: true }).then((pagina) => pagina.content ?? []),

  // RF0034 — o parâmetro chama enderecoEntregaId no backend; o nome
  // completo evita confundir com o endereço de cobrança.
  preverFrete: (enderecoId) =>
    request(`/carrinho/frete?enderecoEntregaId=${enderecoId}`, { auth: true }),

  // Admin — clientes
  listarClientes: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/clientes?${qs}`, { auth: true });
  },
  inativarCliente: (id) => request(`/clientes/${id}/inativar`, { method: "PATCH", auth: true }),
  ativarCliente: (id) => request(`/clientes/${id}/ativar`, { method: "PATCH", auth: true }),

  // Admin — pedidos
  listarPedidosAdmin: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/pedidos/administracao${qs ? `?${qs}` : ""}`, { auth: true });
  },
  confirmarPagamentoPedido: (id) => request(`/pedidos/${id}/confirmar-pagamento`, { method: "POST", auth: true }),
  despacharPedido: (id) => request(`/pedidos/${id}/despachar`, { method: "POST", auth: true }),
  confirmarEntregaAdmin: (id) => request(`/pedidos/${id}/confirmar-entrega`, { method: "POST", auth: true }),

  // Admin — trocas (RF0042 a RF0045)
  //
  // Rota própria /trocas/administracao, pelo mesmo critério de
  // /pedidos/administracao: o escopo está na rota, não no token. Aqui o
  // `.content` é desembrulhado porque a tela não tem paginação — já em
  // listarPedidosAdmin a própria tela trata a página, porque ela manda
  // `size` e filtro.
  listarTrocasAdmin: (status) =>
    request(`/trocas/administracao${status ? `?status=${status}` : ""}`, { auth: true })
      .then((pagina) => pagina.content ?? []),
  autorizarTroca: (id) => request(`/trocas/${id}/autorizar`, { method: "POST", auth: true }),
  // Extensão da RF0042 — a negativa leva o motivo, que o cliente recebe
  // na notificação. Saiu da lista "fora daqui" porque o roteiro da
  // entrega final pede que o sistema permita aprovar ou negar a troca.
  negarTroca: (id, motivo) =>
    request(`/trocas/${id}/negar`, { method: "POST", body: { motivo }, auth: true }),
  // RF0044 e RF0045 — o recebimento carrega a decisão sobre o estoque, e
  // é nele que o cupom de troca é emitido.
  confirmarRecebimentoTroca: (id, retornaEstoque) =>
    request(`/trocas/${id}/confirmar-recebimento`, { method: "POST", body: { retornaEstoque }, auth: true }),

  // Admin — catálogo (RF0011 a RF0016)
  //
  // Os filtros vazios saem da URL: a RF0015 trata cada campo como
  // opcional, e "fabricanteId=" vazio viraria erro de conversão no Spring.
  listarInstrumentosAdmin: (params = {}) => {
    const preenchidos = Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined);
    const qs = new URLSearchParams(preenchidos).toString();
    return request(`/instrumentos/administracao?${qs}`, { auth: true });
  },
  buscarInstrumentoAdmin: (id) => request(`/instrumentos/administracao/${id}`, { auth: true }),
  listarGruposPrecificacao: () => request("/grupos-precificacao", { auth: true }),
  cadastrarInstrumento: (payload) => request("/instrumentos", { method: "POST", body: payload, auth: true }),
  // RN0014 — `payload.autorizacaoGerente` ({ email, senha }) só vai
  // quando o preço fica abaixo da margem do grupo.
  alterarInstrumento: (id, payload) => request(`/instrumentos/${id}`, { method: "PUT", body: payload, auth: true }),
  // RN0015 e RN0017 — categoria e justificativa obrigatórias nos dois sentidos.
  inativarInstrumento: (id, categoria, justificativa) =>
    request(`/instrumentos/${id}/inativar`, { method: "PATCH", body: { categoria, justificativa }, auth: true }),
  ativarInstrumento: (id, categoria, justificativa) =>
    request(`/instrumentos/${id}/ativar`, { method: "PATCH", body: { categoria, justificativa }, auth: true }),
  historicoStatusInstrumento: (id) => request(`/instrumentos/${id}/historico-status`, { auth: true }),
  categoriasInativacao: () => request("/instrumentos/categorias-inativacao", { auth: true }),
  categoriasAtivacao: () => request("/instrumentos/categorias-ativacao", { auth: true }),
  // RF0013 — a mesma rotina que roda todo dia às 3h, sob demanda.
  executarInativacaoAutomatica: () =>
    request("/instrumentos/inativacao-automatica", { method: "POST", auth: true }),

  // Admin — estoque
  registrarEntradaEstoque: (payload) => request("/estoque/entradas", { method: "POST", body: payload, auth: true }),
  // RF0055 — datas em AAAA-MM-DD (o valor do <input type="date">) e uma
  // `categorias=` por categoria marcada, que o Spring junta numa lista.
  historicoVendas: (inicio, fim, categorias) => {
    const qs = new URLSearchParams({ inicio, fim });
    categorias.forEach((c) => qs.append("categorias", c));
    return request(`/analise/vendas?${qs}`, { auth: true });
  },

  // RNF0044 — chatbot. Sem conversa ainda, o GET da atual devolve 204 (null).
  conversaAtual: () => request("/chat/conversas/atual", { auth: true }),
  novaConversa: () => request("/chat/conversas", { method: "POST", auth: true }),
  mensagensDaConversa: (id, size = 30) => request(`/chat/conversas/${id}/mensagens?size=${size}`, { auth: true }),
  enviarMensagemChat: (conversaId, texto) =>
    // A IA local leva o tempo que levar: aqui a demora é esperada, não é o servidor dormindo.
    request(`/chat/conversas/${conversaId}/mensagens`, { method: "POST", body: { texto }, auth: true, semAviso: true }),
  avaliarResposta: (mensagemId, avaliacao) =>
    request(`/chat/mensagens/${mensagemId}/avaliacao`, { method: "PUT", body: { avaliacao }, auth: true }),
};

// Falha cedo se um nome da lista não existir no apiReal: um erro de
// digitação aqui deixaria a tela chamando o mock silenciosamente, e o
// bug apareceria só na apresentação.
const ausentes = PRONTOS.filter((m) => typeof apiReal[m] !== "function");
if (ausentes.length > 0) {
  throw new Error(`PRONTOS lista métodos inexistentes em apiReal: ${ausentes.join(", ")}`);
}

export const api = {
  ...apiMock,
  ...Object.fromEntries(PRONTOS.map((m) => [m, apiReal[m]])),
};
