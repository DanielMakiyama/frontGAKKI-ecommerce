import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { usuario } = useAuth();
  const [carrinho, setCarrinho] = useState(null);
  const [carregando, setCarregando] = useState(false);

  /*
   * RN0032 — ajustes de estoque ainda não vistos pelo cliente.
   *
   * O backend devolve os ajustes UMA vez: na leitura que os fez. Se essa
   * leitura for a do cabeçalho, a tela do carrinho já não os receberia.
   * Por isso ficam guardados aqui até o cliente dispensar o aviso. Por
   * instrumento: ajustado duas vezes, vale a quantidade anterior do
   * primeiro ajuste e a atual do último.
   */
  const [ajustesDeEstoque, setAjustesDeEstoque] = useState([]);

  const receber = useCallback((data) => {
    setCarrinho(data);
    const novos = data?.ajustesDeEstoque ?? [];
    if (novos.length === 0) return;

    setAjustesDeEstoque((pendentes) => {
      const porInstrumento = new Map(pendentes.map((a) => [a.instrumentoId, a]));
      for (const ajuste of novos) {
        const anterior = porInstrumento.get(ajuste.instrumentoId);
        porInstrumento.set(ajuste.instrumentoId, anterior
          ? { ...ajuste, quantidadeAnterior: anterior.quantidadeAnterior }
          : ajuste);
      }
      return [...porInstrumento.values()];
    });
  }, []);

  const dispensarAjustes = useCallback(() => setAjustesDeEstoque([]), []);

  // Outro usuário no mesmo navegador não herda o aviso de quem saiu.
  useEffect(() => { if (!usuario) setAjustesDeEstoque([]); }, [usuario]);

  const recarregar = useCallback(async () => {
    if (!usuario) return setCarrinho(null);
    setCarregando(true);
    try {
      receber(await api.verCarrinho());
    } finally {
      setCarregando(false);
    }
  }, [usuario, receber]);

  const adicionar = useCallback(async (instrumentoId, quantidade = 1) => {
    const data = await api.adicionarAoCarrinho(instrumentoId, quantidade);
    setCarrinho(data);
    return data;
  }, []);

  const atualizarQuantidade = useCallback(async (itemId, quantidade) => {
    const data = await api.atualizarQuantidadeCarrinho(itemId, quantidade);
    setCarrinho(data);
  }, []);

  const remover = useCallback(async (itemId) => {
    await api.removerDoCarrinho(itemId);
    await recarregar();
  }, [recarregar]);

  /*
   * RNF0042 — itens retirados do carrinho pela expiração do prazo (RN0045).
   *
   * As três rotas devolvem o carrinho já recalculado, então basta guardar
   * a resposta: não há um segundo GET, e com ele a janela em que a tela
   * mostraria um estado e o servidor já teria outro.
   */
  const restaurarRetirado = useCallback(async (itemRetiradoId) => {
    setCarrinho(await api.restaurarItemRetirado(itemRetiradoId));
  }, []);

  const descartarRetirado = useCallback(async (itemRetiradoId) => {
    setCarrinho(await api.descartarItemRetirado(itemRetiradoId));
  }, []);

  const descartarRetirados = useCallback(async () => {
    setCarrinho(await api.descartarItensRetirados());
  }, []);

  const totalItens = carrinho?.itens?.reduce((acc, i) => acc + i.quantidade, 0) || 0;

  return (
    <CartContext.Provider
      value={{
        carrinho,
        carregando,
        recarregar,
        adicionar,
        atualizarQuantidade,
        remover,
        restaurarRetirado,
        descartarRetirado,
        descartarRetirados,
        ajustesDeEstoque,
        dispensarAjustes,
        totalItens,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
