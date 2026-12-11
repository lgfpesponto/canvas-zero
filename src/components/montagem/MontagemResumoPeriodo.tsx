import { useState } from 'react';
import { ptBR } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { agruparBaixaMontagem, generateBaixaMontagemPeriodoPDF, generateBaixaMontagemResumidoPDF, generateBaixaMontagemResumidoPeriodoPDF, type BaixaMontagemItem } from '@/lib/pdfGenerators';
import { getValorBaixaMontagem } from '@/lib/montagemValores';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, FileText, ListChecks, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const br = (s: string) => s.split('-').reverse().join('/');

export function MontagemResumoPeriodo({ tipo, operador }: { tipo: 'dia' | 'semana' | 'mes'; operador: string }) {
  const [open, setOpen] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [ano, setAno] = useState(new Date().getFullYear());
  const [range, setRange] = useState<{ de: string; ate: string; titulo: string } | null>(null);
  const [items, setItems] = useState<BaixaMontagemItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState('');

  const carregar = async (de: string, ate: string, titulo: string) => {
    setRange({ de, ate, titulo }); setPickOpen(false); setOpen(true); setLoading(true);
    try {
      const { data, error } = await supabase.rpc('montagem_baixas_periodo' as any, { _de: de, _ate: ate } as any);
      if (error) throw error;
      setItems(((data as any[]) || []).map(r => ({
        id: r.id, numero: r.numero, modelo: r.modelo, quantidade: r.quantidade || 1,
        dataBaixa: br(r.data_baixa), erroMontagem: !!r.erro_montagem, conserto1Pe: !r.erro_montagem && !!r.conserto_1pe,
        valorUnit: getValorBaixaMontagem(r.modelo, !!r.erro_montagem, !!r.conserto_1pe),
      })));
    } catch (e: any) {
      toast.error('Erro ao carregar: ' + (e?.message || e)); setItems([]);
    } finally { setLoading(false); }
  };

  const escolherDia = (d?: Date) => { if (d) carregar(iso(d), iso(d), `Dia ${br(iso(d))}`); };
  const escolherSegunda = (d?: Date) => {
    if (!d) return;
    const fim = new Date(d); fim.setDate(d.getDate() + 6);
    carregar(iso(d), iso(fim), `Semana ${br(iso(d))} a ${br(iso(fim))}`);
  };
  const escolherMes = (m: number) => {
    const ini = new Date(ano, m, 1); const fim = new Date(ano, m + 1, 0);
    carregar(iso(ini), iso(fim), `${MESES[m]} ${ano}`);
  };

  const q = busca.trim().toLowerCase().replace(/^#/, '');
  const visiveis = q ? items.filter(i => String(i.numero).toLowerCase().includes(q) || (i.modelo || '').toLowerCase().includes(q)) : items;
  const dias = [...new Set(visiveis.map(i => i.dataBaixa))];
  const grupos = agruparBaixaMontagem(items);
  const brl = (n: number) => `R$ ${n.toFixed(2).replace('.', ',')}`;
  const total = items.reduce((a, i) => a + (i.erroMontagem ? 0 : i.valorUnit * i.quantidade), 0);
  const pares = items.reduce((a, i) => a + i.quantidade, 0);

  return (
    <section className="bg-card rounded-2xl border-2 border-border shadow-md p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => setOpen(o => !o)} className="flex items-center gap-2 font-bold text-left">
          <ChevronDown size={18} className={open ? '' : '-rotate-90'} />
          {tipo === 'dia' ? 'Resumo do dia' : tipo === 'semana' ? 'Resumo por semana' : 'Resumo por mês'}
          {range && <span className="text-xs font-normal text-muted-foreground">— {range.titulo}</span>}
        </button>
        <Popover open={pickOpen} onOpenChange={setPickOpen}>
          <PopoverTrigger asChild>
            <button className="flex items-center gap-1 px-3 py-1.5 rounded bg-muted text-sm font-bold"><CalendarDays size={16} /> Selecionar</button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-2">
            {tipo === 'dia' ? (
              <Calendar mode="single" locale={ptBR} disabled={d => d > new Date()}
                selected={range ? new Date(range.de + 'T12:00') : undefined} onSelect={escolherDia} />
            ) : tipo === 'semana' ? (
              <Calendar mode="single" locale={ptBR} disabled={d => d.getDay() !== 1}
                selected={range ? new Date(range.de + 'T12:00') : undefined} onSelect={escolherSegunda} />
            ) : (
              <div className="w-64 space-y-2">
                <div className="flex items-center justify-between">
                  <button onClick={() => setAno(a => a - 1)} className="p-1 rounded hover:bg-muted"><ChevronLeft size={16} /></button>
                  <span className="font-bold">{ano}</span>
                  <button onClick={() => setAno(a => a + 1)} className="p-1 rounded hover:bg-muted"><ChevronRight size={16} /></button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {MESES.map((m, i) => (
                    <button key={m} onClick={() => escolherMes(i)} className="px-2 py-1.5 rounded text-sm hover:bg-primary hover:text-primary-foreground border border-border">{m.slice(0, 3)}</button>
                  ))}
                </div>
              </div>
            )}
          </PopoverContent>
        </Popover>
      </div>

      {open && (
        <div className="space-y-2">
          {!range ? (
            <p className="text-sm text-muted-foreground">Clique em Selecionar para escolher {tipo === 'dia' ? 'o dia' : tipo === 'semana' ? 'a segunda-feira da semana' : 'o mês'}.</p>
          ) : loading ? (
            <div className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={14} /> Carregando...</div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => generateBaixaMontagemPeriodoPDF(items, range.titulo, operador)} disabled={items.length === 0}
                  className="flex items-center gap-2 bg-primary text-primary-foreground rounded-lg px-4 py-2 font-bold text-sm disabled:opacity-40">
                  <FileText size={16} /> PDF completo
                </button>
                <button onClick={() => tipo === 'dia' ? generateBaixaMontagemResumidoPDF(items, operador, range.titulo) : generateBaixaMontagemResumidoPeriodoPDF(items, operador, range.titulo)} disabled={items.length === 0}
                  className="flex items-center gap-2 bg-secondary text-secondary-foreground rounded-lg px-4 py-2 font-bold text-sm disabled:opacity-40">
                  <ListChecks size={16} /> {tipo === 'dia' ? 'PDF resumido (2 vias)' : 'PDF resumido'}
                </button>
              </div>
              {items.length > 0 && (
                <>
                  <div className="border border-border rounded-lg p-2 text-xs font-mono space-y-0.5">
                    {grupos.map(g => {
                      const erro = g.label === 'ERRO (não cobra)';
                      return (
                        <div key={`${g.label}-${g.valorUnit}`} className={`flex justify-between gap-2 ${erro ? 'text-destructive' : g.label ? 'text-primary' : ''}`}>
                          <span>{g.qtd} × {erro ? 'ERRO MONTAGEM' : `${brl(g.valorUnit)}${g.label ? ` (${g.label} 50%)` : ''}`}</span>
                          <span>{erro ? 'não cobrado' : brl(g.total)}</span>
                        </div>
                      );
                    })}
                    <div className="flex justify-between font-bold text-sm pt-1 border-t border-border mt-1"><span>{pares} pares</span><span>TOTAL {brl(total)}</span></div>
                  </div>
                  <div className="relative">
                    <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar pedido ou modelo"
                      className="w-full pl-7 pr-2 py-1.5 rounded border border-border bg-background text-sm" />
                  </div>
                </>
              )}
              {items.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum pedido baixado no período.</p> : (
                <div className="max-h-[420px] overflow-y-auto text-sm">
                  {dias.map(dia => {
                    const [d, m, y] = dia.split('/').map(Number);
                    return (
                      <div key={dia}>
                        <div className="bg-muted px-2 py-1 font-bold text-xs sticky top-0">{DIAS[new Date(y, m - 1, d).getDay()]} {dia}</div>
                        {visiveis.filter(i => i.dataBaixa === dia).map(i => (
                          <div key={i.id} className="flex items-center gap-2 py-1.5 px-2 border-b border-border">
                            <span className="font-mono font-bold">#{i.numero}</span>
                            <span className="flex-1 truncate text-xs text-muted-foreground">{i.modelo}{i.conserto1Pe ? ' — CONSERTO 1 PÉ' : ''} · qtd {i.quantidade}</span>
                            <span className="font-mono text-xs">{i.erroMontagem ? 'ERRO' : `R$ ${(i.valorUnit * i.quantidade).toFixed(2).replace('.', ',')}`}</span>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                  {visiveis.length === 0 && <p className="text-sm text-muted-foreground p-2">Nenhum pedido encontrado.</p>}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
