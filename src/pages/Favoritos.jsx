import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { HeartOff } from "lucide-react";
import { api } from "../api/client";
import ProdutoCard from "../components/ProdutoCard";
import { useFavoritos } from "../context/FavoritosContext";

/**
 * Favoritos — os instrumentos que o cliente curtiu.
 *
 * A lista de favoritos é só de IDs, guardada no navegador (ver
 * FavoritosContext); os dados de cada instrumento vêm sempre frescos da
 * API. Um GET /instrumentos traz quase todos de uma vez; os que não
 * aparecem nele (catálogo maior que a página, ou instrumento inativado
 * depois de curtido) são buscados um a um. O que a API não devolve mais
 * fica na tela como "não está mais à venda", com a opção de remover, para
 * o contador do cabeçalho nunca contar um item que a página não mostra.
 */
export default function Favoritos() {
  const { favoritos, alternar } = useFavoritos();

  // Os IDs são lidos uma vez, ao abrir. Descurtir aqui tira o card da tela
  // (a lista abaixo vem de `favoritos`), mas não dispara nova busca.
  const [idsAoAbrir] = useState(favoritos);
  const [produtos, setProdutos] = useState({});
  const [indisponiveis, setIndisponiveis] = useState([]);
  const [carregando, setCarregando] = useState(idsAoAbrir.length > 0);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (idsAoAbrir.length === 0) return undefined;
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
        if (!cancelado) setCarregando(false);
      }
    }

    carregar();
    return () => { cancelado = true; };
  }, [idsAoAbrir]);

  // O curtido mais recente primeiro.
  const recentes = [...favoritos].reverse();
  const visiveis = recentes.filter((id) => produtos[id]).map((id) => produtos[id]);
  const foraDeVenda = recentes.filter((id) => indisponiveis.includes(id));
  const total = favoritos.length;

  return (
    <div className="container">
      <div className="pagina-titulo">
        <h1>Favoritos</h1>
        <p>Os instrumentos que você curtiu. Eles ficam salvos neste navegador.</p>
      </div>

      {erro && <div className="erro-form">{erro}</div>}

      {total === 0 ? (
        <div className="estado-vazio" data-testid="favoritos-vazio">
          <HeartOff size={40} strokeWidth={1.3} />
          <p>Você ainda não curtiu nenhum instrumento.</p>
          <p className="estado-vazio-dica">Toque no coração de um instrumento para guardá-lo aqui.</p>
          <Link to="/catalogo" className="btn btn-primario btn-sm">Ver o catálogo</Link>
        </div>
      ) : carregando ? (
        <div className="grade-produtos" aria-hidden="true">
          {idsAoAbrir.slice(0, 6).map((id) => (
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
