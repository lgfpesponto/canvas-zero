import { useState, useMemo, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BarChart3, DollarSign, AlertTriangle, AlignStartVertical, Check, ChevronDown, ChevronUp, Trash2, HardDrive, Loader2, Wallet, X } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import SpecializedReports from '@/components/SpecializedReports';
import SoladoBoard from '@/components/SoladoBoard';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { dbRowToOrder } from '@/lib/order-logic';
import {
  PRODUCTION_STATUSES_IN_PROD, PROD_PRODUCT_OPTIONS,
  formatCurrency,
} from '@/lib/order-logic';
import { useOrdersQuery } from '@/hooks/useOrdersQuery';
import { LoadingValue } from '@/components/ui/LoadingValue';
import { Skeleton } from '@/components/ui/skeleton';
import type { Order } from '@/contexts/AuthContext';
import { getOrderDeadlineInfo, FINAL_STAGES, isAlertOrder } from '@/lib/orderDeadline';
import { useDiasNaoUteisVersao } from '@/hooks/useDiasNaoUteis';
import { last12MonthsRange, resolveSalesChartMode, DEFAULT_CHART_PRODUCTS, defaultChartVendedores } from '@/lib/salesChartPeriod';

const fadeIn = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.1, duration: 0.5 } })
};

const AdminDashboard = () => {
  useDiasNaoUteisVersao();
  const { user, role } = useAuth();
  const isAdminMaster = role === 'admin_master';

  // Local state
  const [chartRangeMode, setChartRangeMode] = useState<'12m' | 'custom'>('12m');
  const [customStart, setCustomStart] = useState(() => last12MonthsRange().start);
  const [customEnd, setCustomEnd] = useState(() => last12MonthsRange().end);
  const [receberVendedor, setReceberVendedor] = useState('todos');
  const [chartProductFilter, setChartProductFilter] = useState<Set<string>>(new Set(DEFAULT_CHART_PRODUCTS));
  const [chartVendedorFilter, setChartVendedorFilter] = useState<Set<string>>(new Set());
  const [prodProductFilter, setProdProductFilter] = useState<Set<string>>(new Set());
  const [prodVendedorFilter, setProdVendedorFilter] = useState<Set<string>>(new Set());
  const [checkedAlertIds, setCheckedAlertIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem('alert_checked_orders');
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch { return new Set(); }
  });
  const [storageInfo, setStorageInfo] = useState<{ db_size_mb: number; order_count: number; deleted_order_count: number; limit_mb: number } | null>(null);
  const [storageLoading, setStorageLoading] = useState(false);
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [alertCollapsed, setAlertCollapsed] = useState(true);

  // ── Server-side data via RPCs ──
  const [pendingValue, setPendingValue] = useState<number | null>(null);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [productionCounts, setProductionCounts] = useState<{ in_production: number; total: number } | null>(null);
  const [productionLoading, setProductionLoading] = useState(true);
  const [chartData, setChartData] = useState<{ name: string; vendas?: number; dia?: number; semana?: number }[] | null>(null);
  const [chartLoading, setChartLoading] = useState(true);
  const [vendedores, setVendedores] = useState<string[]>([]);
  const [comprovantesRevendedor, setComprovantesRevendedor] = useState<{ count: number; total: number } | null>(null);
  const [comprovantesLoading, setComprovantesLoading] = useState(true);
  const [ajustesPendentes, setAjustesPendentes] = useState<number>(0);
  const [ajustesPendentesRows, setAjustesPendentesRows] = useState<Array<{ id: string; order_id: string; numero: string; vendedor: string; motivo: string; desconto_solicitado: number | null; valor_solicitado: number | null }>>([]);
  const [ajusteActionId, setAjusteActionId] = useState<string | null>(null);
  const [ajusteRejectId, setAjusteRejectId] = useState<string | null>(null);
  const [ajusteRejectMsg, setAjusteRejectMsg] = useState('');

  // Fetch vendedores list (via RPC distinct — barato e indexado)
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.rpc('get_vendedores_distinct' as any);
      if (error || !Array.isArray(data)) return;
      const lista = (data as string[]).filter(Boolean);
      setVendedores(lista);
      setChartVendedorFilter(new Set(defaultChartVendedores(lista)));
    })();
  }, []);


  // Fetch pending value via RPC
  useEffect(() => {
    setPendingLoading(true);
    (async () => {
      try {
        const vendor = receberVendedor === 'todos' ? null : receberVendedor;
        const { data } = await supabase.rpc('get_pending_value', { vendor });
        setPendingValue(data !== null && data !== undefined ? Number(data) : 0);
      } finally {
        setPendingLoading(false);
      }
    })();
  }, [receberVendedor]);

  // Fetch production counts via RPC
  useEffect(() => {
    setProductionLoading(true);
    (async () => {
      try {
        const productTypes = prodProductFilter.size > 0 ? [...prodProductFilter] : null;
        const vendors = prodVendedorFilter.size > 0 ? [...prodVendedorFilter] : null;
        const { data } = await supabase.rpc('get_production_counts', {
          product_types: productTypes,
          vendors: vendors,
        });
        if (data && data.length > 0) {
          setProductionCounts({ in_production: Number(data[0].in_production), total: Number(data[0].total) });
        } else {
          setProductionCounts({ in_production: 0, total: 0 });
        }
      } finally {
        setProductionLoading(false);
      }
    })();
  }, [prodProductFilter, prodVendedorFilter]);

  // Fetch chart data via RPC
  const chartRange = chartRangeMode === '12m' ? last12MonthsRange() : { start: customStart, end: customEnd };
  const chartRangeValid = !!chartRange.start && !!chartRange.end && chartRange.start <= chartRange.end;
  const chartMode = chartRangeValid ? resolveSalesChartMode(chartRange.start, chartRange.end) : 'mes';
  useEffect(() => {
    if (!isAdminMaster || !chartRangeValid) { setChartLoading(false); return; }
    let cancelled = false;
    setChartLoading(true);
    (async () => {
      try {
        const { data, error } = await supabase.rpc('get_sales_chart_admin' as any, {
          start_date: chartRange.start,
          end_date: chartRange.end,
          bucket_mode: chartMode,
          vendors: chartVendedorFilter.size > 0 ? [...chartVendedorFilter] : null,
          products: chartProductFilter.size > 0 ? [...chartProductFilter] : null,
        });
        if (cancelled) return;
        if (error) { toast.error('Erro ao carregar gráfico: ' + error.message); setChartData([]); return; }
        const rows = (data as any[]) || [];
        const fmt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
        const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        if (chartMode === 'dia_semana') {
          const days = rows.filter(r => r.series === 'dia');
          // Semanas do mês: blocos de 7 dias a partir do início (1–7, 8–14, ...); total da semana repetido nos seus dias.
          const weekTotals: number[] = [];
          days.forEach((d, i) => { const w = Math.floor(i / 7); weekTotals[w] = (weekTotals[w] || 0) + Number(d.vendas); });
          setChartData(days.map((d, i) => {
            const w = Math.floor(i / 7);
            const first = days[w * 7].bucket_date;
            const last = days[Math.min(w * 7 + 6, days.length - 1)].bucket_date;
            return { name: fmt(d.bucket_date), dia: Number(d.vendas), semana: weekTotals[w], semanaLabel: `${w + 1} (${fmt(first)}–${fmt(last)})` };
          }));
        } else {
          setChartData(rows.map(r => ({
            name: chartMode === 'ano' ? r.bucket_date.slice(0, 4) : `${MESES[Number(r.bucket_date.slice(5, 7)) - 1]}/${r.bucket_date.slice(2, 4)}`,
            vendas: Number(r.vendas),
          })));
        }
      } finally {
        if (!cancelled) setChartLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isAdminMaster, chartRangeValid, chartRange.start, chartRange.end, chartMode, chartProductFilter, chartVendedorFilter]);

  // Fetch comprovantes pendentes do revendedor (apenas admin_master)
  const fetchComprovantesPendentes = useCallback(async () => {
    if (!isAdminMaster) { setComprovantesLoading(false); return; }
    setComprovantesLoading(true);
    try {
      const { data } = await supabase
        .from('revendedor_comprovantes' as any)
        .select('valor')
        .eq('status', 'pendente');
      if (data) {
        const total = (data as any[]).reduce((s, c) => s + Number(c.valor || 0), 0);
        setComprovantesRevendedor({ count: data.length, total });
      } else {
        setComprovantesRevendedor({ count: 0, total: 0 });
      }
    } finally {
      setComprovantesLoading(false);
    }
  }, [isAdminMaster]);

  useEffect(() => { fetchComprovantesPendentes(); }, [fetchComprovantesPendentes]);

  // Solicitações de ajuste pendentes (com detalhes para ações inline)
  const loadAjustesPendentes = useCallback(async () => {
    if (!isAdminMaster) return;
    const { data } = await supabase
      .from('order_ajuste_solicitacoes' as any)
      .select('id, order_id, numero, vendedor, motivo, desconto_solicitado, valor_solicitado')
      .eq('status', 'pendente')
      .order('created_at', { ascending: false });
    const rows = (data as any[]) || [];
    setAjustesPendentesRows(rows);
    setAjustesPendentes(rows.length);
  }, [isAdminMaster]);
  useEffect(() => { void loadAjustesPendentes(); }, [loadAjustesPendentes]);

  const handleAjusteAprovar = async (id: string) => {
    setAjusteActionId(id);
    const { error } = await supabase.rpc('aprovar_ajuste_solicitacao' as any, { _solicitacao_id: id });
    setAjusteActionId(null);
    if (error) { toast.error(error.message); return; }
    toast.success('Ajuste aprovado e aplicado');
    void loadAjustesPendentes();
  };
  const handleAjusteRecusar = async () => {
    if (!ajusteRejectId) return;
    const id = ajusteRejectId;
    setAjusteActionId(id);
    const { error } = await supabase.rpc('recusar_ajuste_solicitacao' as any, {
      _solicitacao_id: id,
      _resposta: ajusteRejectMsg.trim() || null,
    });
    setAjusteActionId(null);
    if (error) { toast.error(error.message); return; }
    toast.success('Solicitação recusada');
    setAjusteRejectId(null); setAjusteRejectMsg('');
    void loadAjustesPendentes();
  };


  // Solado board queries via useOrdersQuery
  const { orders: solaCouroOrders } = useOrdersQuery({
    onlyBotas: true,
    soladoValues: ['couro reta', 'couro carrapeta', 'couro carrapeta com espaço espora', 'couro carrapeta com espaço de espora'],
  });

  const { orders: solaRusticaOrders } = useOrdersQuery({
    onlyBotas: true,
    soladoValues: ['rústica'],
  });

  const { orders: viraColoridaOrders } = useOrdersQuery({
    onlyBotas: true,
    corViraValues: ['rosa', 'preta'],
  });

  // Alert orders: pedidos atrasados (incl. regredidos de etapa final), exclui Estoque.
  const [alertOrders, setAlertOrders] = useState<Order[]>([]);
  useEffect(() => {
    if (!isAdminMaster) return;
    let cancelled = false;
    (async () => {
      const FINAL = FINAL_STAGES;
      const BATCH = 1000;
      let offset = 0;
      const all: Order[] = [];
      while (true) {
        const { data, error } = await supabase.from('orders').select('*')
          .not('status', 'in', `(${FINAL.join(',')})`)
          .neq('vendedor', 'Estoque')
          .order('data_criacao', { ascending: true })
          .order('hora_criacao', { ascending: true })
          .range(offset, offset + BATCH - 1);
        if (cancelled) return;
        if (error) { console.error('alert orders fetch error:', error); break; }
        const rows = data || [];
        all.push(...rows.map(dbRowToOrder));
        if (rows.length < BATCH) break;
        offset += BATCH;
      }
      if (cancelled) return;
      setAlertOrders(all.filter(o => isAlertOrder(o as any)));
    })();
    return () => { cancelled = true; };
  }, [isAdminMaster]);

  // Side effects
  const fetchStorageInfo = useCallback(async () => {
    if (!isAdminMaster) return;
    setStorageLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('storage-info');
      if (!error && data) {
        setStorageInfo(data);
        sessionStorage.setItem('storage_info', JSON.stringify(data));
      }
    } catch {} finally { setStorageLoading(false); }
  }, [isAdminMaster]);

  useEffect(() => { fetchStorageInfo(); }, [fetchStorageInfo]);

  const handleCleanup = async () => {
    setCleanupLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('cleanup-old-orders');
      if (error) { toast.error('Erro ao limpar dados: ' + error.message); }
      else { toast.success(`Limpeza concluída! ${data.orders_cleaned} pedidos podados, ${data.deleted_orders_removed} registros removidos.`); fetchStorageInfo(); }
    } catch { toast.error('Erro ao limpar dados'); }
    finally { setCleanupLoading(false); }
  };

  const handleChecked = (orderId: string) => {
    setCheckedAlertIds(prev => {
      const next = new Set(prev);
      next.add(orderId);
      localStorage.setItem('alert_checked_orders', JSON.stringify([...next]));
      return next;
    });
  };

  const filteredAlertOrders = alertOrders.filter(o => !checkedAlertIds.has(o.id));

  return (
    <section className="container mx-auto px-4 py-8">
      {isAdminMaster && !comprovantesLoading && comprovantesRevendedor && comprovantesRevendedor.count > 0 && (
        <Link
          to="/financeiro?tab=receber#comprovantes-revendedor"
          className="block mb-6 rounded-xl border-2 border-destructive bg-destructive/5 p-5 hover:bg-destructive/10 transition-colors"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Wallet className="text-destructive" size={28} />
              <div>
                <div className="font-bold text-lg">Comprovantes a entrar</div>
                <div className="text-sm text-muted-foreground">
                  {comprovantesRevendedor!.count} {comprovantesRevendedor!.count === 1 ? 'comprovante enviado' : 'comprovantes enviados'} pelos vendedores · Total{' '}
                  <strong className="text-destructive">{formatCurrency(comprovantesRevendedor!.total)}</strong>
                </div>
              </div>
            </div>
            <span className="px-4 py-2 rounded-md bg-destructive text-destructive-foreground text-sm font-bold">
              Aprovar agora →
            </span>
          </div>
        </Link>
      )}
      {isAdminMaster && ajustesPendentes > 0 && (
        <Link
          to="/admin/solicitacoes-ajuste"
          className="block mb-6 rounded-xl border-2 border-amber-500 bg-amber-50 dark:bg-amber-500/10 p-5 hover:bg-amber-100/60 dark:hover:bg-amber-500/20 transition-colors"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <DollarSign className="text-amber-600" size={28} />
              <div>
                <div className="font-bold text-lg">Solicitações de ajuste de valor</div>
                <div className="text-sm text-muted-foreground">
                  {ajustesPendentes} {ajustesPendentes === 1 ? 'pedido aguardando' : 'pedidos aguardando'} sua decisão
                </div>
              </div>
            </div>
            <span className="px-4 py-2 rounded-md bg-amber-600 text-white text-sm font-bold">
              Ver página completa →
            </span>
          </div>
        </Link>
      )}

      <AlertDialog open={!!ajusteRejectId} onOpenChange={(o) => { if (!o) setAjusteRejectId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Recusar solicitação de ajuste</AlertDialogTitle>
            <AlertDialogDescription>
              Opcional: escreva uma resposta para o vendedor. Ele receberá uma notificação de recusa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <textarea
            value={ajusteRejectMsg}
            onChange={(e) => setAjusteRejectMsg(e.target.value)}
            rows={3}
            placeholder="Motivo da recusa (opcional)..."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleAjusteRecusar} className="bg-destructive text-destructive-foreground hover:opacity-90">
              Confirmar recusa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Left column */}
        <div className="space-y-6">
          {/* Sales chart */}
          <motion.div initial="hidden" animate="visible" variants={fadeIn} custom={0} className="bg-card rounded-xl p-6 western-shadow">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-bold flex items-center gap-2">
                <BarChart3 className="text-primary" size={22} /> Quantidade de vendas
              </h2>
            </div>
            <div className="flex gap-2 mb-4 flex-wrap items-center">
              {([['12m', 'Últimos 12 meses'], ['custom', 'Personalizado']] as const).map(([v, label]) =>
                <button key={v} onClick={() => setChartRangeMode(v)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-colors ${chartRangeMode === v ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-primary/10'}`}>
                  {label}
                </button>
              )}
              {chartRangeMode === 'custom' && (
                <div className="flex gap-2 items-center text-xs">
                  <input type="date" aria-label="Data inicial" value={customStart} onChange={e => setCustomStart(e.target.value)} className="rounded-md border border-input bg-background px-2 py-1" />
                  <span>até</span>
                  <input type="date" aria-label="Data final" value={customEnd} onChange={e => setCustomEnd(e.target.value)} className="rounded-md border border-input bg-background px-2 py-1" />
                </div>
              )}
            </div>
            {!chartRangeValid && <p className="text-xs text-destructive mb-2">A data final precisa ser igual ou depois da inicial.</p>}
            <div className="flex gap-2 mb-4 flex-wrap">
              <Popover>
                <PopoverTrigger asChild>
                  <button className="px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider bg-muted text-muted-foreground hover:bg-primary/10 transition-colors flex items-center gap-1">
                    Produtos {chartProductFilter.size > 0 ? `(${chartProductFilter.size})` : '(todos)'} <ChevronDown size={14} />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-56 p-2 max-h-60 overflow-y-auto">
                  <div className="flex gap-1 mb-1 pb-1 border-b">
                    <button type="button" className="flex-1 text-xs font-semibold px-2 py-1 rounded hover:bg-muted" onClick={() => setChartProductFilter(new Set(PROD_PRODUCT_OPTIONS.map(o => o.value)))}>Selecionar todos</button>
                    <button type="button" className="flex-1 text-xs font-semibold px-2 py-1 rounded hover:bg-muted" onClick={() => setChartProductFilter(new Set())}>Limpar</button>
                  </div>
                  {PROD_PRODUCT_OPTIONS.map(opt => (
                    <label key={opt.value} className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer text-sm">
                      <Checkbox checked={chartProductFilter.has(opt.value)} onCheckedChange={(checked) => {
                        setChartProductFilter(prev => { const next = new Set(prev); checked ? next.add(opt.value) : next.delete(opt.value); return next; });
                      }} />
                      {opt.label}
                    </label>
                  ))}
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild>
                  <button className="px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider bg-muted text-muted-foreground hover:bg-primary/10 transition-colors flex items-center gap-1">
                    Vendedores {chartVendedorFilter.size > 0 ? `(${chartVendedorFilter.size})` : '(todos)'} <ChevronDown size={14} />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-52 p-2 max-h-60 overflow-y-auto">
                  <div className="flex gap-1 mb-1 pb-1 border-b">
                    <button type="button" className="flex-1 text-xs font-semibold px-2 py-1 rounded hover:bg-muted" onClick={() => setChartVendedorFilter(new Set(['Estoque', ...vendedores.filter(v => v !== 'Estoque')]))}>Selecionar todos</button>
                    <button type="button" className="flex-1 text-xs font-semibold px-2 py-1 rounded hover:bg-muted" onClick={() => setChartVendedorFilter(new Set())}>Limpar</button>
                  </div>
                  {['Estoque', ...vendedores.filter(v => v !== 'Estoque')].map(v => (
                    <label key={v} className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer text-sm">
                      <Checkbox checked={chartVendedorFilter.has(v)} onCheckedChange={(checked) => {
                        setChartVendedorFilter(prev => { const next = new Set(prev); checked ? next.add(v) : next.delete(v); return next; });
                      }} />
                      {v === 'Estoque' ? 'Estoque (produzido)' : v}
                    </label>
                  ))}
                </PopoverContent>
              </Popover>
            </div>
            <div className="h-64">
              {chartLoading && !chartData ? (
                <div className="h-full w-full flex items-center justify-center">
                  <Skeleton className="h-full w-full" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(30 20% 80%)" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'hsl(20 10% 40%)' }} />
                    <YAxis tick={{ fontSize: 12, fill: 'hsl(20 10% 40%)' }} />
                    {chartMode === 'dia_semana' ? (<>
                      <Tooltip formatter={(v: number, key: string, item: any) => [v, key === 'semana' ? `Semana ${item?.payload?.semanaLabel ?? ''}` : 'Dia']} />
                      <Legend />
                      <Line type="monotone" dataKey="dia" name="Por dia" stroke="hsl(25 85% 48%)" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="stepAfter" dataKey="semana" name="Por semana" stroke="hsl(210 60% 40%)" strokeWidth={3} dot={false} />
                    </>) : (<>
                      <Tooltip formatter={(v: number) => [v, 'Vendas']} />
                      <Line type="monotone" dataKey="vendas" stroke="hsl(25 85% 48%)" strokeWidth={3} dot={{ fill: 'hsl(25 85% 48%)', r: 5 }} />
                    </>)}
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </motion.div>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* A receber */}
          <motion.div initial="hidden" animate="visible" variants={fadeIn} custom={0} className="bg-card rounded-xl p-6 western-shadow">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-bold flex items-center gap-2">
                <DollarSign className="text-primary" size={22} /> A receber
              </h2>
              <Select value={receberVendedor} onValueChange={setReceberVendedor}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Todos vendedores" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos vendedores</SelectItem>
                  {vendedores.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="bg-muted rounded-lg p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Valor a Receber</p>
              <p className="text-3xl font-bold text-primary mt-1">
                <LoadingValue loading={pendingLoading} hasData={pendingValue !== null} size={24}>
                  {formatCurrency(pendingValue ?? 0)}
                </LoadingValue>
              </p>
            </div>
          </motion.div>

          {/* Produtos na produção */}
          <motion.div initial="hidden" animate="visible" variants={fadeIn} custom={1} className="bg-card rounded-xl p-6 western-shadow">
            <h2 className="text-xl font-display font-bold flex items-center gap-2 mb-4">
              <AlignStartVertical className="text-primary" size={22} /> Produtos na produção
            </h2>
            <div className="flex gap-2 mb-4 flex-wrap">
              <Popover>
                <PopoverTrigger asChild>
                  <button className="px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider bg-muted text-muted-foreground hover:bg-primary/10 transition-colors flex items-center gap-1">
                    Produto {prodProductFilter.size > 0 && `(${prodProductFilter.size})`} <ChevronDown size={14} />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-56 p-2 max-h-60 overflow-y-auto">
                  <div className="flex gap-1 mb-1 pb-1 border-b">
                    <button type="button" className="flex-1 text-xs font-semibold px-2 py-1 rounded hover:bg-muted" onClick={() => setProdProductFilter(new Set(PROD_PRODUCT_OPTIONS.map(o => o.value)))}>Selecionar todos</button>
                    <button type="button" className="flex-1 text-xs font-semibold px-2 py-1 rounded hover:bg-muted" onClick={() => setProdProductFilter(new Set())}>Limpar</button>
                  </div>
                  {PROD_PRODUCT_OPTIONS.map(opt => (
                    <label key={opt.value} className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer text-sm">
                      <Checkbox checked={prodProductFilter.has(opt.value)} onCheckedChange={(checked) => {
                        setProdProductFilter(prev => { const next = new Set(prev); checked ? next.add(opt.value) : next.delete(opt.value); return next; });
                      }} />
                      {opt.label}
                    </label>
                  ))}
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild>
                  <button className="px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider bg-muted text-muted-foreground hover:bg-primary/10 transition-colors flex items-center gap-1">
                    Vendedor {prodVendedorFilter.size > 0 && `(${prodVendedorFilter.size})`} <ChevronDown size={14} />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-48 p-2 max-h-60 overflow-y-auto">
                  <div className="flex gap-1 mb-1 pb-1 border-b">
                    <button type="button" className="flex-1 text-xs font-semibold px-2 py-1 rounded hover:bg-muted" onClick={() => setProdVendedorFilter(new Set(vendedores))}>Selecionar todos</button>
                    <button type="button" className="flex-1 text-xs font-semibold px-2 py-1 rounded hover:bg-muted" onClick={() => setProdVendedorFilter(new Set())}>Limpar</button>
                  </div>
                  {vendedores.map(v => (
                    <label key={v} className="flex items-center gap-2 p-1.5 hover:bg-muted rounded cursor-pointer text-sm">
                      <Checkbox checked={prodVendedorFilter.has(v)} onCheckedChange={(checked) => {
                        setProdVendedorFilter(prev => { const next = new Set(prev); checked ? next.add(v) : next.delete(v); return next; });
                      }} />
                      {v}
                    </label>
                  ))}
                </PopoverContent>
              </Popover>
            </div>
            <div className="bg-muted rounded-lg p-4 mb-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Total em produção</p>
              <p className="text-3xl font-bold text-primary mt-1">
                <LoadingValue loading={productionLoading} hasData={productionCounts !== null} size={24}>
                  {productionCounts?.in_production ?? 0} {(productionCounts?.in_production ?? 0) === 1 ? 'produto' : 'produtos'}
                </LoadingValue>
              </p>
            </div>
            <Progress value={productionCounts && productionCounts.in_production > 0 ? Math.min(productionCounts.in_production / Math.max(productionCounts.total, 1) * 100, 100) : 0} className="h-3" />
            <p className="text-xs text-muted-foreground mt-2">
              <LoadingValue loading={productionLoading} hasData={productionCounts !== null} size={14}>
                {productionCounts?.in_production ?? 0} de {productionCounts?.total ?? 0} produtos totais estão em produção
              </LoadingValue>
            </p>
          </motion.div>
        </div>
      </div>




      {/* Specialized reports */}
      <div className="mt-8">
        <motion.div initial="hidden" animate="visible" variants={fadeIn} custom={4}>
          <SpecializedReports reports={isAdminMaster
            ? ['escalacao', 'forro', 'palmilha', 'forma', 'pesponto', 'metais', 'bordados', 'corte', 'expedicao', 'cobranca', 'extras_cintos', 'comissao_bordado']
            : ['escalacao', 'forro', 'palmilha', 'forma', 'pesponto', 'metais', 'bordados', 'corte', 'expedicao', 'cobranca', 'extras_cintos']} />
        </motion.div>
      </div>

      <div className="mt-8 space-y-6">
        <SoladoBoard title="Pedidos com sola de couro" orders={solaCouroOrders} storageKey="dismissed_sola_couro" />
        <SoladoBoard title="Pedidos com sola rústica" orders={solaRusticaOrders} storageKey="dismissed_sola_rustica" />
        <SoladoBoard title="Pedidos com vira colorida" orders={viraColoridaOrders} storageKey="dismissed_vira_colorida" />
      </div>

      {/* Storage monitoring — only admin_master */}
      {isAdminMaster && storageInfo && (
        <div className="mt-8">
          <motion.div initial="hidden" animate="visible" variants={fadeIn} custom={5} className="bg-card rounded-xl p-6 western-shadow">
            <h2 className="text-xl font-display font-bold flex items-center gap-2 mb-4">
              <HardDrive className="text-primary" size={22} /> Armazenamento Supabase
            </h2>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-muted-foreground">
                    {storageInfo.db_size_mb} MB / {storageInfo.limit_mb} MB
                  </span>
                  {storageInfo.db_size_mb / storageInfo.limit_mb > 0.8 && (
                    <span className="text-xs font-bold text-destructive flex items-center gap-1">
                      <AlertTriangle size={14} /> Próximo do limite!
                    </span>
                  )}
                </div>
                <Progress
                  value={Math.min((storageInfo.db_size_mb / storageInfo.limit_mb) * 100, 100)}
                  className={`h-4 ${storageInfo.db_size_mb / storageInfo.limit_mb > 0.8 ? '[&>div]:bg-destructive' : ''}`}
                />
              </div>
              <div className="flex gap-4 text-sm text-muted-foreground">
                <span>{storageInfo.order_count} pedidos no banco</span>
                <span>{storageInfo.deleted_order_count} registros de pedidos apagados</span>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    disabled={cleanupLoading}
                    className="px-4 py-2 bg-destructive text-destructive-foreground rounded-lg text-sm font-bold hover:bg-destructive/90 transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    {cleanupLoading ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                    Limpar dados antigos
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Tem certeza que deseja limpar os dados antigos?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Pedidos com status <strong>"Pago"</strong> há mais de 90 dias terão seus detalhes removidos permanentemente (fotos, histórico, alterações, observações, número, modelo, etc.).
                      <br /><br />
                      <strong>Apenas vendedor, quantidade e valor serão mantidos</strong> para os gráficos de vendas.
                      <br /><br />
                      Essa ação não pode ser desfeita.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={handleCleanup} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                      Confirmar limpeza
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </motion.div>
        </div>
      )}
    </section>
  );
};

export default AdminDashboard;
