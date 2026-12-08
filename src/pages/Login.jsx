import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, User } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

/**
 * Contas de demonstração.
 *
 * Os perfis abaixo são um clique, para apresentação: digitar credencial
 * em demonstração só gera erro de digitação e tempo perdido. Quem criou
 * conta própria entra pelo formulário de e-mail e senha, que fica acima
 * deles — sem ele, depois de sair (ou de a sessão expirar) não haveria
 * como voltar para a conta criada.
 *
 * A senha viaja junto porque o backend real a verifica (BCrypt, RNF0033)
 * — o mock aceitava qualquer coisa. Para quem assiste, nada muda: segue
 * um clique. Credencial em código só é aceitável porque estas são contas
 * de demonstração do seed (V999), sem dado real de ninguém.
 *
 * Os e-mails existem no `V999__seed_dev.sql`.
 */
const CONTAS_DEMO = [
  {
    id: "cliente",
    email: "cliente@gakkistore.com",
    senha: "Cliente@2026",
    rotulo: "Entrar como cliente",
    descricao: "Navega no catálogo, compra, acompanha pedidos e trocas.",
    Icone: User,
    destino: "/catalogo",
  },
  {
    id: "admin",
    email: "admin@gakkistore.com",
    senha: "Admin@2026",
    rotulo: "Entrar como administrador",
    descricao: "Painel de vendas, estoque, trocas e cadastro de produtos.",
    Icone: LayoutDashboard,
    destino: "/admin",
  },
];

// RNF0044 — clientes do V1002, com históricos e preferências distintos.
const CONTAS_CHATBOT = [
  { id: "lucas", nome: "Lucas Ferreira", email: "lucas.ferreira@example.com", perfil: "Guitarra e pedais · Rock e Blues" },
  { id: "carla", nome: "Carla Mendes", email: "carla.mendes@example.com", perfil: "Teclado e home studio · Eletrônica e Pop" },
  { id: "rafael", nome: "Rafael Costa", email: "rafael.costa@example.com", perfil: "Baixo · Funk e Rock" },
  { id: "ana", nome: "Ana Ribeiro", email: "ana.ribeiro@example.com", perfil: "Violão, iniciante · MPB" },
].map((c) => ({ ...c, senha: "Senha@2026", destino: "/catalogo" }));

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Guarda QUAL conta está entrando, não um booleano: assim só o botão
  // clicado mostra "Entrando…" — com um booleano os dois piscariam.
  const [entrando, setEntrando] = useState(null);
  const [erro, setErro] = useState("");

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");

  // Chegou aqui porque a sessão expirou (o client.js deixa o aviso gravado
  // antes de a RotaProtegida redirecionar). A marca só é apagada depois de
  // montar, para o aviso aparecer mesmo com o StrictMode renderizando duas vezes.
  const [sessaoExpirou] = useState(() => {
    try { return sessionStorage.getItem("gakki_sessao_expirada") === "1"; } catch { return false; }
  });
  useEffect(() => {
    try { sessionStorage.removeItem("gakki_sessao_expirada"); } catch { /* sem sessionStorage */ }
  }, []);

  async function autenticar(idDoBotao, emailConta, senhaConta, destinoPadrao) {
    setErro("");
    setEntrando(idDoBotao);
    try {
      const resp = await api.login(emailConta, senhaConta);
      login(resp.nome, resp.perfil, resp.token, resp.refreshToken);
      // `state.from` tem prioridade: quem foi barrado tentando abrir uma
      // página específica volta para ela, não para o destino padrão.
      navigate(location.state?.from || destinoPadrao(resp));
    } catch (e) {
      setErro(e.message);
      setEntrando(null);
    }
  }

  function acessar(conta) {
    return autenticar(conta.id, conta.email, conta.senha, () => conta.destino);
  }

  function entrarComConta(evento) {
    evento.preventDefault();
    const ehAdmin = (resp) => resp.perfil === "ADMINISTRADOR" || resp.perfil === "GERENTE_VENDAS";
    return autenticar("formulario", email.trim(), senha, (resp) => (ehAdmin(resp) ? "/admin" : "/catalogo"));
  }

  return (
    <div className="container container-estreito">
      <div className="pagina-titulo">
        <h1>Entrar</h1>
        <p>Entre com a sua conta ou escolha um perfil de demonstração.</p>
      </div>

      {sessaoExpirou && (
        <div className="aviso-sessao" role="status" data-testid="aviso-sessao-expirada">
          Sua sessão expirou. Entre novamente para continuar.
        </div>
      )}
      {erro && <div className="erro-form" role="alert">{erro}</div>}

      <form className="card card-pad form-login" onSubmit={entrarComConta} data-testid="form-login">
        <div className="campo">
          <label htmlFor="login-email">E-mail</label>
          <input
            id="login-email" type="email" required autoComplete="username"
            data-testid="login-email"
            value={email} onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="login-senha">Senha</label>
          <input
            id="login-senha" type="password" required autoComplete="current-password"
            data-testid="login-senha"
            value={senha} onChange={(e) => setSenha(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primario btn-block" data-testid="login-enviar" disabled={entrando !== null}>
          {entrando === "formulario" ? "Entrando…" : "Entrar"}
        </button>
      </form>

      <h2 className="titulo-secao-login">Contas de demonstração</h2>
      <p className="subtitulo-secao-login">Acesso com um clique, sem digitar nada.</p>

      <div className="grade-perfis">
        {CONTAS_DEMO.map((conta) => (
          <button
            key={conta.id}
            type="button"
            // Seletor estável para os testes automatizados: não depende
            // do texto do botão, que muda para "Entrando…" durante a
            // requisição e quebraria a busca por texto.
            data-perfil={conta.id}
            className="card cartao-perfil"
            onClick={() => acessar(conta)}
            disabled={entrando !== null}
          >
            <conta.Icone size={30} strokeWidth={1.6} />
            <strong>{conta.rotulo}</strong>
            <span className="perfil-descricao">{conta.descricao}</span>
            <span className="email-demo">{conta.email}</span>
            <span className="btn btn-primario btn-sm btn-block" aria-hidden="true">
              {entrando === conta.id ? "Entrando…" : "Acessar"}
            </span>
          </button>
        ))}
      </div>

      <h2 className="titulo-secao-login">Clientes do assistente de compras</h2>
      <p className="subtitulo-secao-login">
        Contas com históricos e preferências diferentes, para comparar as recomendações do chatbot.
      </p>

      <div className="grade-perfis grade-perfis-compacta">
        {CONTAS_CHATBOT.map((conta) => (
          <button
            key={conta.id}
            type="button"
            data-perfil={conta.id}
            className="card cartao-perfil"
            onClick={() => acessar(conta)}
            disabled={entrando !== null}
          >
            <strong>{entrando === conta.id ? "Entrando…" : conta.nome}</strong>
            <span className="perfil-descricao">{conta.perfil}</span>
            <span className="email-demo">{conta.email}</span>
          </button>
        ))}
      </div>

      <p className="rodape-login">
        Ainda não tem conta? <Link to="/registrar">Criar conta</Link>
      </p>
    </div>
  );
}
