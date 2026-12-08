import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";

/*
 * Manutenção do catálogo pelo administrador (RF0011 a RF0016).
 *
 * Uma aba só, porque é assim que o administrador trabalha: consulta
 * (RF0015), escolhe a linha e age sobre ela — alterar (RF0014), inativar
 * ou ativar com motivo (RF0012, RF0016, RN0015, RN0017) ou ver o
 * histórico. O cadastro (RF0011) e a rotina automática (RF0013) ficam
 * nos botões do topo.
 *
 * Nenhuma regra é decidida aqui: quem valida campos, margem (RN0014) e
 * categorias é o backend, e a mensagem dele vai para o quadro de erro.
 * A tela só antecipa o óbvio — por exemplo, mostrar os campos do gerente
 * quando o preço digitado fica abaixo do mínimo.
 */

const formatarMoeda = (valor) =>
  Number(valor ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarDataHora = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR") : "");

const FILTROS_VAZIOS = {
  codigo: "", nome: "", codigoBarras: "", fabricanteId: "", categoriaId: "",
  grupoPrecificacaoId: "", anoFabricacao: "", ativo: "",
};

export default function GerenciarInstrumentos() {
  const [instrumentos, setInstrumentos] = useState([]);
  const [form, setForm] = useState(FILTROS_VAZIOS);
  const [aplicados, setAplicados] = useState(FILTROS_VAZIOS);

  // Listas de seleção, carregadas uma vez.
  const [fabricantes, setFabricantes] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [grupos, setGrupos] = useState([]);

  // Só um painel aberto por vez: formulário, mudança de status ou histórico.
  const [edicao, setEdicao] = useState(null);   // { instrumento } — sem instrumento = cadastro novo
  const [status, setStatus] = useState(null);   // { instrumento, acao: "inativar" | "ativar" }
  const [historico, setHistorico] = useState(null); // { instrumento, itens }
  const [automatica, setAutomatica] = useState(null);

  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");

  // Mesmo cuidado da consulta de clientes: só a última consulta escreve
  // na tela, para uma resposta lenta não sobrescrever a filtrada.
  const ultimaConsulta = useRef(0);

  useEffect(() => {
    api.listarFabricantes().then(setFabricantes).catch((e) => setErro(e.message));
    api.listarCategorias().then(setCategorias).catch((e) => setErro(e.message));
    api.listarGruposPrecificacao().then(setGrupos).catch((e) => setErro(e.message));
  }, []);

  function carregar() {
    const params = { size: 100, sort: "codigo" };
    Object.entries(aplicados).forEach(([campo, valor]) => {
      if (valor === "") return;
      params[campo] = campo === "ativo" ? valor === "ativos" : valor;
    });

    const minhaVez = ++ultimaConsulta.current;
    api.listarInstrumentosAdmin(params)
      .then((pagina) => { if (minhaVez === ultimaConsulta.current) setInstrumentos(pagina.content ?? []); })
      .catch((e) => { if (minhaVez === ultimaConsulta.current) setErro(e.message); });
  }
  useEffect(carregar, [aplicados]);

  function fecharPaineis() {
    setEdicao(null); setStatus(null); setHistorico(null);
  }

  function limparAvisos() {
    setErro(""); setMensagem(""); setAutomatica(null);
  }

  function filtrar(e) {
    e.preventDefault();
    limparAvisos();
    setAplicados(form);
  }

  function limparFiltros() {
    setForm(FILTROS_VAZIOS);
    setAplicados(FILTROS_VAZIOS);
  }

  function abrirCadastro() {
    limparAvisos(); fecharPaineis();
    setEdicao({ instrumento: null });
  }

  async function abrirEdicao(id) {
    limparAvisos(); fecharPaineis();
    try {
      setEdicao({ instrumento: await api.buscarInstrumentoAdmin(id) });
    } catch (e) {
      setErro(e.message);
    }
  }

  function abrirStatus(instrumento) {
    limparAvisos(); fecharPaineis();
    setStatus({ instrumento, acao: instrumento.ativo ? "inativar" : "ativar" });
  }

  async function abrirHistorico(instrumento) {
    limparAvisos(); fecharPaineis();
    try {
      setHistorico({ instrumento, itens: await api.historicoStatusInstrumento(instrumento.id) });
    } catch (e) {
      setErro(e.message);
    }
  }

  async function executarAutomatica() {
    limparAvisos(); fecharPaineis();
    try {
      setAutomatica(await api.executarInativacaoAutomatica());
      carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  function aoSalvar(salvo, novo) {
    fecharPaineis();
    setMensagem(novo
      ? `Instrumento ${salvo.codigo} cadastrado. Registre uma entrada de estoque para definir o preço de venda.`
      : `Instrumento ${salvo.codigo} alterado.`);
    carregar();
  }

  function aoMudarStatus(salvo) {
    fecharPaineis();
    setMensagem(`Instrumento ${salvo.codigo} ${salvo.ativo ? "ativado" : "inativado"}.`);
    carregar();
  }

  const setFiltro = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

  return (
    <div data-testid="gerenciar-instrumentos">
      {erro && <div className="erro-form" data-testid="erro-instrumentos">{erro}</div>}
      {mensagem && <p style={{ color: "var(--cor-sucesso)" }} data-testid="mensagem-instrumentos">{mensagem}</p>}

      <div className="acoes-form" style={{ marginBottom: "1rem" }}>
        <button type="button" className="btn btn-primario btn-sm" data-testid="btn-novo-instrumento"
          onClick={abrirCadastro}>
          Novo instrumento
        </button>
        <button type="button" className="btn btn-secundario btn-sm" data-testid="btn-inativacao-automatica"
          onClick={executarAutomatica}
          title="Inativa instrumentos sem estoque, sem vendas e com preço abaixo do parâmetro (RF0013)">
          Executar inativação automática
        </button>
      </div>

      {automatica && (
        <div className="card card-pad" style={{ marginBottom: "1rem" }}
          data-testid="resultado-inativacao-automatica" data-quantidade={automatica.inativados.length}>
          <h4>Inativação automática</h4>
          <p style={{ fontSize: "0.9rem" }}>
            Critério: sem estoque, sem nenhuma venda, preço abaixo de {formatarMoeda(automatica.valorLimite)} e
            cadastrado há mais de {automatica.carenciaDias} dias. Categoria: Fora de mercado.
          </p>
          {automatica.inativados.length === 0
            ? <p style={{ fontSize: "0.9rem" }}>Nenhum instrumento atendeu ao critério.</p>
            : (
              <ul style={{ fontSize: "0.9rem", paddingLeft: "1.2rem" }}>
                {automatica.inativados.map((i) => (
                  <li key={i.id} data-testid="inativado-automaticamente" data-codigo={i.codigo}>
                    {i.codigo} — {i.nome}
                  </li>
                ))}
              </ul>
            )}
        </div>
      )}

      {edicao && (
        <FormularioInstrumento
          instrumento={edicao.instrumento}
          fabricantes={fabricantes}
          categorias={categorias}
          grupos={grupos}
          onSalvo={aoSalvar}
          onCancelar={fecharPaineis}
        />
      )}

      {status && (
        <FormularioStatus
          instrumento={status.instrumento}
          acao={status.acao}
          onSalvo={aoMudarStatus}
          onCancelar={fecharPaineis}
        />
      )}

      {historico && (
        <HistoricoStatus
          instrumento={historico.instrumento}
          itens={historico.itens}
          onFechar={fecharPaineis}
        />
      )}

      <form onSubmit={filtrar} className="card card-pad" style={{ marginBottom: "1rem" }}
        data-testid="form-filtro-instrumentos">
        <h4 style={{ marginBottom: ".8rem" }}>Consultar instrumentos</h4>

        <div className="linha-campos">
          <div className="campo" style={{ flex: 1 }}>
            <label htmlFor="filtro-inst-codigo">Código</label>
            <input id="filtro-inst-codigo" data-testid="filtro-inst-codigo" placeholder="INST-0001"
              value={form.codigo} onChange={(e) => setFiltro("codigo", e.target.value)} />
          </div>
          <div className="campo" style={{ flex: 2 }}>
            <label htmlFor="filtro-inst-nome">Nome</label>
            <input id="filtro-inst-nome" data-testid="filtro-inst-nome" placeholder="parte do nome…"
              value={form.nome} onChange={(e) => setFiltro("nome", e.target.value)} />
          </div>
          <div className="campo" style={{ flex: 1 }}>
            <label htmlFor="filtro-inst-codigo-barras">Código de barras</label>
            <input id="filtro-inst-codigo-barras" data-testid="filtro-inst-codigo-barras" inputMode="numeric"
              value={form.codigoBarras} onChange={(e) => setFiltro("codigoBarras", e.target.value)} />
          </div>
        </div>

        <div className="linha-campos">
          <div className="campo" style={{ flex: 1 }}>
            <label htmlFor="filtro-inst-fabricante">Fabricante</label>
            <select id="filtro-inst-fabricante" data-testid="filtro-inst-fabricante"
              value={form.fabricanteId} onChange={(e) => setFiltro("fabricanteId", e.target.value)}>
              <option value="">Todos</option>
              {fabricantes.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </div>
          <div className="campo" style={{ flex: 1 }}>
            <label htmlFor="filtro-inst-categoria">Categoria</label>
            <select id="filtro-inst-categoria" data-testid="filtro-inst-categoria"
              value={form.categoriaId} onChange={(e) => setFiltro("categoriaId", e.target.value)}>
              <option value="">Todas</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>
          <div className="campo" style={{ flex: 1 }}>
            <label htmlFor="filtro-inst-grupo">Grupo de precificação</label>
            <select id="filtro-inst-grupo" data-testid="filtro-inst-grupo"
              value={form.grupoPrecificacaoId} onChange={(e) => setFiltro("grupoPrecificacaoId", e.target.value)}>
              <option value="">Todos</option>
              {grupos.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
            </select>
          </div>
          <div className="campo" style={{ flex: 1 }}>
            <label htmlFor="filtro-inst-ano">Ano</label>
            <input id="filtro-inst-ano" data-testid="filtro-inst-ano" type="number" min={1900}
              value={form.anoFabricacao} onChange={(e) => setFiltro("anoFabricacao", e.target.value)} />
          </div>
          <div className="campo" style={{ flex: 1 }}>
            <label htmlFor="filtro-inst-status">Status</label>
            <select id="filtro-inst-status" data-testid="filtro-inst-status"
              value={form.ativo} onChange={(e) => setFiltro("ativo", e.target.value)}>
              <option value="">Todos</option>
              <option value="ativos">Somente ativos</option>
              <option value="inativos">Somente inativos</option>
            </select>
          </div>
        </div>

        <div className="acoes-form">
          <button className="btn btn-primario btn-sm" data-testid="btn-filtrar-instrumentos">Filtrar</button>
          <button type="button" className="btn btn-secundario btn-sm" data-testid="btn-limpar-filtros-instrumentos"
            onClick={limparFiltros}>
            Limpar
          </button>
        </div>
      </form>

      <p className="contagem-resultados">
        <strong data-testid="total-instrumentos">{instrumentos.length}</strong>{" "}
        {instrumentos.length === 1 ? "instrumento encontrado" : "instrumentos encontrados"}
      </p>

      <div className="tabela-rolavel">
      <table className="tabela-simples card card-pad">
        <thead>
          <tr>
            <th>Código</th><th>Nome</th><th>Fabricante</th><th>Categorias</th>
            <th>Valor</th><th>Estoque</th><th>Status</th><th></th>
          </tr>
        </thead>
        <tbody>
          {instrumentos.map((i) => (
            <tr key={i.id} data-testid="linha-instrumento" data-instrumento={i.id} data-codigo={i.codigo}
              data-status={i.ativo ? "ativo" : "inativo"} data-valor-venda={i.valorVenda}>
              <td>{i.codigo}</td>
              <td>{i.nome}</td>
              <td>{i.fabricante}</td>
              <td>{i.categorias.join(", ")}</td>
              <td>{formatarMoeda(i.valorVenda)}</td>
              <td>{i.quantidadeEstoque}</td>
              <td>
                <span className={`status-tag ${i.ativo ? "status-ENTREGUE" : "status-CANCELADA"}`}>
                  {i.ativo ? "Ativo" : "Inativo"}
                </span>
              </td>
              <td style={{ whiteSpace: "nowrap" }}>
                <button type="button" className="btn btn-secundario btn-sm" data-testid="btn-editar-instrumento"
                  onClick={() => abrirEdicao(i.id)}>
                  Alterar
                </button>{" "}
                <button type="button" data-testid="btn-status-instrumento"
                  className={`btn btn-sm ${i.ativo ? "btn-perigo" : "btn-primario"}`}
                  onClick={() => abrirStatus(i)}>
                  {i.ativo ? "Inativar" : "Ativar"}
                </button>{" "}
                <button type="button" className="btn btn-secundario btn-sm" data-testid="btn-historico-instrumento"
                  onClick={() => abrirHistorico(i)}>
                  Histórico
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

// --------------------------------------------------------------------
// RF0011 e RF0014 — formulário de cadastro e de alteração
// --------------------------------------------------------------------

function estadoInicial(instrumento) {
  if (!instrumento) {
    return {
      nome: "", descricao: "", fabricanteId: "", grupoPrecificacaoId: "", categoriaIds: [],
      anoFabricacao: "", codigoBarras: "", pesoKg: "", alturaCm: "", larguraCm: "", profundidadeCm: "",
      valorVenda: "", gerenteEmail: "", gerenteSenha: "",
    };
  }
  return {
    nome: instrumento.nome,
    descricao: instrumento.descricao,
    fabricanteId: String(instrumento.fabricanteId),
    grupoPrecificacaoId: String(instrumento.grupoPrecificacaoId),
    categoriaIds: instrumento.categoriaIds,
    anoFabricacao: String(instrumento.anoFabricacao),
    codigoBarras: instrumento.codigoBarras,
    pesoKg: String(instrumento.pesoKg),
    alturaCm: String(instrumento.alturaCm),
    larguraCm: String(instrumento.larguraCm),
    profundidadeCm: String(instrumento.profundidadeCm),
    valorVenda: String(instrumento.valorVenda),
    gerenteEmail: "",
    gerenteSenha: "",
  };
}

function FormularioInstrumento({ instrumento, fabricantes, categorias, grupos, onSalvo, onCancelar }) {
  const novo = !instrumento;
  const [form, setForm] = useState(() => estadoInicial(instrumento));
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  const set = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

  function alternarCategoria(id) {
    setForm((f) => ({
      ...f,
      categoriaIds: f.categoriaIds.includes(id) ? f.categoriaIds.filter((c) => c !== id) : [...f.categoriaIds, id],
    }));
  }

  // RN0014 — o piso é o maior custo mais a margem do grupo ESCOLHIDO no
  // formulário, que pode não ser o atual. É só uma prévia: quem decide é
  // o backend, com o mesmo cálculo.
  const grupoEscolhido = grupos.find((g) => String(g.id) === String(form.grupoPrecificacaoId));
  const temCusto = !novo && instrumento.maiorCusto !== null && instrumento.maiorCusto !== undefined;
  const valorMinimo = temCusto && grupoEscolhido
    ? Math.round(Number(instrumento.maiorCusto) * (1 + Number(grupoEscolhido.margemPercentual) / 100) * 100) / 100
    : null;
  const abaixoDoMinimo = valorMinimo !== null && form.valorVenda !== "" && Number(form.valorVenda) < valorMinimo;

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setSalvando(true);

    const dados = {
      nome: form.nome,
      descricao: form.descricao,
      fabricanteId: form.fabricanteId ? Number(form.fabricanteId) : null,
      grupoPrecificacaoId: form.grupoPrecificacaoId ? Number(form.grupoPrecificacaoId) : null,
      categoriaIds: form.categoriaIds,
      anoFabricacao: form.anoFabricacao ? Number(form.anoFabricacao) : null,
      codigoBarras: form.codigoBarras,
      pesoKg: form.pesoKg ? Number(form.pesoKg) : null,
      alturaCm: form.alturaCm ? Number(form.alturaCm) : null,
      larguraCm: form.larguraCm ? Number(form.larguraCm) : null,
      profundidadeCm: form.profundidadeCm ? Number(form.profundidadeCm) : null,
    };

    try {
      let salvo;
      if (novo) {
        salvo = await api.cadastrarInstrumento(dados);
      } else {
        const autorizacaoGerente = form.gerenteEmail || form.gerenteSenha
          ? { email: form.gerenteEmail, senha: form.gerenteSenha }
          : null;
        salvo = await api.alterarInstrumento(instrumento.id, {
          ...dados,
          valorVenda: form.valorVenda === "" ? null : Number(form.valorVenda),
          autorizacaoGerente,
        });
      }
      onSalvo(salvo, novo);
    } catch (e2) {
      setErro(e2.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form className="card card-pad" onSubmit={salvar} style={{ marginBottom: "1rem", maxWidth: 760 }}
      data-testid="form-instrumento" data-modo={novo ? "cadastro" : "alteracao"}>
      <h3>{novo ? "Novo instrumento" : `Alterar ${instrumento.codigo}`}</h3>
      {erro && <div className="erro-form" data-testid="erro-instrumento">{erro}</div>}

      <div className="campo">
        <label htmlFor="inst-nome">Nome</label>
        <input id="inst-nome" data-testid="inst-nome" maxLength={150}
          value={form.nome} onChange={(e) => set("nome", e.target.value)} />
      </div>
      <div className="campo">
        <label htmlFor="inst-descricao">Descrição</label>
        <textarea id="inst-descricao" data-testid="inst-descricao" rows={3} maxLength={500}
          value={form.descricao} onChange={(e) => set("descricao", e.target.value)} />
      </div>

      <div className="linha-campos">
        <div className="campo" style={{ flex: 1 }}>
          <label htmlFor="inst-fabricante">Fabricante</label>
          <select id="inst-fabricante" data-testid="inst-fabricante"
            value={form.fabricanteId} onChange={(e) => set("fabricanteId", e.target.value)}>
            <option value="">Selecione…</option>
            {fabricantes.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </div>
        <div className="campo" style={{ flex: 1 }}>
          <label htmlFor="inst-grupo">Grupo de precificação</label>
          <select id="inst-grupo" data-testid="inst-grupo"
            value={form.grupoPrecificacaoId} onChange={(e) => set("grupoPrecificacaoId", e.target.value)}>
            <option value="">Selecione…</option>
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>{g.nome} ({Number(g.margemPercentual)}%)</option>
            ))}
          </select>
        </div>
        <div className="campo" style={{ flex: 1 }}>
          <label htmlFor="inst-ano">Ano de fabricação</label>
          <input id="inst-ano" data-testid="inst-ano" type="number"
            value={form.anoFabricacao} onChange={(e) => set("anoFabricacao", e.target.value)} />
        </div>
      </div>

      <div className="campo">
        <label>Categorias</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: ".75rem" }}>
          {categorias.map((c) => (
            <label key={c.id} style={{ display: "flex", alignItems: "center", gap: ".3rem", fontWeight: 400 }}>
              <input type="checkbox" data-testid="inst-categoria" data-categoria={c.nome}
                checked={form.categoriaIds.includes(c.id)} onChange={() => alternarCategoria(c.id)} />
              {c.nome}
            </label>
          ))}
        </div>
      </div>

      <div className="linha-campos">
        <div className="campo" style={{ flex: 2 }}>
          <label htmlFor="inst-codigo-barras">Código de barras (EAN-13)</label>
          <input id="inst-codigo-barras" data-testid="inst-codigo-barras" inputMode="numeric" maxLength={13}
            value={form.codigoBarras} onChange={(e) => set("codigoBarras", e.target.value.replace(/\D/g, ""))} />
        </div>
        <div className="campo" style={{ flex: 1 }}>
          <label htmlFor="inst-peso">Peso (kg)</label>
          <input id="inst-peso" data-testid="inst-peso" type="number" step="0.01" min="0"
            value={form.pesoKg} onChange={(e) => set("pesoKg", e.target.value)} />
        </div>
      </div>

      <div className="linha-campos">
        <div className="campo" style={{ flex: 1 }}>
          <label htmlFor="inst-altura">Altura (cm)</label>
          <input id="inst-altura" data-testid="inst-altura" type="number" step="0.1" min="0"
            value={form.alturaCm} onChange={(e) => set("alturaCm", e.target.value)} />
        </div>
        <div className="campo" style={{ flex: 1 }}>
          <label htmlFor="inst-largura">Largura (cm)</label>
          <input id="inst-largura" data-testid="inst-largura" type="number" step="0.1" min="0"
            value={form.larguraCm} onChange={(e) => set("larguraCm", e.target.value)} />
        </div>
        <div className="campo" style={{ flex: 1 }}>
          <label htmlFor="inst-profundidade">Profundidade (cm)</label>
          <input id="inst-profundidade" data-testid="inst-profundidade" type="number" step="0.1" min="0"
            value={form.profundidadeCm} onChange={(e) => set("profundidadeCm", e.target.value)} />
        </div>
      </div>

      {novo ? (
        <p style={{ fontSize: "0.85rem", color: "var(--cor-texto-suave)" }}>
          O valor de venda é calculado na primeira entrada de estoque: custo mais a margem do grupo (RN0013).
        </p>
      ) : (
        <div className="campo">
          <label htmlFor="inst-valor-venda">Valor de venda</label>
          <input id="inst-valor-venda" data-testid="inst-valor-venda" type="number" step="0.01" min="0"
            value={form.valorVenda} onChange={(e) => set("valorVenda", e.target.value)} />
          <small style={{ color: "var(--cor-texto-suave)" }} data-testid="valor-minimo"
            data-valor={valorMinimo ?? ""}>
            {valorMinimo === null
              ? "Sem custo registrado: o preço é definido na primeira entrada de estoque."
              : `Mínimo pela margem do grupo: ${formatarMoeda(valorMinimo)} `
                + `(maior custo ${formatarMoeda(instrumento.maiorCusto)} + ${Number(grupoEscolhido.margemPercentual)}%).`}
          </small>
        </div>
      )}

      {!novo && abaixoDoMinimo && (
        <div className="card card-pad" data-testid="bloco-autorizacao-gerente"
          style={{ background: "#fff8e6", border: "1px solid #e0c36a", marginBottom: ".75rem" }}>
          <p style={{ fontSize: "0.9rem", marginBottom: ".5rem" }}>
            Preço abaixo da margem do grupo. É necessária a autorização de um gerente de vendas (RN0014).
          </p>
          <div className="linha-campos">
            <div className="campo" style={{ flex: 1 }}>
              <label htmlFor="gerente-email">E-mail do gerente</label>
              <input id="gerente-email" data-testid="gerente-email" type="email" autoComplete="off"
                value={form.gerenteEmail} onChange={(e) => set("gerenteEmail", e.target.value)} />
            </div>
            <div className="campo" style={{ flex: 1 }}>
              <label htmlFor="gerente-senha">Senha do gerente</label>
              <input id="gerente-senha" data-testid="gerente-senha" type="password" autoComplete="new-password"
                value={form.gerenteSenha} onChange={(e) => set("gerenteSenha", e.target.value)} />
            </div>
          </div>
        </div>
      )}

      <div className="acoes-form">
        <button className="btn btn-primario" data-testid="btn-salvar-instrumento" disabled={salvando}>
          {novo ? "Cadastrar" : "Salvar alterações"}
        </button>
        <button type="button" className="btn btn-secundario" data-testid="btn-cancelar-instrumento"
          onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

// --------------------------------------------------------------------
// RF0012, RF0016, RN0015 e RN0017 — inativar ou ativar com motivo
// --------------------------------------------------------------------

function FormularioStatus({ instrumento, acao, onSalvo, onCancelar }) {
  const [opcoes, setOpcoes] = useState([]);
  const [categoria, setCategoria] = useState("");
  const [justificativa, setJustificativa] = useState("");
  const [erro, setErro] = useState("");

  const inativando = acao === "inativar";

  useEffect(() => {
    (inativando ? api.categoriasInativacao() : api.categoriasAtivacao())
      .then(setOpcoes)
      .catch((e) => setErro(e.message));
  }, [inativando]);

  async function confirmar(e) {
    e.preventDefault();
    setErro("");
    try {
      const salvo = inativando
        ? await api.inativarInstrumento(instrumento.id, categoria, justificativa)
        : await api.ativarInstrumento(instrumento.id, categoria, justificativa);
      onSalvo(salvo);
    } catch (e2) {
      setErro(e2.message);
    }
  }

  return (
    <form className="card card-pad" onSubmit={confirmar} style={{ marginBottom: "1rem", maxWidth: 620 }}
      data-testid="form-status-instrumento" data-acao={acao}>
      <h4>{inativando ? "Inativar" : "Ativar"} {instrumento.codigo} — {instrumento.nome}</h4>
      {erro && <div className="erro-form" data-testid="erro-status-instrumento">{erro}</div>}

      <div className="campo">
        <label htmlFor="status-categoria">Categoria {inativando ? "da inativação" : "da ativação"}</label>
        <select id="status-categoria" data-testid="status-categoria"
          value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Selecione…</option>
          {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
        </select>
      </div>
      <div className="campo">
        <label htmlFor="status-justificativa">Justificativa</label>
        <textarea id="status-justificativa" data-testid="status-justificativa" rows={2} maxLength={255}
          value={justificativa} onChange={(e) => setJustificativa(e.target.value)} />
        <small style={{ color: "var(--cor-texto-suave)" }}>Entre 10 e 255 caracteres.</small>
      </div>

      <div className="acoes-form">
        <button className={`btn ${inativando ? "btn-perigo" : "btn-primario"}`} data-testid="btn-confirmar-status">
          Confirmar {inativando ? "inativação" : "ativação"}
        </button>
        <button type="button" className="btn btn-secundario" data-testid="btn-cancelar-status" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

// --------------------------------------------------------------------
// Histórico de ativações e inativações
// --------------------------------------------------------------------

function HistoricoStatus({ instrumento, itens, onFechar }) {
  return (
    <div className="card card-pad" style={{ marginBottom: "1rem", maxWidth: 760 }}
      data-testid="historico-status" data-codigo={instrumento.codigo}>
      <h4>Histórico de status — {instrumento.codigo}</h4>
      {itens.length === 0
        ? <p style={{ fontSize: "0.9rem" }}>Nenhuma ativação ou inativação registrada.</p>
        : (
          <ul style={{ fontSize: "0.9rem", paddingLeft: "1.2rem" }}>
            {itens.map((h) => (
              <li key={h.id} data-testid="historico-item" data-tipo={h.tipo} data-categoria={h.categoria}
                data-automatica={h.automatica}>
                <strong>{h.tipo === "INATIVACAO" ? "Inativação" : "Ativação"}</strong>
                {h.automatica && " automática"} em {formatarDataHora(h.criadoEm)} — {h.categoriaRotulo}:{" "}
                <span data-testid="historico-justificativa">{h.justificativa}</span>
                {h.usuarioEmail && <> ({h.usuarioEmail})</>}
              </li>
            ))}
          </ul>
        )}
      <button type="button" className="btn btn-secundario btn-sm" data-testid="btn-fechar-historico" onClick={onFechar}>
        Fechar
      </button>
    </div>
  );
}
