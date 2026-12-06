# GAKKI STORE — Frontend

Interface React (Vite) do e-commerce GAKKI STORE. Consome a API REST do
backend Java.

**O passo a passo completo do ambiente** (versões, banco, IA, backend, este
frontend e publicação) está no README do backend:
<https://github.com/DanielMakiyama/GAKKI-STOREecommerce#readme>

Resumo, com o backend já rodando em `http://localhost:8080`:

```
npm install
npm run dev
```

Abre em `http://localhost:5173`. Versões: Node.js 22 LTS (mínimo 20.19), npm 10.

| Variável | Padrão | Para que serve |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8080/api/v1` | endereço da API; opcional em desenvolvimento (modelo em `.env.example`) |

## Publicação

Na Vercel: **Add New → Project**, importe este repositório (preset **Vite**),
crie a variável `VITE_API_URL=https://SEU-BACK.onrender.com/api/v1` e clique em
**Deploy**. O arquivo `vercel.json` faz as rotas do React funcionarem ao
recarregar a página. Depois, libere o endereço do site na variável
`CORS_ALLOWED_ORIGINS` do backend. O passo a passo completo (banco, backend e
frontend) está na seção 6 do README do backend.

Alternativa: `npm run build` gera `dist/` (arquivos estáticos). Com Docker:

```
docker build --build-arg VITE_API_URL=https://seu-servidor/api/v1 -t gakki-front .
docker run -p 80:80 gakki-front
```

Estrutura: `src/pages` (telas), `src/components` (componentes, inclusive o
gráfico de análise e o chat), `src/context` (sessão e carrinho),
`src/api/client.js` (único ponto de acesso à API), `src/utils`.
