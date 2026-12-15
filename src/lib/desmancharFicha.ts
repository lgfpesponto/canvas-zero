/**
 * Dados de impressão do produto extra Desmanchar.
 * O pedido principal grava tamanho "-" e modelo "Extra — Desmanchar"; o modelo e o
 * tamanho que vão para a montagem ficam em extra_detalhes (modeloMontar/tamanhoMontar).
 */
export interface DesmancharFicha {
  modelo: string;
  tamanho: string;
  sola: string;
}

const clean = (value: unknown) => String(value ?? '').trim();

export function getDesmancharFicha(order: { tipoExtra?: string | null; extraDetalhes?: any } | null | undefined): DesmancharFicha | null {
  if (!order || clean(order.tipoExtra).toLowerCase() !== 'desmanchar') return null;
  const det = order.extraDetalhes || {};
  return {
    modelo: clean(det.modeloMontar),
    tamanho: clean(det.tamanhoMontar),
    sola: clean(det.qualSola),
  };
}

/** Texto do modelo no cabeçalho da ficha e na etiqueta: "Desmanchar — Modelo". */
export function desmancharModeloLabel(ficha: DesmancharFicha): string {
  return ficha.modelo ? `Desmanchar — ${ficha.modelo}` : 'Desmanchar';
}

/** Etiqueta adesiva imprime bota, cinto e Desmanchar. */
export function imprimeFichaAdesiva(order: { tipoExtra?: string | null }): boolean {
  const tipo = clean(order?.tipoExtra).toLowerCase();
  return !tipo || tipo === 'cinto' || tipo === 'desmanchar';
}
