/**
 * Cálculo CANÔNICO do subtotal de um pedido a partir do breakdown da composição.
 *
 * Espelha o que `OrderDetailPage` mostra no painel "Preço unit." e na "Composição do Pedido".
 * É a fonte única de verdade para:
 *  - exibição do subtotal/Total no detalhe do pedido
 *  - auto-correção do `order.preco` no banco quando diverge
 *  - varredura retroativa em massa (RecalcPrecosRunner)
 *
 * Sempre que um cálculo aqui mudar, listagens e PDFs herdam o valor automaticamente
 * porque eles leem `order.preco` (já normalizado pela varredura/auto-correção).
 */
import type { Order } from '@/contexts/AuthContext';
import {
  MODELOS, ACESSORIOS, COURO_PRECOS, couroExtraAdicional, SOLADO, COR_VIRA, CARIMBO, AREA_METAL, DESENVOLVIMENTO,
  SOB_MEDIDA_PRECO, NOME_BORDADO_PRECO, ESTAMPA_PRECO, PINTURA_PRECO,
  TRICE_PRECO, TIRAS_PRECO, COSTURA_ATRAS_PRECO, STRASS_PRECO, BOLA_GRANDE_PRECO, CRUZ_METAL_PRECO,
  BRIDAO_METAL_PRECO, CAVALO_METAL_PRECO, FRANJA_PRECO, CORRENTE_PRECO,
  LASER_CANO_PRECO, LASER_GASPEA_PRECO, GLITTER_CANO_PRECO, GLITTER_GASPEA_PRECO,
  BORDADOS_CANO, BORDADOS_GASPEA, BORDADOS_TALONEIRA,
  getCorSolaPrecoContextual,
} from './orderFieldsConfig';
import {
  BELT_SIZES, BORDADO_P_PRECO, NOME_BORDADO_CINTO_PRECO, BELT_CARIMBO,
} from './extrasConfig';
import { getDynamicUnitPrice } from './dynamicUnitPrice';
import { getBolaGrandeQtd } from './bolaGrande';

export type FindFichaPrice = (nome: string, categoria: string) => number | undefined;
export type GetByCategoria = (categoria: string) => { label: string; preco: number }[];

const noFicha: FindFichaPrice = () => undefined;
const noCategoria: GetByCategoria = () => [];

/**
 * Calcula o subtotal real do pedido, na MESMA ordem e regras da composição exibida.
 * Para extras (tipoExtra preenchido), retorna o total do extra.
 * Para botas, retorna a soma do breakdown — para Bota Pronta Entrega use o `preco` direto.
 */
export function recomputeSubtotal(
  order: Order,
  findFichaPrice: FindFichaPrice = noFicha,
  getByCategoria: GetByCategoria = noCategoria,
): number {
  // Extras (cinto, kits, revitalizador, etc.) — calculados isoladamente.
  if (order.tipoExtra) {
    return computeExtraTotal(order);
  }

  const items: number[] = [];
  const push = (v: number | undefined | null) => { if (v && v > 0) items.push(v); };
  if (order.viesPontaCano) push(findFichaPrice(order.viesPontaCano, 'vies_ponta_cano'));

  push(findFichaPrice(order.modelo || '', 'modelo') ?? MODELOS.find(m => m.label === order.modelo)?.preco);
  if (order.sobMedida) items.push(SOB_MEDIDA_PRECO);
  if (order.acessorios) {
    order.acessorios.split(', ').filter(Boolean).forEach(a => {
      push(ACESSORIOS.find(x => x.label === a)?.preco);
    });
  }
  ([
    [order.couroCano, 'couro_cano'],
    [order.couroGaspea, 'couro_gaspea'],
    [order.couroTaloneira, 'couro_taloneira'],
  ] as [string | undefined, string][]).forEach(([t, cat]) => {
    if (!t) return;
    push(findFichaPrice(t, cat) ?? COURO_PRECOS[t] ?? 0);
  });
  // Desenvolvimento — legacy (campo único) e novo (3 booleans em extra_detalhes)
  push(DESENVOLVIMENTO.find(d => d.label === order.desenvolvimento)?.preco);
  {
    const det: any = order.extraDetalhes || {};
    if (det.desenvBordado) items.push(50);
    if (det.desenvLaser) items.push(100);
    if (det.desenvEstampa) items.push(150);
  }

  const findDetailPrice = (b: string, cat: string, fallback: { label: string; preco: number }[]) =>
    findFichaPrice(b, cat) ?? getByCategoria(cat).find(x => x.label === b)?.preco ?? fallback.find(x => x.label === b)?.preco ?? 0;

  ([
    [order.bordadoCano, 'bordado_cano', BORDADOS_CANO],
    [order.bordadoGaspea, 'bordado_gaspea', BORDADOS_GASPEA],
    [order.bordadoTaloneira, 'bordado_taloneira', BORDADOS_TALONEIRA],
  ] as [string | undefined, string, { label: string; preco: number }[]][]).forEach(([bStr, cat, fallback]) => {
    if (!bStr) return;
    bStr.split(', ').filter(Boolean).forEach(b => push(findDetailPrice(b, cat, fallback)));
  });

  if (order.nomeBordadoDesc || order.personalizacaoNome) items.push(NOME_BORDADO_PRECO);
  if (order.laserCano) items.push(LASER_CANO_PRECO);
  if (order.corGlitterCano) items.push(GLITTER_CANO_PRECO);
  if (order.laserGaspea) items.push(LASER_GASPEA_PRECO);
  if (order.corGlitterGaspea) items.push(GLITTER_GASPEA_PRECO);
  if (order.pintura === 'Sim') items.push(getDynamicUnitPrice('pintura', PINTURA_PRECO));
  if (order.estampa === 'Sim') items.push(getDynamicUnitPrice('estampa', ESTAMPA_PRECO));
  push(AREA_METAL.find(a => a.label === order.metais)?.preco);
  if (order.strassQtd) items.push(order.strassQtd * getDynamicUnitPrice('strass', STRASS_PRECO));
  const bolaGrandeQtd = getBolaGrandeQtd(order);
  if (bolaGrandeQtd) items.push(bolaGrandeQtd * getDynamicUnitPrice('bola_grande', BOLA_GRANDE_PRECO));
  if (order.cruzMetalQtd) items.push(order.cruzMetalQtd * getDynamicUnitPrice('cruz_metal', CRUZ_METAL_PRECO));
  if (order.bridaoMetalQtd) items.push(order.bridaoMetalQtd * getDynamicUnitPrice('bridao_metal', BRIDAO_METAL_PRECO));
  const det: any = order.extraDetalhes || {};
  if (det.cavaloMetal && det.cavaloMetalQtd) items.push(det.cavaloMetalQtd * getDynamicUnitPrice('cavalo_metal', CAVALO_METAL_PRECO));
  if (order.trisce === 'Sim') items.push(getDynamicUnitPrice('trice', TRICE_PRECO));
  if (order.tiras === 'Sim') items.push(getDynamicUnitPrice('tiras', TIRAS_PRECO));
  if (det.franja) items.push(getDynamicUnitPrice('franja', FRANJA_PRECO));
  if (det.corrente) items.push(getDynamicUnitPrice('corrente', CORRENTE_PRECO));
  push(findFichaPrice(order.solado || '', 'solado') ?? SOLADO.find(s => s.label === order.solado)?.preco);
  // Cor da Sola: regra CONTEXTUAL tem prioridade (Marrom+Borracha=R$20, Marrom+PVC=R$0, etc.).
  // Só usa preço plano da ficha se o contexto não define nada.
  push(getCorSolaPrecoContextual(order.modelo, order.solado, order.formatoBico, order.corSola)
    || findFichaPrice(order.corSola || '', 'cor_sola'));
  push(findFichaPrice(order.corVira || '', 'cor_vira') ?? COR_VIRA.find(c => c.label === order.corVira)?.preco);
  if (order.costuraAtras === 'Sim') items.push(getDynamicUnitPrice('costura_atras', COSTURA_ATRAS_PRECO));
  push(CARIMBO.find(c => c.label === order.carimbo)?.preco);
  if (order.adicionalValor && order.adicionalValor > 0) items.push(Number(order.adicionalValor));

  return items.reduce((s, v) => s + v, 0);
}

function computeExtraTotal(order: Order): number {
  const det: any = order.extraDetalhes || {};
  let t = 0;
  switch (order.tipoExtra) {
    case 'cinto': {
      const sizeItem = BELT_SIZES.find((s: any) => det.tamanhoCinto?.startsWith(s.label));
      if (sizeItem) t += sizeItem.preco;
      if (det.bordadoP === 'Tem') t += BORDADO_P_PRECO;
      if (det.nomeBordado === 'Tem') t += NOME_BORDADO_CINTO_PRECO;
      if (det.carimbo) { const car = BELT_CARIMBO.find((c: any) => c.label === det.carimbo); if (car) t += car.preco; }
      break;
    }
    case 'tiras_laterais': t += 15; break;
    case 'desmanchar':
      t += 65;
      if (det.qualSola === 'Preta borracha') t += 25;
      else if (det.qualSola === 'De cor borracha') t += 40;
      else if (det.qualSola === 'De couro') t += 60;
      if (det.trocaGaspea === 'Sim') t += 35;
      break;
    case 'kit_canivete': t += 30; if (det.vaiCanivete === 'Sim') t += 30; break;
    case 'kit_faca': t += 35; if (det.vaiCanivete === 'Sim') t += 35; break;
    case 'carimbo_fogo': { const qty = parseInt(det.qtdCarimbos) || 1; t += qty >= 4 ? 40 : 20; break; }
    case 'revitalizador': { const qty = parseInt(det.quantidade) || 1; t += 10 * qty; break; }
    case 'kit_revitalizador': { const qty = parseInt(det.quantidade) || 1; t += 26 * qty; break; }
    case 'palmilha': { const qty = parseInt(det.quantidade) || 1; t += 10 * qty; break; }
    case 'gravata_country': { const qty = parseInt(det.quantidade) || 1; t += 30 * qty; break; }
    case 'gravata_pronta_entrega': {
      const lista = (det.gravatas as any[]) || [];
      const qty = lista.length > 0
        ? lista.reduce((s, g) => s + (parseInt(g?.quantidade) || 1), 0)
        : (parseInt(det.quantidade) || 1);
      t += 30 * qty;
      break;
    }
    case 'adicionar_metais': {
      const sel = (det.metaisSelecionados as string[]) || [];
      if (sel.includes('Bola grande')) { const qty = parseInt(det.qtdBolaGrande) || 1; t += 0.60 * qty; }
      if (sel.includes('Strass')) { const qty = parseInt(det.qtdStrass) || 1; t += 0.60 * qty; }
      break;
    }
    case 'chaveiro_carimbo': t += 50 + couroExtraAdicional(det.tipoCouro); break;
    case 'bainha_cartao': t += 15 + couroExtraAdicional(det.tipoCouro); break;
    case 'bainha_celular': t += 50 + couroExtraAdicional(det.tipoCouro); break;
    case 'regata': t += 50; break;
    case 'bota_pronta_entrega': t += computeBotaProntaEntregaBruto(order); break;
  }
  return t;
}

/**
 * BRUTO de Bota Pronta Entrega — soma SOMENTE da composição em `extra_detalhes.botas`.
 *
 * ⚠️ NUNCA usar `order.preco` aqui: `preco` é o RESULTADO (já contém ajuste/desconto).
 * Se usar `preco` como bruto, todo recálculo soma o ajuste em cima do total já ajustado
 * → o valor cresce a cada save / cada execução do reconciliador.
 */
export function computeBotaProntaEntregaBruto(order: Order): number {
  const det: any = order.extraDetalhes || {};
  if (!Array.isArray(det.botas) || det.botas.length === 0) {
    // Pedidos legados sem array `botas`: tenta `valorManual` raiz; senão reconstitui
    // bruto = preco + desconto (preco = bruto − desconto, então bruto = preco + desconto).
    const raiz = parseFloat(det.valorManual);
    if (Number.isFinite(raiz) && raiz > 0) return raiz;
    return Math.max(0, (Number(order.preco) || 0) + (Number(order.desconto) || 0));
  }
  let total = 0;
  for (const b of det.botas) {
    total += parseFloat(b?.valorManual) || 0;
    if (Array.isArray(b?.extras)) {
      for (const ex of b.extras) total += Number(ex?.preco) || 0;
    }
  }
  return total;
}

/**
 * @deprecated Mantido só para compat. Modelo v2 grava o TOTAL FINAL em `order.preco` direto.
 * Use `computeTotalToSave` para obter o valor que deve ir pro banco.
 */
export function targetPrecoFromSubtotal(order: Order, subtotal: number): number {
  if (order.tipoExtra === 'bota_pronta_entrega') return Number(order.preco) || 0;
  if (order.tipoExtra) return subtotal;
  return subtotal / Math.max(1, order.quantidade || 1);
}

/**
 * Calcula o TOTAL FINAL que deve ser gravado em `order.preco` (modelo v2).
 *
 *   total = (subtotal × quantidade) - desconto
 *
 * - `desconto > 0` → abate do total final
 * - `desconto < 0` → acréscimo (soma ao total final)
 * - Bota Pronta Entrega: `preco` já é o total cheio do bloco (preservado).
 * - Extras (cinto, kits, revitalizador, etc.): subtotal já considera quantidade
 *   internamente, então não multiplica de novo.
 */
export function computeTotalToSave(
  order: Order,
  findFichaPrice: FindFichaPrice = noFicha,
  getByCategoria: GetByCategoria = noCategoria,
): number {
  if (order.tipoExtra === 'bota_pronta_entrega') {
    // ⚠️ Bruto vem da composição (botas[].valorManual + extras), NUNCA de `order.preco`
    // (que já contém o ajuste). Se ler de `preco`, a cada save o ajuste seria somado de novo.
    const bruto = computeBotaProntaEntregaBruto(order);
    return Math.max(0, bruto - (Number(order.desconto) || 0));
  }
  const subtotal = recomputeSubtotal(order, findFichaPrice, getByCategoria);
  const isExtra = !!order.tipoExtra;
  const qtd = isExtra ? 1 : Math.max(1, Number(order.quantidade) || 1);
  const ajuste = Number(order.desconto) || 0;
  return Math.max(0, subtotal * qtd - ajuste);
}
