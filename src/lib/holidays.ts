/**
 * Feriados nacionais brasileiros — cálculo determinístico, sem API externa.
 * Cobre fixos + móveis (relativos à Páscoa). Usado para descontar dias úteis.
 */

const cache = new Map<number, Map<string, string>>();

/** Algoritmo de Meeus/Jones/Butcher: Páscoa (domingo) para um dado ano. */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function key(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

function addDays(d: Date, days: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
}

/** Mapa YYYY-MM-DD -> nome do feriado, para o ano informado. */
export function getNationalHolidays(year: number): Map<string, string> {
  const cached = cache.get(year);
  if (cached) return cached;

  const map = new Map<string, string>();

  // Nacionais fixos
  map.set(`${year}-01-01`, 'Confraternização Universal');
  map.set(`${year}-04-21`, 'Tiradentes');
  map.set(`${year}-05-01`, 'Dia do Trabalho');
  map.set(`${year}-09-07`, 'Independência');
  map.set(`${year}-10-12`, 'Nossa Senhora Aparecida');
  map.set(`${year}-11-02`, 'Finados');
  map.set(`${year}-11-15`, 'Proclamação da República');
  // Consciência Negra: feriado nacional desde 2024 (Lei 14.759/2023).
  if (year >= 2024) map.set(`${year}-11-20`, 'Consciência Negra');
  map.set(`${year}-12-25`, 'Natal');

  // Estado de São Paulo
  map.set(`${year}-07-09`, 'Revolução Constitucionalista (SP)');

  // Município de Franca-SP
  map.set(`${year}-05-28`, 'Aniversário de Franca');
  map.set(`${year}-11-30`, 'Santo André (padroeiro de Franca)');


  // Móveis (relativos à Páscoa)
  const easter = easterSunday(year);
  map.set(key(addDays(easter, -48)), 'Carnaval (segunda)');
  map.set(key(addDays(easter, -47)), 'Carnaval (terça)');
  map.set(key(addDays(easter, -2)), 'Sexta-Feira Santa');
  map.set(key(addDays(easter, 60)), 'Corpus Christi');

  cache.set(year, map);
  return map;
}

/* ───── Dias não úteis configuráveis (Configurações > Prazo) ─────
 * As regras vêm da tabela `dias_nao_uteis` e ficam neste módulo para que o
 * cálculo de prazo continue síncrono em todas as telas. */

export interface DiaNaoUtilRegra {
  id: string;
  /** 'nao_util' = dia/período criado; 'feriado_removido' = feriado que voltou a ser dia útil. */
  tipo: 'nao_util' | 'feriado_removido';
  /** YYYY-MM-DD */
  data_inicio: string;
  /** YYYY-MM-DD */
  data_fim: string;
  motivo: string;
  /** Nome opcional do aviso, independente do motivo e do cálculo. */
  nome_aviso?: string;
  /** Progressos de produção parados no período. null/vazio = todos. */
  etapas: string[] | null;
}

const CACHE_KEY = 'dias_nao_uteis_cache_v1';
const MAX_DIAS_PERIODO = 800;

let regras: DiaNaoUtilRegra[] = [];
let feriadosRemovidos = new Set<string>();
let regrasPorDia = new Map<string, DiaNaoUtilRegra[]>();
let versao = 0;
const listeners = new Set<() => void>();

export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function dateToIso(d: Date): string {
  return key(d);
}

function reindexar(list: DiaNaoUtilRegra[]) {
  regras = list;
  feriadosRemovidos = new Set();
  regrasPorDia = new Map();
  for (const r of list) {
    if (!r?.data_inicio || !r?.data_fim) continue;
    const fim = isoToDate(r.data_fim);
    let d = isoToDate(r.data_inicio);
    for (let i = 0; i < MAX_DIAS_PERIODO && d <= fim; i++) {
      const k = key(d);
      if (r.tipo === 'feriado_removido') {
        feriadosRemovidos.add(k);
      } else {
        const arr = regrasPorDia.get(k);
        if (arr) arr.push(r); else regrasPorDia.set(k, [r]);
      }
      d = addDays(d, 1);
    }
  }
}

/** Substitui as regras em uso (chamado ao carregar do banco e nos testes). */
export function setDiasNaoUteis(list: DiaNaoUtilRegra[], persistir = true) {
  reindexar(Array.isArray(list) ? list : []);
  versao++;
  if (persistir) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(regras)); } catch { /* sem storage */ }
  }
  listeners.forEach(l => l());
}

export function getDiasNaoUteis(): DiaNaoUtilRegra[] {
  return regras;
}

export function subscribeDiasNaoUteis(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

export function getDiasNaoUteisVersao(): number {
  return versao;
}

// Última lista conhecida: evita prazo errado enquanto o banco responde.
try {
  const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CACHE_KEY) : null;
  if (raw) reindexar(JSON.parse(raw));
} catch { /* cache inválido */ }

/** A regra para todos os progressos? */
export function regraValeParaTodos(r: Pick<DiaNaoUtilRegra, 'etapas'>): boolean {
  return !r.etapas || r.etapas.length === 0;
}

type EtapaArg = string | null | undefined | (() => string | null | undefined);

/** Regras de dia não útil criadas que atingem a data (qualquer progresso). */
export function getRegrasDoDia(date: Date): DiaNaoUtilRegra[] {
  return regrasPorDia.get(key(date)) || [];
}

/** Feriado em vigor (feriados removidos em Configurações > Prazo não contam). */
export function isHoliday(date: Date): boolean {
  const k = key(date);
  return getNationalHolidays(date.getFullYear()).has(k) && !feriadosRemovidos.has(k);
}

/**
 * Dia útil = não é sábado, domingo, feriado em vigor, nem dia não útil criado.
 * `etapa` é o progresso do pedido naquele dia: um dia não útil restrito a alguns
 * progressos só para o prazo de quem está neles. Sem etapa, só valem as regras
 * que param todos os progressos.
 */
export function isBusinessDay(date: Date, etapa?: EtapaArg): boolean {
  const dow = date.getDay();
  if (dow === 0 || dow === 6) return false;
  if (isHoliday(date)) return false;
  const doDia = regrasPorDia.get(key(date));
  if (!doDia) return true;
  if (doDia.some(regraValeParaTodos)) return false;
  const e = typeof etapa === 'function' ? etapa() : etapa;
  if (!e) return true;
  return !doDia.some(r => r.etapas?.includes(e));
}

export interface HolidayEntry {
  date: Date;
  iso: string;
  name: string;
  dow: number;
  /** Feriado removido em Configurações > Prazo (conta como dia útil). */
  removido?: boolean;
}

/** Feriados de um mês (month: 1-12), em ordem. Removidos só entram com `incluirRemovidos`. */
export function getHolidaysInMonth(year: number, month: number, incluirRemovidos = false): HolidayEntry[] {
  const all = getNationalHolidays(year);
  const out: HolidayEntry[] = [];
  for (const [iso, name] of all) {
    const [y, m, d] = iso.split('-').map(Number);
    if (m === month) {
      const removido = feriadosRemovidos.has(iso);
      if (removido && !incluirRemovidos) continue;
      const date = new Date(y, m - 1, d);
      out.push({ date, iso, name, dow: date.getDay(), removido });
    }
  }
  out.sort((a, b) => a.date.getTime() - b.date.getTime());
  return out;
}

const fmtDia = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

/** "24/12/2026" ou "24/12/2026 a 02/01/2027". */
export function formatPeriodo(r: Pick<DiaNaoUtilRegra, 'data_inicio' | 'data_fim'>): string {
  return r.data_inicio === r.data_fim ? fmtDia(r.data_inicio) : `${fmtDia(r.data_inicio)} a ${fmtDia(r.data_fim)}`;
}

/** Texto do aviso em Meus Pedidos: período e nome opcional, sem progressos. */
export function descreverDiaNaoUtil(r: DiaNaoUtilRegra): string {
  return [formatPeriodo(r), r.nome_aviso?.trim()].filter(Boolean).join(' ');
}
