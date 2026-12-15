/**
 * Tabela de valores de mão de obra de montagem por modelo de bota.
 * Usado no PDF de Baixa Montagem.
 */

const norm = (s: string): string =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const VALOR_23 = [
  'Capota Bico Fino',
  'Capota Bico Fino Perfilado',
  'Bota Bico Fino Feminino',
  'Bota Bico Fino Perfilado',
  'Tradicional Bico Fino',
  'Bota Over',
  'City',
];

const VALOR_21 = [
  'Bota Tradicional',
  'Bota Feminino',
  'Bota Peão',
  'Bota Montaria (40)',
  'Bota Montaria',
  'Capota',
  'Cano Inteiro',
  'Urbana',
  'Coturno',
];

const VALOR_19 = [
  'Botina',
  'Bota Infantil',
  'Botina Infantil',
  'Cano Médio Infantil',
  'Destroyer',
  'Cano Médio',
];

const TABELA: { valor: number; nomes: Set<string> }[] = [
  { valor: 23, nomes: new Set(VALOR_23.map(norm)) },
  { valor: 21, nomes: new Set(VALOR_21.map(norm)) },
  { valor: 19, nomes: new Set(VALOR_19.map(norm)) },
];

/** Retorna o valor de montagem para o modelo, ou 0 se não estiver tabelado. */
export function getValorMontagem(modelo?: string | null): number {
  const k = norm(modelo || '');
  if (!k) return 0;
  for (const linha of TABELA) {
    if (linha.nomes.has(k)) return linha.valor;
  }
  return 0;
}

export const VALORES_MONTAGEM = [19, 21, 23] as const;

export function getValorBaixaMontagem(modelo: string, erroMontagem = false, conserto1Pe = false): number {
  if (erroMontagem) return 0;
  return getValorMontagem(modelo) * (conserto1Pe ? 0.5 : 1);
}

const ETAPAS_POS_MONTAGEM = new Set([
  'Baixa Montagem', 'Revisão', 'Expedição', 'Baixa Estoque',
  'Baixa Site (Despachado)', 'Entregue', 'Conferido', 'Cobrado', 'Pago',
]);

export function podeConsertar1Pe(atual: string, destino: string, tipoExtra?: string | null): boolean {
  return !tipoExtra && ETAPAS_POS_MONTAGEM.has(atual)
    && (destino === 'Montagem' || destino === 'Montagem Ailton');
}

const ETAPAS_SEM_ENVIO_MONTAGEM = new Set(['Montagem', 'Montagem Ailton', 'Cancelado', 'Cobrado', 'Pago']);

/**
 * Desmanchar e pedido de erro escolhem a cobrança (normal / erro montagem / 1 pé)
 * ao serem enviados para a montagem. O pedido de erro que volta das etapas finais
 * segue o retorno com justificativa já existente.
 */
export function precisaEscolherCobrancaMontagem(
  pedido: { status: string; tipoExtra?: string | null; erroDePedidoId?: string | null },
  destino: string,
): boolean {
  if (destino !== 'Montagem' && destino !== 'Montagem Ailton') return false;
  if (ETAPAS_SEM_ENVIO_MONTAGEM.has(pedido.status)) return false;
  if (pedido.tipoExtra === 'desmanchar') return true;
  return !pedido.tipoExtra && !!pedido.erroDePedidoId && !ETAPAS_POS_MONTAGEM.has(pedido.status);
}
