// Quantas unidades o cliente pode comprar agora.
//
// O backend manda `disponivel`: o estoque menos o que está reservado em
// carrinhos de outros clientes e em compras aguardando aprovação (RN0031 e
// RN0044), a mesma conta que o carrinho usa para aceitar ou recusar a
// adição. `quantidadeEstoque` é o estoque físico e pode ser maior: anunciar
// ele foi o que fez a página oferecer "2 unidades" para um item que o
// carrinho recusava. Sem `disponivel` (mock, backend ainda não atualizado)
// vale o estoque físico, como era antes.
export function unidadesDisponiveis(produto) {
  const valor = produto?.disponivel ?? produto?.quantidadeEstoque;
  return Math.max(0, Number(valor) || 0);
}

// Em estoque, mas todo reservado por outras compras: volta à venda se elas
// não forem concluídas. Diferente de "esgotado", que é estoque zero.
export function estaReservado(produto) {
  return unidadesDisponiveis(produto) === 0 && (produto?.quantidadeEstoque || 0) > 0;
}
