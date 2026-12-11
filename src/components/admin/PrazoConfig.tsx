import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, ListChecks, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { canAccessPrazo } from '@/lib/prazoAccess';
import { PRODUCTION_STATUSES, BELT_STATUSES, EXTRAS_STATUSES } from '@/lib/order-logic';
import { FINAL_STAGES } from '@/lib/orderDeadline';
import {
  getHolidaysInMonth, dateToIso, formatPeriodo, regraValeParaTodos,
  type DiaNaoUtilRegra,
} from '@/lib/holidays';
import {
  useDiasNaoUteis, useDiasNaoUteisVersao, useSalvarDiaNaoUtil, useRemoverDiaNaoUtil,
} from '@/hooks/useDiasNaoUteis';
import PrazoProducaoAtual from '@/components/PrazoProducaoAtual';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Progressos em que o prazo ainda corre (etapas finais já param o contador). */
export const ETAPAS_PRAZO: string[] = Array.from(
  new Set([...PRODUCTION_STATUSES, ...BELT_STATUSES, ...EXTRAS_STATUSES]),
).filter(e => !FINAL_STAGES.includes(e));

interface FormState {
  id?: string;
  data_inicio: string;
  data_fim: string;
  motivo: string;
  nome_aviso: string;
  todos: boolean;
  etapas: string[];
  /** true = só edita os progressos de um período já criado. */
  soEtapas?: boolean;
}

const PrazoConfig = () => {
  const { user } = useAuth();
  const isAdminMaster = user?.role === 'admin_master';
  const { data: regras = [], isLoading, isError } = useDiasNaoUteis();
  useDiasNaoUteisVersao();
  const salvar = useSalvarDiaNaoUtil();
  const remover = useRemoverDiaNaoUtil();

  const hoje = new Date();
  const [ano, setAno] = useState(hoje.getFullYear());
  const [mes, setMes] = useState(hoje.getMonth() + 1);
  const [form, setForm] = useState<FormState | null>(null);
  const [aRemover, setARemover] = useState<{ id: string; texto: string } | null>(null);

  const mudarMes = (delta: number) => {
    const d = new Date(ano, mes - 1 + delta, 1);
    setAno(d.getFullYear());
    setMes(d.getMonth() + 1);
  };

  const inicioMes = `${ano}-${String(mes).padStart(2, '0')}-01`;
  const fimMes = dateToIso(new Date(ano, mes, 0));

  const feriados = useMemo(
    () => getHolidaysInMonth(ano, mes, true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ano, mes, regras],
  );
  const criadosDoMes = useMemo(
    () => regras.filter(r => r.tipo === 'nao_util' && r.data_inicio <= fimMes && r.data_fim >= inicioMes),
    [regras, inicioMes, fimMes],
  );
  const removidoId = (iso: string) =>
    regras.find(r => r.tipo === 'feriado_removido' && r.data_inicio <= iso && r.data_fim >= iso)?.id;

  const celulas = useMemo(() => {
    const primeiro = new Date(ano, mes - 1, 1);
    const total = new Date(ano, mes, 0).getDate();
    const out: (null | { dia: number; iso: string; fds: boolean; feriado?: string; feriadoRemovido: boolean; criado?: DiaNaoUtilRegra })[] = [];
    for (let i = 0; i < primeiro.getDay(); i++) out.push(null);
    for (let dia = 1; dia <= total; dia++) {
      const date = new Date(ano, mes - 1, dia);
      const iso = dateToIso(date);
      const f = feriados.find(h => h.iso === iso);
      out.push({
        dia, iso,
        fds: date.getDay() === 0 || date.getDay() === 6,
        feriado: f?.name,
        feriadoRemovido: !!f?.removido,
        criado: criadosDoMes.find(r => r.data_inicio <= iso && r.data_fim >= iso),
      });
    }
    return out;
  }, [ano, mes, feriados, criadosDoMes]);

  const abrirNovo = (iso?: string) => setForm({
    data_inicio: iso || '', data_fim: iso || '', motivo: '', nome_aviso: '', todos: true, etapas: [],
  });
  const abrirEtapas = (r: DiaNaoUtilRegra) => setForm({
    id: r.id, data_inicio: r.data_inicio, data_fim: r.data_fim, motivo: r.motivo, nome_aviso: r.nome_aviso || '',
    todos: regraValeParaTodos(r), etapas: r.etapas || [], soEtapas: true,
  });

  const toggleEtapa = (e: string) => setForm(f => f && ({
    ...f, etapas: f.etapas.includes(e) ? f.etapas.filter(x => x !== e) : [...f.etapas, e],
  }));

  const confirmarForm = async () => {
    if (!form) return;
    const inicio = form.data_inicio;
    const fim = form.data_fim || form.data_inicio;
    if (!inicio) { toast.error('Selecione o dia ou o início do período.'); return; }
    if (fim < inicio) { toast.error('O fim do período não pode ser antes do início.'); return; }
    if (!form.motivo.trim()) { toast.error('Informe o motivo.'); return; }
    if (!form.todos && form.etapas.length === 0) { toast.error('Marque pelo menos um progresso ou escolha "Todos os progressos".'); return; }
    const todasMarcadas = form.etapas.length === ETAPAS_PRAZO.length;
    try {
      await salvar.mutateAsync({
        id: form.id, tipo: 'nao_util', data_inicio: inicio, data_fim: fim,
        motivo: form.motivo.trim(), nome_aviso: form.nome_aviso.trim(),
        etapas: form.todos || todasMarcadas ? null : ETAPAS_PRAZO.filter(e => form.etapas.includes(e)),
      });
      toast.success(form.id ? 'Dia não útil atualizado.' : 'Dia não útil criado.');
      setForm(null);
    } catch (e: any) {
      toast.error(e?.message || 'Não foi possível salvar.');
    }
  };

  const removerFeriado = async (iso: string, nome: string) => {
    try {
      await salvar.mutateAsync({ tipo: 'feriado_removido', data_inicio: iso, data_fim: iso, motivo: nome, etapas: null });
      toast.success(`${nome} voltou a contar como dia útil.`);
    } catch (e: any) {
      toast.error(e?.message || 'Não foi possível remover o feriado.');
    }
  };

  const confirmarRemocao = async () => {
    if (!aRemover) return;
    try {
      await remover.mutateAsync(aRemover.id);
      toast.success('Atualizado.');
    } catch (e: any) {
      toast.error(e?.message || 'Não foi possível remover.');
    }
    setARemover(null);
  };

  const br = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };

  if (!canAccessPrazo(user?.role)) return null;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-montserrat text-lg font-semibold lowercase text-foreground">dias não úteis</h2>
            <Button size="sm" onClick={() => abrirNovo()}>
              <Plus className="mr-1 h-4 w-4" /> Novo dia não útil
            </Button>
          </div>

          {isError && (
            <p className="mb-3 text-sm text-destructive">Não foi possível carregar os dias não úteis.</p>
          )}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
            {/* Calendário */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <Button variant="ghost" size="icon" onClick={() => mudarMes(-1)} aria-label="Mês anterior">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="font-medium lowercase text-foreground">{MESES[mes - 1]} de {ano}</span>
                <Button variant="ghost" size="icon" onClick={() => mudarMes(1)} aria-label="Próximo mês">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
                {DIAS_SEMANA.map(d => <div key={d} className="py-1">{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {celulas.map((c, i) => {
                  if (!c) return <div key={`v${i}`} />;
                  const feriadoAtivo = !!c.feriado && !c.feriadoRemovido;
                  const cls = feriadoAtivo
                    ? 'bg-primary text-primary-foreground font-semibold'
                    : c.criado
                      ? 'border border-destructive/50 bg-destructive/15 text-destructive font-semibold'
                      : c.fds
                        ? 'bg-muted text-muted-foreground'
                        : c.feriadoRemovido
                          ? 'border border-dashed border-border text-muted-foreground line-through'
                          : 'text-foreground hover:bg-muted/60';
                  const titulo = feriadoAtivo ? c.feriado
                    : c.criado ? c.criado.motivo
                    : c.fds ? 'Fim de semana'
                    : c.feriadoRemovido ? `${c.feriado} (removido — conta como dia útil)`
                    : 'Criar dia não útil';
                  return (
                    <button
                      key={c.iso}
                      type="button"
                      title={titulo}
                      onClick={() => abrirNovo(c.iso)}
                      className={`flex aspect-square items-center justify-center rounded-md text-sm transition-colors ${cls}`}
                    >
                      {c.dia}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-muted" /> fim de semana</span>
                <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-primary" /> feriado</span>
                <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm border border-destructive/50 bg-destructive/15" /> dia não útil criado</span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Clique em um dia para criar um dia não útil a partir dele.</p>
            </div>

            {/* Lista com motivos */}
            <div>
              <p className="mb-2 text-sm font-medium text-foreground">Motivos em {MESES[mes - 1]}</p>
              {isLoading ? (
                <p className="text-sm text-muted-foreground">Carregando…</p>
              ) : feriados.length === 0 && criadosDoMes.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum feriado ou dia não útil criado neste mês. Sábados e domingos continuam não úteis.</p>
              ) : (
                <ul className="divide-y divide-border/60 rounded-md border border-border">
                  {feriados.map(h => {
                    const idRemovido = h.removido ? removidoId(h.iso) : undefined;
                    return (
                      <li key={h.iso} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                        <span className="tabular-nums text-foreground">{br(h.iso)}</span>
                        <span className={h.removido ? 'text-muted-foreground line-through' : 'text-foreground'}>{h.name}</span>
                        <Badge variant={h.removido ? 'outline' : 'default'} className="text-xs">
                          {h.removido ? 'removido — conta como dia útil' : 'feriado'}
                        </Badge>
                        {!h.removido && (h.dow === 0 || h.dow === 6) && (
                          <span className="text-xs text-muted-foreground">cai no fim de semana</span>
                        )}
                        <span className="ml-auto">
                          {!h.removido ? (
                            <Button variant="ghost" size="sm" disabled={salvar.isPending} onClick={() => removerFeriado(h.iso, h.name)}>
                              Remover como não útil
                            </Button>
                          ) : isAdminMaster && idRemovido ? (
                            <Button variant="ghost" size="sm" onClick={() => setARemover({ id: idRemovido, texto: `${h.name} (${br(h.iso)}) volta a ser feriado e a ser descontado do prazo.` })}>
                              <RotateCcw className="mr-1 h-3.5 w-3.5" /> Voltar a ser feriado
                            </Button>
                          ) : null}
                        </span>
                      </li>
                    );
                  })}
                  {criadosDoMes.map(r => (
                    <li key={r.id} className="px-3 py-2 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular-nums text-foreground">{formatPeriodo(r)}</span>
                        <span className="text-foreground">{r.motivo}</span>
                        <Badge variant="destructive" className="text-xs">dia não útil</Badge>
                        <span className="ml-auto flex items-center gap-1">
                          <Button variant="outline" size="sm" onClick={() => abrirEtapas(r)}>
                            <ListChecks className="mr-1 h-3.5 w-3.5" /> Progressos e aviso
                          </Button>
                          {isAdminMaster && (
                            <Button
                              variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              aria-label="Remover dia não útil"
                              onClick={() => setARemover({ id: r.id, texto: `${formatPeriodo(r)} — ${r.motivo} volta a contar como dia útil no prazo.` })}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {regraValeParaTodos(r) ? 'Todos os progressos parados' : `Somente: ${(r.etapas || []).join(', ')}`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <PrazoProducaoAtual />

      {/* Criar / editar progressos */}
      <Dialog open={!!form} onOpenChange={o => { if (!o) setForm(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-montserrat lowercase">
              {form?.soEtapas ? 'progressos e aviso no período' : 'novo dia não útil'}
            </DialogTitle>
            <DialogDescription>
              {form?.soEtapas
                ? `${form ? formatPeriodo({ data_inicio: form.data_inicio, data_fim: form.data_fim || form.data_inicio }) : ''} — ${form?.motivo}`
                : 'Escolha um dia ou um período (pode ir de um mês a outro) e informe o motivo.'}
            </DialogDescription>
          </DialogHeader>
          {form && (
            <div className="space-y-4">
              {!form.soEtapas && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="dnu-inicio">Dia / início do período</Label>
                      <Input id="dnu-inicio" type="date" value={form.data_inicio}
                        onChange={e => setForm(f => f && ({ ...f, data_inicio: e.target.value, data_fim: !f.data_fim || f.data_fim < e.target.value ? e.target.value : f.data_fim }))} />
                    </div>
                    <div>
                      <Label htmlFor="dnu-fim">Fim do período (opcional)</Label>
                      <Input id="dnu-fim" type="date" value={form.data_fim} min={form.data_inicio || undefined}
                        onChange={e => setForm(f => f && ({ ...f, data_fim: e.target.value }))} />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="dnu-motivo">Motivo</Label>
                    <Input id="dnu-motivo" value={form.motivo} maxLength={120} placeholder="Ex.: Recesso de fim de ano"
                      onChange={e => setForm(f => f && ({ ...f, motivo: e.target.value }))} />
                  </div>
                </>
              )}
              <div>
                <Label htmlFor="dnu-nome-aviso">Nome no aviso de Meus Pedidos (opcional)</Label>
                <Input id="dnu-nome-aviso" value={form.nome_aviso} maxLength={120}
                  placeholder="Ex.: Recesso de fim de ano"
                  onChange={e => setForm(f => f && ({ ...f, nome_aviso: e.target.value }))} />
              </div>
              <div>
                <Label>Progressos de produção não úteis nesse período</Label>
                <p className="mb-2 text-xs text-muted-foreground">
                  Só os pedidos que estiverem nos progressos marcados têm esses dias descontados do prazo. Os demais continuam contando.
                </p>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox checked={form.todos} onCheckedChange={v => setForm(f => f && ({ ...f, todos: v === true }))} />
                  Todos os progressos
                </label>
                {!form.todos && (
                  <>
                    <div className="mt-2 flex gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => setForm(f => f && ({ ...f, etapas: [...ETAPAS_PRAZO] }))}>Marcar todos</Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => setForm(f => f && ({ ...f, etapas: [] }))}>Limpar</Button>
                    </div>
                    <div className="mt-2 grid max-h-64 gap-1 overflow-y-auto rounded-md border border-border p-2 sm:grid-cols-2">
                      {ETAPAS_PRAZO.map(e => (
                        <label key={e} className="flex items-center gap-2 text-sm">
                          <Checkbox checked={form.etapas.includes(e)} onCheckedChange={() => toggleEtapa(e)} />
                          {e}
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
            <Button onClick={confirmarForm} disabled={salvar.isPending}>
              {salvar.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!aRemover} onOpenChange={o => { if (!o) setARemover(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-montserrat lowercase">confirmar</AlertDialogTitle>
            <AlertDialogDescription>{aRemover?.texto}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarRemocao}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PrazoConfig;
