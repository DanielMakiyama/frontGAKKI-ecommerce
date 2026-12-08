import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => {
    const nome = localStorage.getItem("gakki_nome");
    const perfil = localStorage.getItem("gakki_perfil");
    const token = localStorage.getItem("gakki_token");
    return token ? { nome, perfil, token } : null;
  });

  // O refresh token acompanha o token de acesso: é ele que o client.js usa
  // para renovar a sessão quando o de acesso vence (15 min). Sempre gravado
  // ou removido junto, para nunca sobrar um refresh de outra conta.
  function login(nome, perfil, token, refreshToken) {
    localStorage.setItem("gakki_token", token);
    if (refreshToken) localStorage.setItem("gakki_refresh", refreshToken);
    else localStorage.removeItem("gakki_refresh");
    localStorage.setItem("gakki_nome", nome);
    localStorage.setItem("gakki_perfil", perfil);
    setUsuario({ nome, perfil, token });
  }

  function logout() {
    localStorage.removeItem("gakki_token");
    localStorage.removeItem("gakki_refresh");
    localStorage.removeItem("gakki_nome");
    localStorage.removeItem("gakki_perfil");
    setUsuario(null);
  }

  // O client.js avisa por aqui quando não conseguiu renovar a sessão (refresh
  // token vencido ou recusado). Ele já limpou o localStorage; falta a tela
  // refletir: sem `usuario`, a RotaProtegida leva ao login.
  useEffect(() => {
    const aoExpirar = () => setUsuario(null);
    window.addEventListener("gakki:sessao-expirada", aoExpirar);
    return () => window.removeEventListener("gakki:sessao-expirada", aoExpirar);
  }, []);

  const isAdmin = usuario?.perfil === "ADMINISTRADOR" || usuario?.perfil === "GERENTE_VENDAS";

  return (
    <AuthContext.Provider value={{ usuario, login, logout, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
