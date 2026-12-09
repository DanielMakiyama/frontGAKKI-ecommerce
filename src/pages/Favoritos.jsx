import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { HeartOff } from "lucide-react";
import { api } from "../api/client";
import ProdutoCard from "../components/ProdutoCard";
import { useAuth } from "../context/AuthContext";
import { useFavoritos } from "../context/FavoritosContext";

/**
 * Favoritos — os instrumentos que o cliente curtiu.
 *
 * A lista de favoritos é só de IDs (ver FavoritosContext): de quem está
 * logado, vem da conta; de visitante, fica no navegador. Os dados de cada
 * instrumento vêm sempre frescos da API. Um GET /instrumentos traz quase
 * todos de uma vez; os que não aparecem nele (catálogo maior que a página,
 * ou instrumento inativado depois de curtido) são buscados um a um. O que a
 * API não devolve mais fica na tela como "não está mais à venda", com a
 * opção de remover, para o contador do cabeçalho nunca contar um item que
 * a página não mostra.
 */
export default function Favoritos() {
  const { usuario } = useAuth();
  const { favoritos, alternar, pronto, erroDeCarga, recarregar } = useFavoritos();

  // Os IDs são lidos uma vez, quando a lista fica pronta (logado, ela vem do
  // backend e não existe na primeira renderização). Descurtir aqui tira o
  // card da tela (a lista abaixo vem de `favoritos`), mas não dispara nova busca.
  const [idsAoAbrir, setIdsAoAbrir] = useState(null);
  if (pronto && !erroDeCarga && idsAoAbrir === null) setIdsAoAbrir(favoritos);

  const [produtos, setProdutos] = useState({});
  const [indisponiveis, setIndisponiveis] = useState([]);
  const [buscaConcluida, setBuscaConcluida] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (idsAoAbrir === null || idsAoAbrir.length === 0) return undefined;
    let cancelado = false;

    async function carregar() {
      try {
        const pagina = await api.listarInstrumentos({ size: 50 });
        const achados = {};
        (pagina.content || []).forEach((i) => { achados[i.id] = i; });

        const faltando = idsAoAbrir.filter((id) => !achados[id]);
        const respostas = await Promise.allSettled(faltando.map((id) => api.buscarInstrumento(id)));
        const fora = [];
        respostas.forEach((resposta, posicao) => {
          if (resposta.status === "fulfilled" && resposta.value) achados[faltando[posicao]] = resposta.value;
          else fora.push(faltando[posicao]);
        });

        if (cancelado) return;
        setProdutos(achados);
        setIndisponiveis(fora);
      } catch (e) {
        if (!cancelado) setErro(e.message);
      } finally {
        if (!cancelado) setBuscaConcluida(true);
      }
    }

    carregar();
    return () => { cancelado = true; };
  }, [idsAoAbrir]);

  const carregando = !erroDeCarga && (idsAoAbrir === null || (idsAoAbrir.length > 0 && !buscaConcluida));

  // O curtido mais recente primeiro.
  const recentes = [...favoritos].reverse();
  const visiveis = recentes.filter((id) => produtos[id]).map((id) => produtos[id]);
  const foraDeVenda = recentes.filter((id) => indisponiveis.includes(id));
  const total = favoritos.length;

  return (
    <div className="container">
      <div className="pagina-titulo">
        <h1>Favoritos</h1>
        {usuario ? (
          <p>Os instrumentos que você curtiu. Eles ficam salvos na sua conta, em qualquer aparelho.</p>
        ) : (
          <p>
            Os instrumentos que você curtiu. Sem entrar, eles ficam salvos só neste navegador;{" "}
            <Link to="/login">entre na sua conta</Link> para levá-los com você.
          </p>
        )}
      </div>

      {erro && <div className="erro-form">{erro}</div>}

      {erroDeCarga ? (
        <div className="estado-vazio" data-testid="favoritos-erro">
          <HeartOff size={40} strokeWidth={1.3} />
          <p>Não foi possível carregar seus favoritos agora.</p>
          <button type="button" className="btn btn-primario btn-sm" onClick={recarregar}>Tentar de novo</button>
        </div>
      ) : total === 0 && !carregando ? (
        <div className="estado-vazio" data-testid="favoritos-vazio">
          <HeartOff size={40} strokeWidth={1.3} />
          <p>Você ainda não curtiu nenhum instrumento.</p>
          <p className="estado-vazio-dica">Toque no coração de um instrumento para guardá-lo aqui.</p>
          <Link to="/catalogo" className="btn btn-primario btn-sm">Ver o catálogo</Link>
        </div>
      ) : carregando ? (
        <div className="grade-produtos" aria-hidden="true">
          {(idsAoAbrir ?? [0, 1, 2]).slice(0, 6).map((id) => (
            <div key={id} className="card produto-card-esqueleto">
              <div className="esqueleto esqueleto-midia" />
              <div className="conteudo">
                <div className="esqueleto esqueleto-linha curta" />
                <div className="esqueleto esqueleto-linha" />
                <div className="esqueleto esqueleto-linha media" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <section aria-label="Instrumentos favoritos">
          <div className="barra-resultados">
            <p className="contagem-resultados" aria-live="polite" data-testid="favoritos-contagem">
              <strong>{total}</strong> {total === 1 ? "instrumento curtido" : "instrumentos curtidos"}
            </p>
          </div>

          {foraDeVenda.length > 0 && (
            <ul className="favoritos-fora-de-venda" data-testid="favoritos-fora-de-venda">
              {foraDeVenda.map((id) => (
                <li key={id}>
                  <span>Um instrumento que você curtiu não está mais à venda.</span>
                  <button type="button" className="btn btn-secundario btn-sm" onClick={() => alternar(id)}>
                    Remover dos favoritos
                  </button>
                </li>
              ))}
            </ul>
          )}

          {visiveis.length > 0 && (
            <div className="grade-produtos" data-testid="grade-favoritos">
              {visiveis.map((i) => (
                <ProdutoCard key={i.id} produto={i} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
