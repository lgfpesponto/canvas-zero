import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { HandHelping, Plus, Undo2, X, Search, History, ArrowLeft, FileText } from 'lucide-react';
import EstoqueFoto from './EstoqueFoto';
import { estoqueGroupKey } from '@/lib/estoqueGroupKey';
import { gerarEmprestimosPdf, type EmprestimoPdfRow } from '@/lib/emprestimosPdf';

interface Emprestimo {
  id: string;
  produto_id: string;
  tamanho: string;
  quantidade: number;
  vendedor_id: string | null;
  vendedor_nome: string;
  status: 'ativo' | 'devolvido';
  observacao: string | null;
  numero_pedido: string | null;
  created_at: string;
  devolvido_em: string | null;
}

interface Produto {
  id: string;
  nome: string;
  sku_base: string;
  tamanho: string;
  quantidade: number;
  foto_url: string | null;
}

interface Grupo { key: string; nome: string; foto_url: string | null; tamanhos: Produto[] }

interface Props {
  canManage: boolean;      // admin_master ou admin_producao
  isAdminMaster?: boolean;
  currentUserId?: string;
  currentUserNome?: string;
}

interface SelItem { produto_id: string; tamanho: string; produto_nome: string; quantidade: number; max: number }

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

const EstoqueEmprestimosPanel = ({ canManage, isAdminMaster, currentUserId }: Props) => {
  const [ativos, setAtivos] = useState<Emprestimo[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [vendedores, setVendedores] = useState<{ id: string; nome: string }[]>([]);
  const [showDialog, setShowDialog] = useState(false);
  const [vendedorId, setVendedorId] = useState('');
  const [obs, setObs] = useState('');
  const [search, setSearch] = useState('');
  const [grupoSel, setGrupoSel] = useState<Grupo | null>(null);
  const [itens, setItens] = useState<SelItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [buscaAtivos, setBuscaAtivos] = useState('');
  const [selDevolver, setSelDevolver] = useState<Set<string>>(new Set());
  const [showDevolver, setShowDevolver] = useState(false);
  const [showHist, setShowHist] = useState(false);
  const [hist, setHist] = useState<Emprestimo[]>([]);
  const [buscaHist, setBuscaHist] = useState('');

  const fetchAtivos = async () => {
    const { data } = await supabase.from('estoque_emprestimos' as any).select('*')
      .eq('status', 'ativo').order('created_at', { ascending: false });
    setAtivos((data as any) || []);
  };

  useEffect(() => {
    fetchAtivos();
    (async () => {
      const { data: p } = await supabase.from('estoque_produtos' as any)
        .select('id, nome, sku_base, tamanho, quantidade, foto_url').eq('ativo', true).order('nome');
      setProdutos((p as any) || []);
      if (canManage) {
        const { data: v } = await supabase.from('profiles').select('id, nome_completo').order('nome_completo');
        setVendedores(((v as any) || []).map((x: any) => ({ id: x.id, nome: x.nome_completo })).filter((x: any) => x.nome));
      }
    })();
    const ch = supabase.channel(`emprestimos-rt-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'estoque_emprestimos' }, fetchAtivos)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [canManage]);

  const prodById = useMemo(() => new Map(produtos.map(p => [p.id, p])), [produtos]);
  const nomeProd = (id: string) => prodById.get(id)?.nome || 'Produto';

  const meusEmprestimos = useMemo(() => ativos.filter(e => currentUserId && e.vendedor_id === currentUserId), [ativos, currentUserId]);

  const grupos: Grupo[] = useMemo(() => {
    const m = new Map<string, Grupo>();
    for (const p of produtos) {
      const k = estoqueGroupKey(p.nome, p.sku_base);
      if (!m.has(k)) m.set(k, { key: k, nome: p.nome, foto_url: p.foto_url, tamanhos: [] });
      const g = m.get(k)!;
      if (!g.foto_url && p.foto_url) g.foto_url = p.foto_url;
      g.tamanhos.push(p);
    }
    for (const g of m.values()) g.tamanhos.sort((a, b) => Number(a.tamanho) - Number(b.tamanho));
    return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome));
  }, [produtos]);

  const gruposFiltrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    const l = q ? grupos.filter(g => g.nome.toLowerCase().includes(q) || g.tamanhos.some(t => t.sku_base.toLowerCase().includes(q))) : grupos;
    return l.slice(0, 60);
  }, [grupos, search]);

  const ativosFiltrados = useMemo(() => {
    const q = buscaAtivos.trim().toLowerCase();
    if (!q) return ativos;
    return ativos.filter(e => (e.numero_pedido || '').toLowerCase().includes(q));
  }, [ativos, buscaAtivos]);

  const addTamanho = (p: Produto) => {
    setItens(prev => {
      const i = prev.findIndex(x => x.produto_id === p.id);
      if (i >= 0) return prev.map((x, j) => j === i ? { ...x, quantidade: Math.min(x.max, x.quantidade + 1) } : x);
      return [...prev, { produto_id: p.id, tamanho: p.tamanho, produto_nome: p.nome, quantidade: 1, max: p.quantidade }];
    });
  };

  const resetForm = () => { setItens([]); setVendedorId(''); setObs(''); setSearch(''); setGrupoSel(null); };

  const handleSalvarComRelatorio = async () => {
    if (!vendedorId) { toast.error('Selecione o vendedor.'); return; }
    if (itens.length === 0) { toast.error('Selecione ao menos um modelo e tamanho.'); return; }
    const vendedor = vendedores.find(v => v.id === vendedorId);
    if (!vendedor) { toast.error('Vendedor inválido.'); return; }
    setSaving(true);
    const { data: numero, error: eNum } = await supabase.rpc('next_emprestimo_numero' as any);
    if (eNum || !numero) { setSaving(false); toast.error('Erro ao gerar número: ' + (eNum?.message || '')); return; }
    const agora = new Date().toISOString();
    // Mais de um modelo no mesmo pedido: EMPRESTADO01A, 01B, 01C… (um sufixo por modelo)
    const chaveModelo = (i: SelItem) => { const p = prodById.get(i.produto_id); return estoqueGroupKey(p?.nome || i.produto_nome, p?.sku_base || ''); };
    const modelos = [...new Set(itens.map(chaveModelo))];
    const sufixo = (i: SelItem) => {
      if (modelos.length <= 1) return '';
      const idx = modelos.indexOf(chaveModelo(i));
      let n = idx, out = '';
      do { out = String.fromCharCode(65 + (n % 26)) + out; n = Math.floor(n / 26) - 1; } while (n >= 0);
      return out;
    };
    const rows = itens.map(i => ({
      produto_id: i.produto_id, tamanho: i.tamanho, quantidade: i.quantidade,
      vendedor_id: vendedorId, vendedor_nome: vendedor.nome,
      observacao: obs.trim() || null, criado_por: currentUserId,
      numero_pedido: (numero as string) + sufixo(i), relatorio_saida_em: agora,
    }));
    const { data: ins, error } = await supabase.from('estoque_emprestimos' as any).insert(rows).select('*');
    setSaving(false);
    if (error) { toast.error('Erro: ' + error.message); return; }
    const pdf: EmprestimoPdfRow[] = ((ins as any[]) || []).map(e => ({
      numero_pedido: e.numero_pedido, vendedor_nome: e.vendedor_nome, modelo: nomeProd(e.produto_id),
      tamanho: e.tamanho, quantidade: e.quantidade, pegou_em: e.created_at,
    }));
    try { gerarEmprestimosPdf(pdf, 'saida'); } catch (err: any) { toast.error('Erro no PDF: ' + err?.message); }
    toast.success(`Emprestado ${numero} registrado.`);
    setShowDialog(false); resetForm(); fetchAtivos();
  };

  const handleDevolverComComprovante = async () => {
    const lista = ativos.filter(e => selDevolver.has(e.id));
    if (lista.length === 0) return;
    setSaving(true);
    const agora = new Date().toISOString();
    const { error } = await supabase.from('estoque_emprestimos' as any)
      .update({ status: 'devolvido', devolvido_em: agora, devolvido_por: currentUserId, relatorio_devolucao_em: agora })
      .in('id', lista.map(e => e.id));
    setSaving(false);
    if (error) { toast.error('Erro: ' + error.message); return; }
    try {
      gerarEmprestimosPdf(lista.map(e => ({
        numero_pedido: e.numero_pedido, vendedor_nome: e.vendedor_nome, modelo: nomeProd(e.produto_id),
        tamanho: e.tamanho, quantidade: e.quantidade, pegou_em: e.created_at, devolveu_em: agora,
      })), 'devolucao');
    } catch (err: any) { toast.error('Erro no PDF: ' + err?.message); }
    toast.success(`${lista.length} emprestado(s) devolvido(s).`);
    setSelDevolver(new Set()); setShowDevolver(false); fetchAtivos();
  };

  const abrirHistorico = async () => {
    setShowHist(true);
    const { data } = await supabase.from('estoque_emprestimos' as any).select('*')
      .not('numero_pedido', 'is', null).order('created_at', { ascending: false }).limit(1000);
    setHist((data as any) || []);
  };

  const histFiltrado = useMemo(() => {
    const q = buscaHist.trim().toLowerCase();
    if (!q) return hist;
    return hist.filter(e => (e.numero_pedido || '').toLowerCase().includes(q));
  }, [hist, buscaHist]);

  const toggleSel = (id: string) => setSelDevolver(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <>
      {meusEmprestimos.length > 0 && !canManage && (
        <div className="mb-3 p-3 border-2 border-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <HandHelping size={16} className="text-amber-700" />
            <span className="font-semibold text-sm text-amber-900 dark:text-amber-200">
              Você está com {meusEmprestimos.length} produto(s) emprestado(s):
            </span>
          </div>
          <ul className="text-xs text-amber-900 dark:text-amber-200 space-y-0.5 pl-6 list-disc">
            {meusEmprestimos.map(e => (
              <li key={e.id}>
                {e.numero_pedido ? <strong>{e.numero_pedido} · </strong> : null}
                {nomeProd(e.produto_id)} — tam {e.tamanho} ({e.quantidade} un.)
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {canManage && (
          <Button variant="outline" size="sm" onClick={() => setShowDialog(true)}>
            <Plus size={14} /> Adicionar emprestado
          </Button>
        )}
        {isAdminMaster && (
          <Button variant="outline" size="sm" onClick={abrirHistorico} title="Histórico de emprestados">
            <History size={14} /> Histórico
          </Button>
        )}
        {ativos.length > 0 && <span className="text-xs text-muted-foreground">{ativos.length} empréstimo(s) ativo(s)</span>}
      </div>

      {ativos.length > 0 && (
        <div className="mb-6 border border-border rounded-lg overflow-hidden">
          <div className="bg-muted px-3 py-2 text-xs font-semibold flex flex-wrap items-center gap-2">
            <HandHelping size={14} /> Emprestados ativos
            {canManage && (
              <div className="relative ml-auto">
                <Search size={12} className="absolute left-2 top-2 text-muted-foreground" />
                <Input value={buscaAtivos} onChange={e => setBuscaAtivos(e.target.value)}
                  placeholder="Buscar nº do pedido" className="h-7 w-48 pl-7 text-xs" />
              </div>
            )}
            {canManage && selDevolver.size > 0 && (
              <Button size="sm" className="h-7" onClick={() => setShowDevolver(true)}>
                <Undo2 size={12} /> Devolver ({selDevolver.size})
              </Button>
            )}
          </div>
          <div className="divide-y divide-border">
            {ativosFiltrados.map(e => (
              <div key={e.id} className="px-3 py-2 flex items-center gap-3 text-xs">
                {canManage && <Checkbox checked={selDevolver.has(e.id)} onCheckedChange={() => toggleSel(e.id)} />}
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">
                    {e.numero_pedido && <span className="text-primary mr-1">[{e.numero_pedido}]</span>}
                    {nomeProd(e.produto_id)}
                  </div>
                  <div className="text-muted-foreground">
                    tam <strong>{e.tamanho}</strong> · qtd <strong>{e.quantidade}</strong> · com <strong>{e.vendedor_nome}</strong> · {fmt(e.created_at)}
                    {e.observacao ? ` · ${e.observacao}` : ''}
                  </div>
                </div>
                {canManage && (
                  <Button size="sm" variant="outline" onClick={() => { setSelDevolver(new Set([e.id])); setShowDevolver(true); }}>
                    <Undo2 size={12} /> Devolver
                  </Button>
                )}
              </div>
            ))}
            {ativosFiltrados.length === 0 && <p className="p-3 text-xs text-muted-foreground text-center">Nenhum emprestado com esse número.</p>}
          </div>
        </div>
      )}

      {/* Criar emprestado */}
      <Dialog open={showDialog} onOpenChange={o => { setShowDialog(o); if (!o) resetForm(); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Adicionar emprestado</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold mb-1 block">Vendedor</label>
              <select value={vendedorId} onChange={e => setVendedorId(e.target.value)} className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Selecione…</option>
                {vendedores.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
              </select>
            </div>

            {!grupoSel ? (
              <div>
                <label className="text-xs font-semibold mb-1 block">1. Escolha o modelo</label>
                <div className="relative mb-2">
                  <Search size={14} className="absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input value={search} onChange={e => setSearch(e.target.value)} className="pl-8" placeholder="Buscar modelo por nome ou SKU…" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[45vh] overflow-y-auto">
                  {gruposFiltrados.map(g => {
                    const total = g.tamanhos.reduce((s, t) => s + t.quantidade, 0);
                    return (
                      <button key={g.key} type="button" onClick={() => setGrupoSel(g)}
                        className="text-left border border-border rounded-lg overflow-hidden hover:border-primary bg-card">
                        <div className="aspect-square bg-muted">
                          <EstoqueFoto url={g.foto_url} alt={g.nome} className="w-full h-full object-cover" wrapperClassName="w-full h-full" />
                        </div>
                        <div className="p-2">
                          <div className="text-xs font-semibold line-clamp-2">{g.nome}</div>
                          <div className="text-[11px] text-muted-foreground">{total} un. em estoque</div>
                        </div>
                      </button>
                    );
                  })}
                  {gruposFiltrados.length === 0 && <p className="col-span-full text-xs text-muted-foreground text-center p-3">Nenhum modelo.</p>}
                </div>
              </div>
            ) : (
              <div>
                <button type="button" onClick={() => setGrupoSel(null)} className="text-xs text-primary flex items-center gap-1 mb-2">
                  <ArrowLeft size={12} /> Selecionar mais
                </button>
                <div className="flex gap-3">
                  <div className="w-28 h-28 rounded-md overflow-hidden bg-muted shrink-0">
                    <EstoqueFoto url={grupoSel.foto_url} alt={grupoSel.nome} className="w-full h-full object-cover" wrapperClassName="w-full h-full" />
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-sm mb-1">{grupoSel.nome}</div>
                    <label className="text-xs font-semibold mb-1 block">2. Grade disponível — clique no tamanho</label>
                    <div className="flex flex-wrap gap-1.5">
                      {grupoSel.tamanhos.map(t => (
                        <button key={t.id} type="button" disabled={t.quantidade <= 0} onClick={() => addTamanho(t)}
                          className="min-w-[52px] px-2 py-1.5 rounded-md border border-border text-xs hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed">
                          <div className="font-bold">{t.tamanho}</div>
                          <div className="text-[10px] text-muted-foreground">{t.quantidade} un.</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {itens.length > 0 && (
              <div>
                <label className="text-xs font-semibold mb-1 block">3. Tamanhos e quantidades</label>
                <div className="space-y-1">
                  {itens.map(i => (
                    <div key={i.produto_id} className="flex items-center gap-2 text-xs bg-muted px-2 py-1 rounded">
                      <span className="flex-1 truncate">{i.produto_nome} · tam {i.tamanho}</span>
                      <Input type="number" min={1} max={i.max} value={i.quantidade}
                        onChange={e => setItens(prev => prev.map(x => x.produto_id === i.produto_id ? { ...x, quantidade: Math.max(1, Math.min(x.max || 1, Number(e.target.value) || 1)) } : x))}
                        className="h-7 w-16 text-xs" />
                      <button type="button" onClick={() => setItens(prev => prev.filter(x => x.produto_id !== i.produto_id))} className="text-muted-foreground hover:text-destructive">
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div>
              <label className="text-xs font-semibold mb-1 block">Observação (opcional)</label>
              <Input value={obs} onChange={e => setObs(e.target.value)} placeholder="ex: evento fim de semana" />
            </div>
            <p className="text-[11px] text-muted-foreground">O emprestado só é registrado junto com o relatório em PDF (com assinatura).</p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowDialog(false)}>Cancelar</Button>
            <Button onClick={handleSalvarComRelatorio} disabled={saving} className="orange-gradient text-primary-foreground">
              <FileText size={14} /> {saving ? 'Salvando…' : 'Gerar relatório de emprestados e salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Devolver */}
      <Dialog open={showDevolver} onOpenChange={setShowDevolver}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Devolver {selDevolver.size} emprestado(s)</DialogTitle></DialogHeader>
          <ul className="text-xs space-y-1 max-h-60 overflow-y-auto">
            {ativos.filter(e => selDevolver.has(e.id)).map(e => (
              <li key={e.id}><strong>{e.numero_pedido || '—'}</strong> · {nomeProd(e.produto_id)} tam {e.tamanho} ({e.quantidade}) · {e.vendedor_nome}</li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground">A devolução só é registrada junto com o comprovante.</p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowDevolver(false)}>Cancelar</Button>
            <Button onClick={handleDevolverComComprovante} disabled={saving} className="orange-gradient text-primary-foreground">
              <FileText size={14} /> {saving ? 'Salvando…' : 'Imprimir comprovante de devolução'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Histórico (admin master) */}
      {isAdminMaster && (
        <Dialog open={showHist} onOpenChange={setShowHist}>
          <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Histórico de emprestados</DialogTitle></DialogHeader>
            <div className="relative mb-2">
              <Search size={14} className="absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input value={buscaHist} onChange={e => setBuscaHist(e.target.value)} className="pl-8" placeholder="Buscar nº do pedido" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted text-left">
                  <tr>
                    <th className="p-2">Nº pedido</th><th className="p-2">Quem pegou</th><th className="p-2">Modelo</th>
                    <th className="p-2">Tam</th><th className="p-2">Qtd</th><th className="p-2">Pegou em</th><th className="p-2">Devolveu em</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {histFiltrado.map(e => (
                    <tr key={e.id}>
                      <td className="p-2 font-semibold">{e.numero_pedido}</td>
                      <td className="p-2">{e.vendedor_nome}</td>
                      <td className="p-2">{nomeProd(e.produto_id)}</td>
                      <td className="p-2">{e.tamanho}</td>
                      <td className="p-2">{e.quantidade}</td>
                      <td className="p-2">{fmt(e.created_at)}</td>
                      <td className="p-2">{e.status === 'devolvido' ? fmt(e.devolvido_em) : <span className="text-amber-600 font-semibold">ainda emprestado</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {histFiltrado.length === 0 && <p className="text-xs text-muted-foreground text-center p-3">Nenhum registro.</p>}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};

export default EstoqueEmprestimosPanel;
