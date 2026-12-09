import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import IconeInstrumento from "./IconeInstrumento";
import { useFavoritos } from "../context/FavoritosContext";
import { maxParcelas } from "../utils/parcelamento";
import { estaReservado, unidadesDisponiveis } from "../utils/disponibilidade";

export const formatarBRL = (valor) =>
  (valor ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * ProdutoCard — unidade da vitrine. Recebe o produto pronto e não sabe
 * de onde ele veio (catálogo, busca, "relacionados"), então serve em
 * qualquer listagem.
 *
 * Sobre a área clicável: o card inteiro leva ao produto, mas NÃO está
 * embrulhado num <a>. Botão dentro de link é HTML inválido e quebra o
 * favoritar. A solução é o "link de cobertura": o <Link> fica só no
 * título e um pseudo-elemento `::after` dele se estica por cima do card
 * (ver `.link-cobertura` no CSS). Resultado: um único link no leitor de
 * tela, o card todo clicável, e o coração fica acima na pilha (z-index)
 * para receber o próprio clique.
 */
export default function ProdutoCard({ produto }) {
  const { ehFavorito, alternar, habilitado } = useFavoritos();

  const favorito = ehFavorito(produto.id);
  const categoriaPrincipal = [...produto.categorias][0] || "Instrumento";
  // Só anuncia o que o checkout aceita: até 10x, parcela de ao menos R$ 10,00.
  const parcelas = maxParcelas(produto.valorVenda);
  // Anuncia o que dá para comprar agora, não o estoque físico.
  const disponivel = unidadesDisponiveis(produto);
  const semEstoque = disponivel === 0;
  const poucasUnidades = !semEstoque && disponivel <= 5;

  return (
    <article
      className={`card produto-card${semEstoque ? " esgotado" : ""}`}
      data-testid="produto-card"
      data-produto-id={produto.id}
    >
      <div className="produto-midia">
        <IconeInstrumento categoria={categoriaPrincipal} />

        {semEstoque && (
          <span className="selo selo-esgotado" data-testid="selo-esgotado">
            {estaReservado(produto) ? "Indisponível" : "Esgotado"}
          </span>
        )}
        {poucasUnidades && (
          <span className="selo selo-alerta" data-testid="selo-alerta">
            {disponivel === 1 ? "Última unidade" : `Restam ${disponivel}`}
          </span>
        )}

        <button
          type="button"
          className={`btn-favorito${favorito ? " ativo" : ""}`}
          onClick={() => alternar(produto.id)}
          disabled={!habilitado}
          aria-pressed={favorito}
          aria-label={favorito ? `Remover ${produto.nome} dos favoritos` : `Favoritar ${produto.nome}`}
        >
          <Heart size={17} strokeWidth={2} />
        </button>
      </div>

      <div className="conteudo">
        <span className="categoria-tag">{categoriaPrincipal}</span>

        <h3>
          <Link to={`/produtos/${produto.id}`} className="link-cobertura" data-testid="produto-card-link">
            {produto.nome}
          </Link>
        </h3>

        <span className="fabricante">{produto.fabricante}</span>

        <div className="bloco-preco">
          <span className="preco" data-testid="produto-card-preco">{formatarBRL(produto.valorVenda)}</span>
          {parcelas > 1 && (
            <span className="parcelamento">
              ou {parcelas}x de {formatarBRL(produto.valorVenda / parcelas)} sem juros
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
