import { useState } from 'react';
import { ptBR } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { generateBaixaMontagemPeriodoPDF, type BaixaMontagemItem } from '@/lib/pdfGenerators';
import { getValorBaixaMontagem } from '@/lib/montagemValores';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const br = (s: string) => s.split('-').reverse().join('/');

export function MontagemResumoPeriodo({ tipo, operador }: { tipo: 'semana' | 'mes'; operador: string }) {
  const [open, setOpen] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [ano, setAno] = useState(new Date().getFullYear());
  const [range, setRange] = useState<{ de: string; ate: string; titulo: string } | null>(null);
  const [items, setItems] = useState<BaixaMontagemItem[]>([]);
  const [loading, setLoading] = useState(false);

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

  const escolherSegunda = (d?: Date) => {
    if (!d) return;
    const fim = new Date(d); fim.setDate(d.getDate() + 6);
    carregar(iso(d), iso(fim), `Semana ${br(iso(d))} a ${br(iso(fim))}`);
  };
  const escolherMes = (m: number) => {
    const ini = new Date(ano, m, 1); const fim = new Date(ano, m + 1, 0);
    carregar(iso(ini), iso(fim), `${MESES[m]} ${ano}`);
  };

  const dias = [...new Set(items.map(i => i.dataBaixa))];
  const total = items.reduce((a, i) => a + (i.erroMontagem ? 0 : i.valorUnit * i.quantidade), 0);
  const pares = items.reduce((a, i) => a + i.quantidade, 0);

  return (
    <section className="bg-card rounded-2xl border-2 border-border shadow-md p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => setOpen(o => !o)} className="flex items-center gap-2 font-bold text-left">
          <ChevronDown size={18} className={open ? '' : '-rotate-90'} />
          {tipo === 'semana' ? 'Resumo por semana' : 'Resumo por mês'}
          {range && <span className="text-xs font-normal text-muted-foreground">— {range.titulo}</span>}
        </button>
        <Popover open={pickOpen} onOpenChange={setPickOpen}>
          <PopoverTrigger asChild>
            <button className="flex items-center gap-1 px-3 py-1.5 rounded bg-muted text-sm font-bold"><CalendarDays size={16} /> Selecionar</button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-2">
            {tipo === 'semana' ? (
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
            <p className="text-sm text-muted-foreground">Clique em Selecionar para escolher {tipo === 'semana' ? 'a segunda-feira da semana' : 'o mês'}.</p>
          ) : loading ? (
            <div className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={14} /> Carregando...</div>
          ) : (
            <>
              <button onClick={() => generateBaixaMontagemPeriodoPDF(items, range.titulo, operador)} disabled={items.length === 0}
                className="flex items-center gap-2 bg-primary text-primary-foreground rounded-lg px-4 py-2 font-bold text-sm disabled:opacity-40">
                <FileText size={16} /> Gerar PDF
              </button>
              {items.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum pedido baixado no período.</p> : (
                <div className="max-h-[420px] overflow-y-auto text-sm">
                  {dias.map(dia => {
                    const [d, m, y] = dia.split('/').map(Number);
                    return (
                      <div key={dia}>
                        <div className="bg-muted px-2 py-1 font-bold text-xs sticky top-0">{DIAS[new Date(y, m - 1, d).getDay()]} {dia}</div>
                        {items.filter(i => i.dataBaixa === dia).map(i => (
                          <div key={i.id} className="flex items-center gap-2 py-1.5 px-2 border-b border-border">
                            <span className="font-mono font-bold">#{i.numero}</span>
                            <span className="flex-1 truncate text-xs text-muted-foreground">{i.modelo}{i.conserto1Pe ? ' — CONSERTO 1 PÉ' : ''} · qtd {i.quantidade}</span>
                            <span className="font-mono text-xs">{i.erroMontagem ? 'ERRO' : `R$ ${(i.valorUnit * i.quantidade).toFixed(2).replace('.', ',')}`}</span>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                  <div className="flex justify-between font-bold pt-2 px-2"><span>{pares} pares</span><span>R$ {total.toFixed(2).replace('.', ',')}</span></div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
