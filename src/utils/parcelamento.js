/**
 * Parcelamento no cartão: sempre sem juros, em até 10 parcelas, e cada
 * parcela com ao menos R$ 10,00. A regra vale por linha de cartão.
 *
 * O backend confere a mesma regra (Parcelamento.java) e é quem decide; aqui
 * ela só existe para a tela oferecer apenas o que será aceito. Se mudar uma
 * constante, mude nas duas pontas.
 */
export const MAXIMO_DE_PARCELAS = 10;
export const PARCELA_MINIMA = 10;

/** Quantas parcelas cabem em `valor`: de 1 a 10, cada uma com ao menos R$ 10,00. */
export function maxParcelas(valor) {
  // Em centavos: 29,99 / 10 em ponto flutuante não é confiável nas bordas.
  const centavos = Math.round(Number(valor || 0) * 100);
  const cabem = Math.floor(centavos / (PARCELA_MINIMA * 100));
  return Math.min(MAXIMO_DE_PARCELAS, Math.max(1, cabem));
}

/** Parcelas de fato usadas: a escolhida, limitada ao que o valor atual comporta. */
export function parcelasEfetivas(escolhidas, valor) {
  const n = Number.parseInt(escolhidas, 10);
  return Math.min(Number.isFinite(n) && n >= 1 ? n : 1, maxParcelas(valor));
}
