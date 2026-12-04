import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Package, AlertTriangle, CheckCircle2, Pencil, Grid3X3, LockKeyhole } from 'lucide-react';
import type { Order } from '@/contexts/AuthContext';
import { baseGradeEstoque, mesmaGradeEstoque, dadosGradeEstoque } from '@/lib/estoqueGrade';
import { buscarReposicaoEstoque } from '@/lib/estoqueReposicao';

interface Props { order: Order }
interface IrmaoGrade {
  id: string; numero: string; tamanho: string; vendedor: string; data_criacao: string; hora_criacao: string;
  sku_estoque: string | null; nome_produto_estoque: string | null; estoque_baixado: boolean;
  extra_detalhes: Record<string, unknown> | null; historico: unknown;
}

const EstoqueAdminPanel = ({ order }: Props) => {
  const [editing, setEditing] = useState(false);
  const [sku, setSku] = useState(order.skuEstoque || '');
  const [nome, setNome] = useState(order.nomeProdutoEstoque || order.modelo || '');
  const [foto, setFoto] = useState(order.fotos?.[0] || '');
  const [saving, setSaving] = useState(false);
  const [locked, setLocked] = useState(false);
  const [checking, setChecking] = useState(false);
  const [creating, setCreating] = useState(false);
  const [grade, setGrade] = useState<IrmaoGrade[] | null>(null);
  const origem = {
    id: order.id, numero: order.numero, tamanho: order.tamanho, vendedor: order.vendedor,
    data_criacao: order.dataCriacao, hora_criacao: order.horaCriacao,
    extra_detalhes: order.extraDetalhes, historico: order.historico,
  };
  const canCriar = !order.estoqueBaixado && order.status === 'Baixa Estoque'
    && (order.skuEstoque?.trim() || sku.trim()) && (order.nomeProdutoEstoque?.trim() || nome.trim());

  const editar = async () => {
    setEditing(true); setChecking(true);
    setSku(order.skuEstoque || ''); setNome(order.nomeProdutoEstoque || order.modelo || ''); setFoto(order.fotos?.[0] || '');
    try {
      const produtos = await buscarReposicaoEstoque(order.nomeProdutoEstoque || '',
        typeof order.extraDetalhes?.estoque_reposicao_id === 'string' ? order.extraDetalhes.estoque_reposicao_id : undefined,
        order.skuEstoque);
      setLocked(produtos.length > 0 || !!order.extraDetalhes?.estoque_reposicao_id);
    } catch { setLocked(true); toast.error('Não foi possível conferir o cadastro do estoque. Tente novamente.'); }
    finally { setChecking(false); }
  };

  const validar = async () => {
    if (locked || checking) throw new Error('Nome, foto e SKU seguem o cadastro existente e não podem ser editados.');
    if (!sku.trim() || !nome.trim() || !foto.trim()) throw new Error('Informe nome, SKU e link da foto.');
    if ((await buscarReposicaoEstoque(nome, undefined, sku)).length > 0) throw new Error('Produto já existente: não é permitido alterar nome, foto ou SKU por este pedido.');
  };

  const salvar = async (pedidos?: IrmaoGrade[]) => {
    setSaving(true);
    let feitos = 0;
    try {
      await validar();
      const alvos = pedidos || [{ id: order.id, tamanho: order.tamanho }];
      if (pedidos) {
        for (const p of pedidos) {
          if (p.estoque_baixado || p.extra_detalhes?.estoque_reposicao_id || (await buscarReposicaoEstoque(p.nome_produto_estoque || '', undefined, p.sku_estoque || '')).length > 0)
            throw new Error(`Pedido ${p.numero} já pertence a produto existente ou teve entrada no estoque. A grade não foi alterada.`);
        }
      }
      for (const p of alvos) {
        const { data, error } = await supabase.from('orders')
          .update(dadosGradeEstoque(nome, foto, sku, order.tamanho, p.tamanho))
          .eq('id', p.id).eq('estoque_baixado', false).select('id');
        if (error) throw error;
        if (!data?.length) throw new Error('Pedido não atualizado: confira a permissão ou se já teve entrada no estoque.');
        feitos++;
      }
      toast.success(`${feitos} pedido(s): nome, foto e SKU salvos.`);
      setEditing(false); setGrade(null);
      setTimeout(() => window.location.reload(), 400);
    } catch (e) { toast.error(`${e instanceof Error ? e.message : 'Erro ao salvar.'}${feitos ? ` ${feitos} pedido(s) já atualizado(s).` : ''}`); }
    finally { setSaving(false); }
  };

  const abrirGrade = async () => {
    setSaving(true);
    try {
      await validar();
      const base = baseGradeEstoque(origem);
      if (!base) throw new Error('Este pedido não possui uma grade identificada.');
      const encontrados: IrmaoGrade[] = [];
      for (let inicio = 0; ; inicio += 1000) {
        const { data, error } = await supabase.from('orders')
          .select('id, numero, tamanho, vendedor, data_criacao, hora_criacao, sku_estoque, nome_produto_estoque, estoque_baixado, extra_detalhes, historico')
          .eq('vendedor', 'Estoque').eq('data_criacao', order.dataCriacao)
          .like('numero', `${base.replace(/[\\%_]/g, '\\$&')}%`).order('id').range(inicio, inicio + 999);
        if (error) throw error;
        encontrados.push(...((data || []) as IrmaoGrade[]).filter(p => mesmaGradeEstoque(origem, p)));
        if ((data || []).length < 1000) break;
      }
      if (encontrados.length < 2) throw new Error('Nenhum outro pedido da mesma grade foi encontrado.');
      setGrade(encontrados.sort((a, b) => Number(a.tamanho) - Number(b.tamanho)));
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Erro ao buscar grade.'); }
    finally { setSaving(false); }
  };

  const handleCriarEstoque = async () => {
    setCreating(true);
    const { error } = await (supabase.rpc as any)('criar_estoque_produto', { _order_id: order.id });
    setCreating(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Estoque criado/abastecido com sucesso!');
    supabase.functions.invoke('bagy-stock-sync', { body: { retry_unsynced: true } }).catch(() => {});
    setTimeout(() => window.location.reload(), 500);
  };

  if (order.estoqueBaixado) return (
    <div className="mb-3 p-3 border border-border bg-muted rounded-lg flex items-center gap-2 text-sm">
      <CheckCircle2 size={16} /><span className="font-semibold">Estoque já criado para este pedido. A etapa não pode mais ser alterada.</span>
    </div>
  );

  return (
    <div className="mb-3 p-3 border border-primary/30 bg-primary/5 rounded-lg space-y-2 text-sm">
      <div className="flex items-center gap-2 font-semibold text-primary"><Package size={16} /> Pedido de Estoque</div>
      {editing ? (
        <div className="grid sm:grid-cols-2 gap-2">
          {(locked || checking) && <div className="sm:col-span-2 flex items-center gap-2 text-muted-foreground"><LockKeyhole size={14} />{checking ? 'Conferindo cadastro…' : 'Produto já existente no estoque — nome, SKU e foto seguem o cadastro oficial.'}</div>}
          <div><label className="text-xs font-semibold mb-1 block">SKU *</label><Input aria-label="SKU do estoque" value={sku} onChange={e => setSku(e.target.value)} disabled={locked || checking || saving} className="h-8 text-xs font-mono" /></div>
          <div><label className="text-xs font-semibold mb-1 block">Nome do produto *</label><Input aria-label="Nome do produto de estoque" value={nome} onChange={e => setNome(e.target.value)} disabled={locked || checking || saving} className="h-8 text-xs" /></div>
          <div className="sm:col-span-2"><label className="text-xs font-semibold mb-1 block">Link da foto *</label><Input aria-label="Link da foto do estoque" value={foto} onChange={e => setFoto(e.target.value)} disabled={locked || checking || saving} className="h-8 text-xs" /></div>
          <div className="sm:col-span-2 flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="ghost" disabled={saving} onClick={() => setEditing(false)}>Cancelar</Button>
            {!locked && <><Button size="sm" variant="outline" onClick={abrirGrade} disabled={saving || checking || !baseGradeEstoque(origem)}><Grid3X3 size={14} /> Editar todos da mesma grade</Button><Button size="sm" onClick={() => salvar()} disabled={saving || checking}>{saving ? 'Salvando…' : 'Salvar'}</Button></>}
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="text-xs space-y-0.5 min-w-0">
            <div className="break-words">SKU: <span className="font-mono font-semibold">{order.skuEstoque || 'não definido'}</span></div>
            <div className="break-words">Produto: <span className="font-semibold">{order.nomeProdutoEstoque || 'não definido'}</span></div>
            <div>Tamanho: <span className="font-semibold">{order.tamanho}</span> · Qtd: <span className="font-semibold">{order.quantidade}</span></div>
          </div>
          <Button size="sm" variant="outline" onClick={editar}><Pencil size={12} /> Editar</Button>
        </div>
      )}
      {!order.skuEstoque && !editing && <div className="flex items-center gap-2 text-xs text-destructive"><AlertTriangle size={12} /> Sem SKU não é possível criar estoque. Preencha pelo botão Editar.</div>}
      {order.status === 'Baixa Estoque' ? <Button size="sm" className="w-full" onClick={handleCriarEstoque} disabled={!canCriar || creating || editing}>{creating ? 'Criando…' : 'Criar estoque deste pedido'}</Button> : <p className="text-xs text-muted-foreground">Mova o pedido para a etapa "Baixa Estoque" para habilitar a criação no estoque.</p>}
      <Dialog open={!!grade} onOpenChange={v => { if (!v && !saving) setGrade(null); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Editar todos da mesma grade</DialogTitle></DialogHeader>
          <p className="text-sm">{nome} · Mesmo link de foto · SKU por tamanho</p>
          <div className="space-y-2">{grade?.map(p => <div key={p.id} className="border-b border-border pb-2 text-xs break-words"><strong>{p.numero}</strong> · Tam. {p.tamanho}<div className="font-mono text-muted-foreground">{dadosGradeEstoque(nome, foto, sku, order.tamanho, p.tamanho).sku_estoque}</div></div>)}</div>
          <DialogFooter><Button variant="outline" disabled={saving} onClick={() => setGrade(null)}>Cancelar</Button><Button disabled={saving} onClick={() => { if (grade) salvar(grade); }}>{saving ? 'Salvando…' : `Salvar nos ${grade?.length || 0} pedidos`}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
export default EstoqueAdminPanel;
