/**
 * Mapa de transições válidas entre etapas de produção (botas).
 *
 * Regras:
 * - "Aguardando" e "Cancelado" podem ser alcançados a partir de qualquer etapa.
 * - Quando saindo de "Aguardando" ou "Cancelado", qualquer destino é permitido
 *   (a justificativa para retrocesso é tratada por statusRegression.ts).
 * - "Baixa Estoque" só é destino válido para o pseudo-vendedor "Estoque".
 * - "Baixa Site (Despachado)" só é destino válido para vendedor de comissão.
 */

export const PESPONTOS = [
  'Pesponto 01', 'Pesponto 02', 'Pesponto 03', 'Pesponto 04', 'Pesponto 05',
  'Pesponto 06', 'Pesponto 07', 'Pesponto 08', 'Pesponto 09', 'Pesponto 10',
  'Pesponto Ailton', 'Pespontando',
];

const BAIXA_CORTE_NEXT = [
  'Entrada Laser Dinei', 'Entrada Laser Ferreni', 'Estampa', 'Sem bordado',
  'Bordado Sandro', 'Bordado Giovane', 'Entrada Bordado 7Estrivos',
];

/** Bordado Giovane: só avança para pespontos enumerados (sem "Pespontando"). */
const GIOVANE_NEXT = [
  'Pesponto 01', 'Pesponto 02', 'Pesponto 03', 'Pesponto 04', 'Pesponto 05',
  'Pesponto 06', 'Pesponto 07', 'Pesponto 08', 'Pesponto 09', 'Pesponto 10',
  'Pesponto Ailton',
];

const FLOW: Record<string, string[]> = {
  'Erro': [],
  'Em aberto': ['Impresso'],
  'Impresso': ['Corte'],
  'Corte': ['Baixa Corte', 'Aguardando Couro', 'Aguardando Sola'],
  'Aguardando Couro': ['Corte'],
  'Aguardando Sola': ['Corte'],
  'Baixa Corte': BAIXA_CORTE_NEXT,
  'Entrada Laser Dinei': ['Baixa Laser Dinei'],
  'Baixa Laser Dinei': PESPONTOS,
  'Entrada Laser Ferreni': ['Baixa Laser Ferreni'],
  'Baixa Laser Ferreni': PESPONTOS,
  'Estampa': ['Entrada Bordado 7Estrivos', 'Bordado Sandro', ...PESPONTOS],
  'Sem bordado': PESPONTOS,
  'Bordado Sandro': PESPONTOS,
  'Bordado Giovane': GIOVANE_NEXT,
  'Entrada Bordado 7Estrivos': ['Baixa Bordado 7Estrivos'],
  'Baixa Bordado 7Estrivos': PESPONTOS,
  'Pesponto 01': ['Pespontando'],
  'Pesponto 02': ['Pespontando'],
  'Pesponto 03': ['Pespontando'],
  'Pesponto 04': ['Pespontando'],
  'Pesponto 05': ['Pespontando'],
  'Pesponto 06': ['Pespontando'],
  'Pesponto 07': ['Pespontando'],
  'Pesponto 08': ['Pespontando'],
  'Pesponto 09': ['Pespontando'],
  'Pesponto 10': ['Pespontando'],
  'Pesponto Ailton': ['Montagem Ailton'],
  'Pespontando': ['Montagem'],
  'Montagem': ['Baixa Montagem'],
  'Montagem Ailton': ['Baixa Montagem'],
  'Baixa Montagem': ['Revisão', 'Expedição', 'Baixa Site (Despachado)', 'Baixa Estoque'],
  'Revisão': ['Expedição'],
  'Expedição': ['Entregue', 'Baixa Site (Despachado)', 'Baixa Estoque'],
  'Baixa Estoque': ['Entregue'],
  'Baixa Site (Despachado)': ['Entregue'],
  'Entregue': ['Conferido'],
  'Conferido': ['Cobrado'],
  'Cobrado': ['Pago'],
  'Pago': [],
  'Emprestado': ['Corte', 'Em aberto'],
};

export const ALWAYS_AVAILABLE = ['Aguardando', 'Cancelado'];

/**
 * Status que NUNCA podem ser definidos manualmente pelo usuário (nem admin master).
 * - "Cobrado": só via PDF de cobrança (RPC marcar_pedidos_como_cobrado)
 * - "Pago": só via aprovação de comprovante / baixa automática
 */
export const MANUALLY_BLOCKED = new Set(['Cobrado', 'Pago']);

/** Status a partir dos quais qualquer destino é permitido (sem checagem de fluxo). */
const FREE_FROM = new Set(['Aguardando', 'Cancelado', 'Erro']);

/**
 * Fluxo dos extras (qualquer `tipoExtra` diferente de 'cinto').
 * - Em aberto / Produzindo / Expedição = trio livre (qualquer ordem entre eles).
 * - A partir de Expedição → Entregue → Conferido → Cobrado → Pago em sequência estrita.
 */
const EXTRAS_FLOW: Record<string, string[]> = {
  'Erro': [],
  'Em aberto': ['Produzindo', 'Expedição'],
  'Produzindo': ['Em aberto', 'Expedição'],
  'Expedição': ['Baixa Site (Despachado)', 'Baixa Estoque'],
  'Baixa Site (Despachado)': ['Entregue'],
  'Baixa Estoque': ['Entregue'],
  'Entregue': ['Conferido'],
  'Conferido': ['Cobrado'],
  'Cobrado': ['Pago'],
  'Pago': [],
};

/** Fluxo do Desmanchar: igual aos extras, com passagem pela montagem. */
const DESMANCHAR_FLOW: Record<string, string[]> = {
  ...EXTRAS_FLOW,
  'Em aberto': ['Produzindo', 'Montagem', 'Montagem Ailton', 'Expedição'],
  'Produzindo': ['Em aberto', 'Montagem', 'Montagem Ailton', 'Expedição'],
  'Montagem': ['Baixa Montagem'],
  'Montagem Ailton': ['Baixa Montagem'],
  'Baixa Montagem': ['Expedição'],
};

/**
 * Fluxo do cinto (`tipoExtra === 'cinto'`).
 * Igual ao FLOW da bota, **sem a etapa "Montagem"**:
 * - Pesponto 01..05 → Pespontando
 * - Pesponto Ailton / Pespontando → Revisão | Expedição | Baixa Estoque | Baixa Site (Despachado)
 */
const BELT_FLOW: Record<string, string[]> = {
  'Erro': [],
  'Em aberto': ['Impresso'],
  'Impresso': ['Corte'],
  'Corte': ['Baixa Corte', 'Aguardando Couro'],
  'Aguardando Couro': ['Corte'],
  'Baixa Corte': BAIXA_CORTE_NEXT,
  'Entrada Laser Dinei': ['Baixa Laser Dinei'],
  'Baixa Laser Dinei': PESPONTOS,
  'Entrada Laser Ferreni': ['Baixa Laser Ferreni'],
  'Baixa Laser Ferreni': PESPONTOS,
  'Estampa': ['Entrada Bordado 7Estrivos', 'Bordado Sandro', ...PESPONTOS],
  'Sem bordado': PESPONTOS,
  'Bordado Sandro': PESPONTOS,
  'Bordado Giovane': GIOVANE_NEXT,
  'Entrada Bordado 7Estrivos': ['Baixa Bordado 7Estrivos'],
  'Baixa Bordado 7Estrivos': PESPONTOS,
  'Pesponto 01': ['Pespontando'],
  'Pesponto 02': ['Pespontando'],
  'Pesponto 03': ['Pespontando'],
  'Pesponto 04': ['Pespontando'],
  'Pesponto 05': ['Pespontando'],
  'Pesponto 06': ['Pespontando'],
  'Pesponto 07': ['Pespontando'],
  'Pesponto 08': ['Pespontando'],
  'Pesponto 09': ['Pespontando'],
  'Pesponto 10': ['Pespontando'],
  'Pesponto Ailton': ['Revisão', 'Expedição', 'Baixa Site (Despachado)', 'Baixa Estoque'],
  'Pespontando': ['Revisão', 'Expedição', 'Baixa Site (Despachado)', 'Baixa Estoque'],
  'Revisão': ['Expedição'],
  'Expedição': ['Entregue', 'Baixa Site (Despachado)', 'Baixa Estoque'],
  'Baixa Estoque': ['Entregue'],
  'Baixa Site (Despachado)': ['Entregue'],
  'Entregue': ['Conferido'],
  'Conferido': ['Cobrado'],
  'Cobrado': ['Pago'],
  'Pago': [],
  'Emprestado': ['Corte', 'Em aberto'],
};

export interface TransitionContext {
  /** Vendedor do pedido — usado para Baixa Estoque/Site. */
  vendedor?: string;
  /** Role do usuário que está tentando — usado para futuras restrições. */
  role?: string;
  /** Tipo de produto extra (`'cinto'`, `'bota_pronta_entrega'`, etc.). Vazio/undefined = bota normal. */
  tipoExtra?: string | null;
  /** Quando true, o pedido já gerou produto na página Estoque — etapa fica travada. */
  estoqueBaixado?: boolean;
}

function isPureExtra(ctx?: TransitionContext): boolean {
  return !!ctx?.tipoExtra && ctx.tipoExtra !== 'cinto';
}

function isCinto(ctx?: TransitionContext): boolean {
  return ctx?.tipoExtra === 'cinto';
}

function pickFlow(ctx?: TransitionContext): Record<string, string[]> {
  if (isCinto(ctx)) return BELT_FLOW;
  if (ctx?.tipoExtra === 'desmanchar') return DESMANCHAR_FLOW;
  if (isPureExtra(ctx)) return EXTRAS_FLOW;
  return FLOW;
}

function applyContextFilter(targets: string[], ctx?: TransitionContext): string[] {
  if (!ctx) return targets;
  return targets.filter(t => {
    // Baixa Estoque: liberado para qualquer pedido (com justificativa se fora do fluxo direto — ver statusRegression).
    if (t === 'Baixa Site (Despachado)') return ctx.vendedor !== 'Estoque';
    return true;
  });
}

/**
 * Verifica se `next` é um destino direto (avanço natural) a partir de `current`
 * dentro do fluxo aplicável. Usado para decidir se um salto exige justificativa.
 */
export function isDirectFlowNext(
  current: string | null | undefined,
  next: string,
  ctx?: TransitionContext,
): boolean {
  if (!current || !next) return false;
  const flow = pickFlow(ctx);
  return !!flow[current]?.includes(next);
}

/**
 * Lista todos os destinos válidos a partir de `current`.
 *
 * Inclui:
 * - Avanços diretos definidos no fluxo aplicável
 * - Quaisquer outras etapas do mesmo fluxo (retrocessos / laterais) — a
 *   justificativa para retrocesso é tratada por `statusRegression.ts` /
 *   modal no consumer (ex.: ReportsPage)
 * - Aguardando / Cancelado (sempre disponíveis)
 *
 * Restrições de contexto (`Baixa Estoque` / `Baixa Site`) continuam aplicadas.
 */
export function getAllowedNextStatuses(current: string | null | undefined, ctx?: TransitionContext): string[] {
  if (!current) return [];
  // Pedido com estoque já criado: travado, apenas exclusão (sem destinos).
  if (ctx?.estoqueBaixado) return [];
  const flow = pickFlow(ctx);
  const allFlowKeys = Object.keys(flow).filter(k => !MANUALLY_BLOCKED.has(k));
  const merged = Array.from(new Set([...allFlowKeys, ...ALWAYS_AVAILABLE]));
  // Exceção: a partir de "Conferido", liberar manualmente "Cobrado".
  if (current === 'Conferido' && !merged.includes('Cobrado')) {
    merged.push('Cobrado');
  }
  return applyContextFilter(merged, ctx);
}

/**
 * Verifica se ir de current → next é permitido.
 *
 * Permite qualquer etapa do mesmo fluxo (avanços e retrocessos).
 * Retrocessos disparam o modal de justificativa via `requiresJustification`
 * antes de chegar aqui — esta função apenas garante que o destino faz parte
 * do fluxo aplicável e respeita as restrições de contexto.
 */
export function isTransitionAllowed(
  current: string | null | undefined,
  next: string,
  ctx?: TransitionContext,
): boolean {
  if (!current || !next) return false;
  if (ctx?.estoqueBaixado) return false;
  if (current === next) return true;
  // Exceção: Conferido → Cobrado é a única transição manual permitida para "Cobrado".
  if (next === 'Cobrado') return current === 'Conferido';
  if (MANUALLY_BLOCKED.has(next)) return false;
  if (ALWAYS_AVAILABLE.includes(next)) return true;
  const flow = pickFlow(ctx);
  if (!Object.prototype.hasOwnProperty.call(flow, next)) return false;
  return applyContextFilter([next], ctx).length > 0;
}


export const TRANSITION_BLOCKED_MESSAGE =
  'Progresso indisponível para esse pedido, siga a ordem de produção';
