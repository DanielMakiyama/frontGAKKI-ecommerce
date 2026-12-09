import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PackageX, X } from "lucide-react";
import { api } from "../api/client";
import ProdutoCard from "../components/ProdutoCard";
import FiltrosCatalogo, { FAIXAS_PRECO } from "../components/FiltrosCatalogo";
import { unidadesDisponiveis } from "../utils/disponibilidade";

// Compara texto sem depender de acento nem de maiúscula: "violao" acha "Violão".
const normalizar = (texto) =>
  String(texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const FILTROS_VAZIOS = {
  busca: "",
  categoriaId: "",
  fabricante: "",
  faixaPreco: "",
  somenteEstoque: false,
};

const ORDENACOES = [
  { id: "relevancia", rotulo: "Relevância" },
  { id: "menor-preco", rotulo: "Menor preço" },
  { id: "maior-preco", rotulo: "Maior preço" },
  { id: "nome", rotulo: "Nome (A–Z)" },
  { id: "lancamento", rotulo: "Mais recentes" },
];

export default function Catalogo() {
  const [instrumentos, setInstrumentos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [fabricantes, setFabricantes] = useState([]);

  // A categoria também vive na URL (`/catalogo?categoria=3`), para que os
  // atalhos da home abram a vitrine já filtrada e o link seja
  // compartilhável. Os demais filtros são refinamento de sessão e ficam
  // só no state — colocar tudo na URL deixaria o endereço ilegível.
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtros, setFiltros] = useState(() => ({
    ...FILTROS_VAZIOS,
    categoriaId: searchParams.get("categoria") || "",
  }));
  const [ordenacao, setOrdenacao] = useState("relevancia");

  // Mão inversa: mexer nos chips reescreve a URL. `replace: true` evita
  // encher o histórico — o botão voltar não deve percorrer cada filtro.
  useEffect(() => {
    const naUrl = searchParams.get("categoria") || "";
    if (naUrl === filtros.categoriaId) return;
    const proximo = new URLSearchParams(searchParams);
    if (filtros.categoriaId) proximo.set("categoria", filtros.categoriaId);
    else proximo.delete("categoria");
    setSearchParams(proximo, { replace: true });
  }, [filtros.categoriaId, searchParams, setSearchParams]);

  const [carregando, setCarregando] = useState(true);
  const [categoriasCarregadas, setCategoriasCarregadas] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    api.listarCategorias().then(setCategorias).catch(() => {}).finally(() => setCategoriasCarregadas(true));
    api.listarFabricantes().then(setFabricantes).catch(() => {});
  }, []);

  /**
   * Todos os filtros e a ordenação são aplicados aqui, no navegador,
   * sobre a lista que a API devolve uma única vez.
   *
   * O GET /instrumentos do backend só pagina: ele ignora `nome` e
   * `categoriaId` na URL. Por isso o catálogo NÃO manda filtro nenhum
   * para a API — mandava, e o chip "Guitarras" mostrava tudo do mesmo
   * jeito. A busca também não precisa mais de debounce: filtrar uma
   * lista que já está na memória é instantâneo.
   *
   * Isso só é honesto porque o catálogo cabe numa página (size: 50).
   * Quando passar disso, filtros e ordenação precisam virar query
   * params no backend — senão a paginação passa a filtrar só o pedaço
   * visível.
   */
  useEffect(() => {
    api
      .listarInstrumentos({ size: 50 })
      .then((page) => setInstrumentos(page.content || []))
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
  }, []);

  // `instrumento.categorias` traz os NOMES (a API devolve lista de texto),
  // enquanto o chip guarda o id: a ponte é a lista de categorias.
  const nomeCategoriaFiltrada = categorias.find((c) => String(c.id) === filtros.categoriaId)?.nome;

  // Quem chega por `?categoria=` precisa esperar a lista de categorias
  // para saber qual nome filtrar; sem isso a vitrine piscaria completa.
  const aguardando = carregando || (filtros.categoriaId !== "" && !categoriasCarregadas);

  const visiveis = useMemo(() => {
    const faixa = FAIXAS_PRECO.find((f) => f.id === filtros.faixaPreco) || FAIXAS_PRECO[0];
    const busca = normalizar(filtros.busca);

    const lista = instrumentos.filter((i) => {
      if (busca && !normalizar(i.nome).includes(busca)) return false;
      if (filtros.categoriaId && !(i.categorias ?? []).includes(nomeCategoriaFiltrada)) return false;
      const preco = i.valorVenda ?? 0;
      if (preco < faixa.min || preco > faixa.max) return false;
      if (filtros.fabricante && i.fabricante !== filtros.fabricante) return false;
      if (filtros.somenteEstoque && unidadesDisponiveis(i) === 0) return false;
      return true;
    });

    // Cópia antes de ordenar: sort() altera o array no lugar, e mexer
    // no array do state direto é bug garantido.
    const ordenada = [...lista];
    if (ordenacao === "menor-preco") ordenada.sort((a, b) => a.valorVenda - b.valorVenda);
    if (ordenacao === "maior-preco") ordenada.sort((a, b) => b.valorVenda - a.valorVenda);
    if (ordenacao === "nome") ordenada.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    if (ordenacao === "lancamento") ordenada.sort((a, b) => (b.anoFabricacao || 0) - (a.anoFabricacao || 0));

    return ordenada;
  }, [instrumentos, filtros.busca, filtros.categoriaId, nomeCategoriaFiltrada, filtros.faixaPreco, filtros.fabricante, filtros.somenteEstoque, ordenacao]);

  const temFiltroAtivo = useMemo(
    () => Object.keys(FILTROS_VAZIOS).some((k) => filtros[k] !== FILTROS_VAZIOS[k]),
    [filtros]
  );

  // Chips do que está filtrado, cada um com seu próprio "remover".
  const chipsAtivos = useMemo(() => {
    const chips = [];
    if (filtros.busca) chips.push({ campo: "busca", rotulo: `"${filtros.busca}"` });
    if (filtros.categoriaId) {
      const nome = categorias.find((c) => String(c.id) === filtros.categoriaId)?.nome;
      if (nome) chips.push({ campo: "categoriaId", rotulo: nome });
    }
    if (filtros.faixaPreco) {
      const faixa = FAIXAS_PRECO.find((f) => f.id === filtros.faixaPreco);
      if (faixa) chips.push({ campo: "faixaPreco", rotulo: faixa.rotulo });
    }
    if (filtros.fabricante) chips.push({ campo: "fabricante", rotulo: filtros.fabricante });
    if (filtros.somenteEstoque) chips.push({ campo: "somenteEstoque", rotulo: "Em estoque" });
    return chips;
  }, [filtros, categorias]);

  function removerChip(campo) {
    setFiltros((f) => ({ ...f, [campo]: FILTROS_VAZIOS[campo] }));
  }

  return (
    <div className="container">
      <div className="pagina-titulo">
        <h1>Catálogo</h1>
        <p>Instrumentos musicais selecionados para cada estilo e nível.</p>
      </div>

      <div className="catalogo-layout">
        <FiltrosCatalogo
          categorias={categorias}
          fabricantes={fabricantes}
          filtros={filtros}
          aoMudar={setFiltros}
          aoLimpar={() => setFiltros(FILTROS_VAZIOS)}
          temFiltroAtivo={temFiltroAtivo}
        />

        <section aria-label="Resultados">
          <div className="barra-resultados">
            <p className="contagem-resultados" aria-live="polite">
              {aguardando ? "Buscando instrumentos…" : (
                <>
                  <strong>{visiveis.length}</strong>{" "}
                  {visiveis.length === 1 ? "instrumento encontrado" : "instrumentos encontrados"}
                </>
              )}
            </p>

            <div className="ordenacao">
              <label htmlFor="ordenacao-catalogo">Ordenar por</label>
              <select
                id="ordenacao-catalogo"
                className="select-filtro"
                value={ordenacao}
                onChange={(e) => setOrdenacao(e.target.value)}
              >
                {ORDENACOES.map((o) => (
                  <option key={o.id} value={o.id}>{o.rotulo}</option>
                ))}
              </select>
            </div>
          </div>

          {chipsAtivos.length > 0 && (
            <div className="filtros-ativos">
              {chipsAtivos.map((chip) => (
                <button
                  key={chip.campo}
                  type="button"
                  className="tag-filtro"
                  onClick={() => removerChip(chip.campo)}
                  aria-label={`Remover filtro ${chip.rotulo}`}
                >
                  {chip.rotulo}
                  <X size={13} strokeWidth={2.5} />
                </button>
              ))}
            </div>
          )}

          {erro && <div className="erro-form">{erro}</div>}

          {aguardando ? (
            // Esqueleto no formato do card: a página não "pula" quando
            // os dados chegam, e a espera parece mais curta.
            <div className="grade-produtos" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="card produto-card-esqueleto">
                  <div className="esqueleto esqueleto-midia" />
                  <div className="conteudo">
                    <div className="esqueleto esqueleto-linha curta" />
                    <div className="esqueleto esqueleto-linha" />
                    <div className="esqueleto esqueleto-linha media" />
                  </div>
                </div>
              ))}
            </div>
          ) : visiveis.length === 0 ? (
            <div className="estado-vazio">
              <PackageX size={40} strokeWidth={1.3} />
              <p>Nenhum instrumento encontrado com esses filtros.</p>
              {temFiltroAtivo && (
                <button className="btn btn-secundario btn-sm" onClick={() => setFiltros(FILTROS_VAZIOS)}>
                  Limpar filtros
                </button>
              )}
            </div>
          ) : (
            <div className="grade-produtos" data-testid="grade-produtos">
              {visiveis.map((i) => (
                <ProdutoCard key={i.id} produto={i} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
