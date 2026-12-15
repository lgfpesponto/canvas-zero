/**
 * Dados de impressão e de preço do produto extra Desmanchar.
 * O pedido principal grava tamanho "-" e modelo "Extra — Desmanchar"; o modelo, o
 * tamanho e a sola que vão para a montagem ficam em extra_detalhes
 * (modeloMontar/tamanhoMontar/soladoMontar/formatoBicoMontar/corSolaMontar/corViraMontar).
 * A sola é preenchida como na ficha da bota, mas o preço é a tabela própria do Desmanchar.
 */
import {
  getBicosForModeloSolado, getCorSolaOptions, getCorViraOptions, getSoladosForModelo,
} from '@/lib/orderFieldsConfig';

export interface DesmancharFicha {
  modelo: string;
  tamanho: string;
  /** Sola antiga ("Preta borracha" etc.), de pedidos anteriores aos campos da ficha. */
  sola: string;
  solado: string;
  formatoBico: string;
  corSola: string;
  corVira: string;
}

const clean = (value: unknown) => String(value ?? '').trim();

export function getDesmancharFicha(order: { tipoExtra?: string | null; extraDetalhes?: any } | null | undefined): DesmancharFicha | null {
  if (!order || clean(order.tipoExtra).toLowerCase() !== 'desmanchar') return null;
  const det = order.extraDetalhes || {};
  return {
    modelo: clean(det.modeloMontar),
    tamanho: clean(det.tamanhoMontar),
    sola: clean(det.qualSola),
    solado: clean(det.soladoMontar),
    formatoBico: clean(det.formatoBicoMontar),
    corSola: clean(det.corSolaMontar),
    corVira: clean(det.corViraMontar),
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

// ───────────────────────── Preço ─────────────────────────

export const DESMANCHAR_BASE = 65;
export const DESMANCHAR_TROCA_GASPEA = 35;
export const DESMANCHAR_VIRA_COLORIDA = 10;
/** Couro nos campos de sola novos. Pedidos antigos (campo único "Qual sola") mantêm os R$ 60 já cobrados. */
export const DESMANCHAR_SOLA_COURO = 65;

/** Lê o preço cadastrado pelo admin (grupo, nome) ou devolve o padrão. */
export type DesmancharPriceOf = (group: string, nome: string, fallback: number) => number;
const padrao: DesmancharPriceOf = (_g, _n, fallback) => fallback;

/**
 * Adicional da sola do Desmanchar: [rótulo, valor].
 * Couro = "De couro"; borracha preta = "Preta borracha"; borracha marrom/branca = "De cor borracha".
 */
export function desmancharSolaItem(det: any, priceOf: DesmancharPriceOf = padrao): [string, number] | null {
  const d = det || {};
  const solado = clean(d.soladoMontar);
  const cor = clean(d.corSolaMontar);
  const sola = (nome: string, fallback: number, rotulo: string): [string, number] =>
    [rotulo, priceOf('qual_sola', nome, fallback)];
  if (solado) {
    if (solado.startsWith('Couro')) return sola('De couro', DESMANCHAR_SOLA_COURO, 'Sola de couro');
    if (solado === 'Borracha') {
      if (!cor) return null;
      return cor === 'Preto'
        ? sola('Preta borracha', 25, 'Sola preta borracha')
        : sola('De cor borracha', 40, `Sola de cor borracha (${cor.toLowerCase()})`);
    }
    if (solado === 'Jump') return sola('Jump', 30, 'Sola jump');
    if (solado === 'Infantil') return sola('Infantil', 25, 'Sola infantil');
    if (solado === 'Rústica') return sola('Rústica', 30, 'Sola rústica');
    if (solado === 'Borracha City') return sola('Borracha City', 30, 'Sola borracha city');
    if (solado === 'PVC') {
      return cor === 'Off White'
        ? sola('PVC Off White', 40, 'Sola PVC off white')
        : sola('PVC', 25, 'Sola PVC');
    }
    return null;
  }
  // Pedidos antigos: campo único "Qual sola".
  const antiga = clean(d.qualSola);
  if (antiga === 'Preta borracha') return sola(antiga, 25, 'Sola preta borracha');
  if (antiga === 'De cor borracha') return sola(antiga, 40, 'Sola de cor borracha');
  if (antiga === 'De couro') return sola(antiga, 60, 'Sola de couro');
  return null;
}

/** Composição do preço do Desmanchar: base, sola, vira preta/rosa e troca de gáspea. */
export function desmancharPriceItems(
  det: any,
  opts: { base?: number; priceOf?: DesmancharPriceOf } = {},
): [string, number][] {
  const d = det || {};
  const priceOf = opts.priceOf || padrao;
  const itens: [string, number][] = [['Desmanchar (base)', opts.base ?? DESMANCHAR_BASE]];
  const sola = desmancharSolaItem(d, priceOf);
  if (sola) itens.push(sola);
  const vira = clean(d.corViraMontar);
  if (vira === 'Preto' || vira === 'Rosa') itens.push([`Vira ${vira.toLowerCase()}`, DESMANCHAR_VIRA_COLORIDA]);
  if (d.trocaGaspea === 'Sim') itens.push(['Troca de gáspea/taloneira', priceOf('troca_gaspea', 'Sim', DESMANCHAR_TROCA_GASPEA)]);
  return itens;
}

export function desmancharTotal(det: any, opts: { base?: number; priceOf?: DesmancharPriceOf } = {}): number {
  return desmancharPriceItems(det, opts).reduce((s, [, v]) => s + v, 0);
}

// ───────────────────────── Campos da sola (como na ficha) ─────────────────────────

export interface DesmancharSolaCampos {
  soladoMontar: string;
  formatoBicoMontar: string;
  corSolaMontar: string;
  corViraMontar: string;
}

export interface DesmancharSolaOpcoes {
  solados: string[];
  bicos: string[];
  /** Vazio quando o solado não tem cor de sola (ex.: Jump, Rústica, Infantil). */
  coresSola: string[];
  /** Vazio quando o solado não tem vira (ex.: Rústica). */
  coresVira: string[];
}

/** Opções de sola do modelo, encadeadas como na ficha da bota. */
export function opcoesSolaDesmanchar(modelo: string, solado: string, formatoBico: string): DesmancharSolaOpcoes {
  if (!modelo) return { solados: [], bicos: [], coresSola: [], coresVira: [] };
  const solados = getSoladosForModelo(modelo).map(s => s.label);
  if (!solado) return { solados, bicos: [], coresSola: [], coresVira: [] };
  const bicos = getBicosForModeloSolado(modelo, solado)
    .filter(b => getSoladosForModelo(modelo, b).some(s => s.label === solado));
  const coresSola = (getCorSolaOptions(modelo, solado, formatoBico || undefined) || []).map(c => c.label);
  const coresVira = getCorViraOptions(modelo, solado).map(c => c.label);
  return { solados, bicos, coresSola, coresVira };
}

/** Limpa escolhas que não valem mais para o modelo e já marca a opção quando só existe uma. */
export function normalizarSolaDesmanchar(modelo: string, campos: Partial<DesmancharSolaCampos>): DesmancharSolaCampos {
  const escolher = (valor: string, lista: string[]) =>
    lista.includes(valor) ? valor : (lista.length === 1 ? lista[0] : '');
  let o = opcoesSolaDesmanchar(modelo, '', '');
  const soladoMontar = escolher(clean(campos.soladoMontar), o.solados);
  o = opcoesSolaDesmanchar(modelo, soladoMontar, '');
  const formatoBicoMontar = escolher(clean(campos.formatoBicoMontar), o.bicos);
  o = opcoesSolaDesmanchar(modelo, soladoMontar, formatoBicoMontar);
  return {
    soladoMontar,
    formatoBicoMontar,
    corSolaMontar: escolher(clean(campos.corSolaMontar), o.coresSola),
    corViraMontar: escolher(clean(campos.corViraMontar), o.coresVira),
  };
}

/** Primeiro campo de sola obrigatório ainda vazio, ou null quando está completo. */
export function faltaSolaDesmanchar(modelo: string, campos: Partial<DesmancharSolaCampos>): string | null {
  const solado = clean(campos.soladoMontar);
  const bico = clean(campos.formatoBicoMontar);
  if (!solado) return 'Selecione o tipo de sola';
  if (!bico) return 'Selecione o formato do bico';
  const o = opcoesSolaDesmanchar(modelo, solado, bico);
  if (o.coresSola.length > 0 && !clean(campos.corSolaMontar)) return 'Selecione a cor da sola';
  if (o.coresVira.length > 0 && !clean(campos.corViraMontar)) return 'Selecione a cor da vira';
  return null;
}
