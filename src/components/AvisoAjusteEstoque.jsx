import { AlertTriangle } from "lucide-react";

/*
 * RN0032 — aviso de que o estoque mudou e o carrinho foi atualizado.
 *
 * Quem ajusta é o backend, na leitura do carrinho: este componente só
 * apresenta a lista que veio em `ajustesDeEstoque`. Usa o mesmo fundo
 * de aviso dos itens retirados (RNF0042): o cliente não errou nada, só
 * precisa saber que a quantidade ou o total mudaram.
 */
export default function AvisoAjusteEstoque({ ajustes, aoDispensar }) {
  if (!ajustes || ajustes.length === 0) return null;

  return (
    <section
      className="card card-pad aviso-retirados"
      data-testid="aviso-ajuste-estoque"
      aria-label="Mudança na disponibilidade dos itens"
      role="alert"
    >
      <div className="aviso-retirados-topo">
        <p className="aviso-retirados-titulo">
          <AlertTriangle size={17} strokeWidth={1.9} />
          A disponibilidade em estoque mudou desde que você adicionou {ajustes.length === 1 ? "este item" : "estes itens"},
          e o carrinho foi atualizado automaticamente. Confira o novo total antes de finalizar.
        </p>
        <button className="btn btn-secundario btn-sm" data-testid="btn-dispensar-ajuste" onClick={aoDispensar}>
          Entendi
        </button>
      </div>

      <ul className="lista-retirados">
        {ajustes.map((ajuste) => (
          <li
            key={ajuste.instrumentoId}
            data-testid="ajuste-estoque"
            data-instrumento-id={ajuste.instrumentoId}
            data-removido={ajuste.removido ? "true" : "false"}
            data-quantidade-atual={ajuste.quantidadeAtual}
          >
            <span className="retirado-nome">{ajuste.nomeInstrumento}</span>
            <span className="retirado-valor">
              {ajuste.removido
                ? "removido do carrinho: não há mais unidades disponíveis"
                : `quantidade ajustada de ${ajuste.quantidadeAnterior} para ${ajuste.quantidadeAtual}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
