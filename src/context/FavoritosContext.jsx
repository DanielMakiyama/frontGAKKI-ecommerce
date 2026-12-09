import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "./AuthContext";

/**
 * FavoritosContext — lista de desejos.
 *
 * De quem é a lista depende de quem está usando:
 *
 *  - Cliente logado: a lista é DA CONTA, guardada no backend
 *    (/clientes/me/favoritos). Trocar de conta troca de lista, e ela
 *    acompanha o cliente em qualquer navegador ou aparelho.
 *  - Visitante: não há conta para guardar, então a lista fica no
 *    localStorage deste navegador. Ao entrar na conta, o que foi curtido
 *    como visitante é passado para a conta e a lista local é esvaziada.
 *  - Administrador: não tem lista de favoritos (não compra).
 *
 * O estado é uma lista de IDs (`[1, 7, 8]`), do mais antigo ao mais recente,
 * e não os objetos dos produtos. Guardar só o ID evita que preço ou estoque
 * salvos hoje fiquem desatualizados amanhã — quem exibe o produto sempre
 * busca os dados frescos na API.
 */

const CHAVE_STORAGE = "gakki_favoritos";
const FavoritosContext = createContext(null);

/** Leitura tolerante: navegação anônima ou JSON corrompido não podem
 *  derrubar o app inteiro na primeira renderização. */
function lerDoStorage() {
  try {
    const bruto = localStorage.getItem(CHAVE_STORAGE);
    const lista = bruto ? JSON.parse(bruto) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function gravarNoStorage(lista) {
  try {
    localStorage.setItem(CHAVE_STORAGE, JSON.stringify(lista));
  } catch {
    /* cota cheia ou storage bloqueado: o app segue, só não persiste */
  }
}

/** O backend devolve do mais recente ao mais antigo; aqui a ordem é a inversa. */
function dosMaisAntigosAosMaisRecentes(resposta) {
  return [...(resposta?.instrumentoIds ?? [])].reverse();
}

export function FavoritosProvider({ children }) {
  const { usuario, isAdmin } = useAuth();
  const ehCliente = Boolean(usuario) && !isAdmin;

  // Logado, a lista começa vazia e é preenchida pelo backend; visitante lê o
  // localStorage uma única vez, na montagem.
  const [favoritos, setFavoritos] = useState(() => (usuario ? [] : lerDoStorage()));
  const [pronto, setPronto] = useState(!ehCliente);
  const [erroDeCarga, setErroDeCarga] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [aviso, setAviso] = useState("");

  // `atual` espelha o estado para as funções que decidem "curtir ou descurtir"
  // sem esperar a próxima renderização (dois cliques rápidos).
  const atual = useRef(favoritos);
  // Quem está logado agora. Chamadas enfileiradas por uma conta que já saiu
  // são descartadas: nunca podem cair na conta seguinte.
  const sessaoRef = useRef(usuario);
  // Curtir e descurtir vão ao backend em fila, na ordem dos cliques.
  const fila = useRef(Promise.resolve());
  const pendentes = useRef(0);

  const definir = useCallback((lista) => {
    atual.current = lista;
    setFavoritos(lista);
  }, []);

  // Carrega a lista de quem entrou (ou sai dela, quem saiu).
  useEffect(() => {
    sessaoRef.current = usuario;
    let cancelado = false;
    setAviso("");

    if (!ehCliente) {
      // Visitante: a lista do navegador. Administrador: nenhuma.
      definir(usuario ? [] : lerDoStorage());
      setErroDeCarga(false);
      setPronto(true);
      return undefined;
    }

    definir([]);
    setErroDeCarga(false);
    setPronto(false);

    (async () => {
      try {
        let resposta = await api.meusFavoritos();
        let naConta = resposta?.instrumentoIds ?? [];

        // O que foi curtido como visitante passa para a conta. 404 = o
        // instrumento já não está à venda: descarta. Outra falha (rede)
        // mantém a lista local para a próxima tentativa; repetir é inofensivo.
        const locais = lerDoStorage();
        const paraEnviar = locais.filter((id) => !naConta.includes(id));
        let enviouTudo = true;
        for (const id of paraEnviar) {
          if (cancelado) return;
          try {
            await api.favoritar(id);
          } catch (e) {
            if (e.status !== 404) enviouTudo = false;
          }
        }
        if (paraEnviar.length > 0) {
          resposta = await api.meusFavoritos();
          naConta = resposta?.instrumentoIds ?? [];
        }
        if (cancelado) return;
        if (locais.length > 0 && enviouTudo) gravarNoStorage([]);

        definir(dosMaisAntigosAosMaisRecentes({ instrumentoIds: naConta }));
        setPronto(true);
      } catch {
        if (cancelado) return;
        setErroDeCarga(true);
        setPronto(true);
      }
    })();

    return () => { cancelado = true; };
  }, [usuario, ehCliente, tentativa, definir]);

  // Avisos somem sozinhos.
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(""), 4000);
    return () => clearTimeout(t);
  }, [aviso]);

  const recarregar = useCallback(() => setTentativa((n) => n + 1), []);

  // Refaz a lista a partir do backend depois de uma falha. Só aplica se não há
  // curtida nova a caminho, para não apagar o que o cliente acabou de tocar.
  const sincronizar = useCallback(async (sessao) => {
    try {
      const resposta = await api.meusFavoritos();
      if (sessaoRef.current !== sessao || pendentes.current > 0) return;
      definir(dosMaisAntigosAosMaisRecentes(resposta));
    } catch {
      /* sem conexão: segue com o que a tela mostra */
    }
  }, [definir]);

  const habilitado = !usuario || (ehCliente && pronto && !erroDeCarga);

  const alternar = useCallback((id) => {
    const lista = atual.current;
    const jaCurtido = lista.includes(id);
    const proxima = jaCurtido ? lista.filter((x) => x !== id) : [...lista, id];

    // Visitante: só o navegador.
    if (!usuario) {
      definir(proxima);
      gravarNoStorage(proxima);
      return;
    }
    // Administrador, ou cliente cuja lista ainda não chegou: sem efeito.
    if (!habilitado) return;

    // Cliente: a tela muda na hora e o backend acompanha, na ordem dos cliques.
    const sessao = usuario;
    definir(proxima);
    pendentes.current += 1;
    fila.current = fila.current.then(async () => {
      try {
        if (sessaoRef.current !== sessao) return;
        try {
          await (jaCurtido ? api.desfavoritar(id) : api.favoritar(id));
        } catch {
          if (sessaoRef.current !== sessao) return;
          setAviso("Não foi possível salvar o favorito. Tente de novo.");
          // Último clique pendente: desfaz já. Se há outros a caminho, quem
          // desfaz é a sincronização que entra no fim da fila.
          if (pendentes.current === 1) {
            const agora = atual.current;
            definir(jaCurtido
              ? (agora.includes(id) ? agora : [...agora, id])
              : agora.filter((x) => x !== id));
          }
          fila.current = fila.current.then(() => sincronizar(sessao));
        }
      } finally {
        pendentes.current -= 1;
      }
    });
  }, [usuario, habilitado, definir, sincronizar]);

  const ehFavorito = useCallback((id) => favoritos.includes(id), [favoritos]);

  // useMemo aqui evita que TODO consumidor do contexto re-renderize a
  // cada render do provider por causa de um objeto novo.
  const valor = useMemo(
    () => ({
      favoritos,
      alternar,
      ehFavorito,
      total: favoritos.length,
      pronto,
      erroDeCarga,
      recarregar,
      habilitado,
    }),
    [favoritos, alternar, ehFavorito, pronto, erroDeCarga, recarregar, habilitado]
  );

  return (
    <FavoritosContext.Provider value={valor}>
      {children}
      {aviso && <div className="aviso-favoritos" role="status" data-testid="aviso-favoritos">{aviso}</div>}
    </FavoritosContext.Provider>
  );
}

export function useFavoritos() {
  const contexto = useContext(FavoritosContext);
  if (!contexto) throw new Error("useFavoritos precisa estar dentro de <FavoritosProvider>");
  return contexto;
}
