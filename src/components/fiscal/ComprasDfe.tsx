import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { ChevronLeft, ChevronRight, Download, Filter, Loader2, Search, ShieldCheck, Square, Trash2, X } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { COMPRAS_FILTROS_VAZIOS, chaveDfeValida, filtrarCompras } from '@/lib/fiscal/comprasFiltros';
import { toast } from 'sonner';
import { chamar } from '@/lib/fiscal/proxyProvider';

const brl = (v: number) => (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const PAUSA_SEG = 10; // espera entre consultas à SEFAZ, para não gerar Consumo Indevido
const SITUACAO: Record<string, string> = { '1': 'Autorizada', '2': 'Denegada', '3': 'Cancelada' };
const espera = (ms: number) => new Promise(r => setTimeout(r, ms));

function baixar(nome: string, xml: string) {
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }));
  const a = document.createElement('a'); a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function ComprasDfe() {
  const { user } = useAuth();
  const podeExcluir = user?.role === 'admin_master';
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [lote, setLote] = useState<'ciencia' | 'excluir' | null>(null);
  const [confirmacao, setConfirmacao] = useState<'ciencia' | 'excluir' | null>(null);
  const [progresso, setProgresso] = useState('');
  const [errosLote, setErrosLote] = useState<string[]>([]);
  const pararLote = useRef(false);
  const [notas, setNotas] = useState<any[]>([]);
  const [form, setForm] = useState({ ...COMPRAS_FILTROS_VAZIOS });
  const [filtros, setFiltros] = useState({ ...COMPRAS_FILTROS_VAZIOS });
  const [pagina, setPagina] = useState(1);
  const [chave, setChave] = useState('');
  const [consultandoChave, setConsultandoChave] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [ambiente, setAmbiente] = useState<number | null>(null);
  const [acaoId, setAcaoId] = useState<string | null>(null);
  const parar = useRef(false);

  const load = useCallback(async () => {
    const [{ data, error }, { data: cfg }] = await Promise.all([
      supabase.from('nfe_dfe_recebidos' as any).select('id, chave_acesso, cnpj_emitente, nome_emitente, data_emissao, valor_total, situacao_nfe, manifestacao, manifestacao_retorno, xml_completo')
        .order('data_emissao', { ascending: false }).limit(1000),
      supabase.from('nfe_config').select('ambiente').order('created_at').limit(1).maybeSingle(),
    ]);
    if (error) toast.error(`Não foi possível carregar compras: ${error.message}`);
    else {
      const recebidas = (data as any[]) || [];
      setNotas(recebidas);
      setSelecionados(s => new Set([...s].filter(id => recebidas.some(n => n.id === id))));
    }
    setAmbiente((cfg as any)?.ambiente ?? null); setCarregando(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  // Busca manual: segue os lotes até alcançar o maxNSU, com pausa entre cada consulta. Nunca roda sozinha.
  const buscar = async () => {
    setBuscando(true); parar.current = false;
    let novas = 0;
    try {
      for (let i = 0; i < 50; i++) {
        setAviso('Consultando SEFAZ...');
        const r: any = await chamar('distribuicao-dfe' as any, {});
        const cStat = String(r.cStat ?? '');
        novas += Number(r.resumos ?? 0) + Number(r.completos ?? 0);
        await load();
        if (cStat === '656') { toast.warning('A SEFAZ pediu para aguardar antes de nova busca (656 - Consumo Indevido). Tente de novo mais tarde.'); break; }
        if (cStat === '137') break; // nenhum documento novo
        if (cStat !== '138') { toast.error(`${cStat} - ${r.xMotivo || 'Retorno inesperado'}`); break; }
        if (!r.ultNSU || !r.maxNSU || Number(r.ultNSU) >= Number(r.maxNSU)) break;
        for (let s = PAUSA_SEG; s > 0; s--) {
          if (parar.current) break;
          setAviso(`Mais notas na SEFAZ. Próxima consulta em ${s}s...`); await espera(1000);
        }
        if (parar.current) break;
      }
      toast.success(novas ? `${novas} documento(s) recebido(s).` : 'Nenhuma nota nova na SEFAZ.');
    } catch (e: any) { toast.error(e.message); }
    finally { setBuscando(false); setAviso(''); }
  };

  const darCiencia = async (n: any) => {
    setAcaoId(n.id);
    try {
      const r: any = await chamar('manifestacao' as any, { chNFe: n.chave_acesso });
      if (r.ok) toast.success('Ciência registrada. Aguarde alguns segundos e clique em "Baixar XML completo".');
      else toast.error(`${r.cStat} - ${r.xMotivo}`);
      await load();
    } catch (e: any) { toast.error(e.message); } finally { setAcaoId(null); }
  };

  const baixarXml = async (n: any) => {
    if (n.xml_completo) { baixar(`${n.chave_acesso}-nfe.xml`, n.xml_completo); return; }
    setAcaoId(n.id);
    try {
      const r: any = await chamar('distribuicao-dfe' as any, { chNFeConsulta: n.chave_acesso });
      const { data } = await supabase.from('nfe_dfe_recebidos' as any).select('xml_completo').eq('id', n.id).maybeSingle();
      const xml = (data as any)?.xml_completo;
      if (xml) { baixar(`${n.chave_acesso}-nfe.xml`, xml); await load(); }
      else toast.warning(`XML completo ainda não liberado pela SEFAZ (${r.cStat} - ${r.xMotivo}). Tente de novo em alguns instantes.`);
    } catch (e: any) { toast.error(e.message); } finally { setAcaoId(null); }
  };

  const consultarChave = async () => {
    if (!chaveDfeValida(chave)) { toast.error('Informe uma chave de acesso com 44 dígitos.'); return; }
    setConsultandoChave(true);
    try {
      const r: any = await chamar('distribuicao-dfe' as any, { chNFeConsulta: chave.replace(/\s/g, '') });
      await load();
      if (String(r.cStat) === '656') toast.warning('A SEFAZ pediu para aguardar (656 - Consumo Indevido). Nenhuma nova tentativa será feita nesta consulta.');
      else if (String(r.cStat) === '138') {
        const novos = { ...COMPRAS_FILTROS_VAZIOS, busca: chave.replace(/\s/g, '') };
        setForm(novos); setFiltros(novos); setPagina(1);
        toast.success('Consulta concluída.');
      } else toast.warning(`${r.cStat} - ${r.xMotivo || 'Nenhum documento disponível para essa chave.'}`);
    } catch (e: any) { toast.error(e.message); }
    finally { setConsultandoChave(false); }
  };
  const lista = useMemo(() => filtrarCompras(notas, filtros), [notas, filtros]);
  const paginas = Math.max(1, Math.ceil(lista.length / 20));
  const pag = Math.min(pagina, paginas);
  const visiveis = lista.slice((pag - 1) * 20, pag * 20);
  const ocupada = buscando || consultandoChave || !!acaoId || !!lote;
  const selecionadas = notas.filter(n => selecionados.has(n.id));
  const pendentesSelecionadas = selecionadas.filter(n => n.manifestacao !== 'ciencia' && !n.xml_completo);
  const todasPagina = visiveis.length > 0 && visiveis.every(n => selecionados.has(n.id));
  const marcar = (ids: string[], checked: boolean) => setSelecionados(s => {
    const novo = new Set(s);
    ids.forEach(id => checked ? novo.add(id) : novo.delete(id));
    return novo;
  });
  const executarLote = async () => {
    const tipo = confirmacao;
    if (!tipo || ocupada || (tipo === 'excluir' && !podeExcluir)) return;
    const alvo = tipo === 'ciencia' ? pendentesSelecionadas : selecionadas;
    if (!alvo.length) return;
    setConfirmacao(null); setLote(tipo); setErrosLote([]); pararLote.current = false;
    let concluidas = 0;
    const falhas: string[] = [];
    try {
      for (let i = 0; i < alvo.length; i++) {
        if (pararLote.current) break;
        const n = alvo[i];
        setProgresso(`${i + 1}/${alvo.length}`);
        let interromper = false;
        try {
          if (tipo === 'ciencia') {
            const r = await chamar('manifestacao', { chNFe: n.chave_acesso });
            if (!r.ok) {
              interromper = String(r.cStat) === '656';
              throw new Error(`${r.cStat} - ${r.xMotivo || 'Ciência não registrada'}`);
            }
          } else {
            const { data, error } = await supabase.from('nfe_dfe_recebidos' as any).delete().eq('id', n.id).select('id');
            if (error) throw error;
            if (!data?.length) throw new Error('Exclusão não autorizada ou registro não encontrado.');
          }
          concluidas++;
          marcar([n.id], false);
        } catch (e: any) {
          falhas.push(`${n.nome_emitente || 'Fornecedor'} · ${n.chave_acesso}: ${e.message}`);
          setErrosLote([...falhas]);
        }
        if (interromper) { toast.warning('A SEFAZ pediu para aguardar (656). O lote foi interrompido, sem bloquear a tela.'); break; }
        if (tipo === 'ciencia' && i < alvo.length - 1) {
          for (let s = PAUSA_SEG; s > 0 && !pararLote.current; s--) {
            setProgresso(`${i + 1}/${alvo.length} · próxima em ${s}s`);
            await espera(1000);
          }
        }
      }
      if (concluidas) toast.success(`${concluidas} compra(s) ${tipo === 'ciencia' ? 'com ciência registrada' : 'excluída(s) do portal'}.`);
    } finally {
      await load(); setLote(null); setProgresso('');
    }
  };
  const resumo = useMemo(() => ({
    total: lista.reduce((s, n) => s + Number(n.valor_total || 0), 0),
    completos: lista.filter(n => !!n.xml_completo).length,
    pendentes: lista.filter(n => n.manifestacao !== 'ciencia' && !n.xml_completo).length,
  }), [lista]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        <Button onClick={buscar} disabled={ocupada}>
          {buscando ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Search size={14} className="mr-1" />} Buscar notas (SEFAZ)
        </Button>
        {buscando && <Button variant="outline" onClick={() => { parar.current = true; }}><Square size={14} className="mr-1" /> Parar</Button>}
        {aviso && <span className="text-sm text-muted-foreground">{aviso}</span>}
        {ambiente === 2 && <span className="rounded bg-secondary px-2 py-0.5 text-xs font-semibold">HOMOLOGAÇÃO</span>}
      </div>
      <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); void consultarChave(); }}>
        <div className="min-w-0 flex-1 space-y-1">
          <label htmlFor="compras-chave-sefaz" className="text-xs font-medium">Buscar na SEFAZ por chave de acesso</label>
          <Input id="compras-chave-sefaz" placeholder="44 dígitos" inputMode="numeric" value={chave} onChange={e => setChave(e.target.value)} />
        </div>
        <Button type="submit" variant="outline" disabled={!chave.trim() || ocupada}>
          {consultandoChave ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Search size={14} className="mr-1" />} Consultar chave
        </Button>
      </form>
      <form className="grid grid-cols-1 gap-3 border-y py-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={e => {
        e.preventDefault();
        if (form.de && form.ate && form.de > form.ate) { toast.error('A data inicial deve ser anterior ou igual à final.'); return; }
        setFiltros({ ...form }); setPagina(1);
      }}>
        <div className="space-y-1 sm:col-span-2 lg:col-span-3">
          <label htmlFor="compras-busca" className="text-xs font-medium">Buscar nas compras recebidas</label>
          <Input id="compras-busca" placeholder="Fornecedor, CNPJ ou chave de acesso" value={form.busca} onChange={e => setForm(f => ({ ...f, busca: e.target.value }))} />
        </div>
        <div className="space-y-1"><label htmlFor="compras-de" className="text-xs font-medium">Emissão — De</label>
          <Input id="compras-de" type="date" value={form.de} onChange={e => setForm(f => ({ ...f, de: e.target.value }))} /></div>
        <div className="space-y-1"><label htmlFor="compras-ate" className="text-xs font-medium">Emissão — Até</label>
          <Input id="compras-ate" type="date" value={form.ate} onChange={e => setForm(f => ({ ...f, ate: e.target.value }))} /></div>
        {([
          ['situacao', 'Situação da NF-e', [['todas', 'Todas'], ['1', 'Autorizada'], ['2', 'Denegada'], ['3', 'Cancelada']]],
          ['ciencia', 'Ciência', [['todas', 'Todas'], ['dada', 'Ciência dada'], ['pendente', 'Pendente de ciência']]],
          ['xml', 'Disponibilidade do XML', [['todos', 'Todos'], ['completo', 'XML completo'], ['resumo', 'Apenas resumo']]],
        ] as const).map(([campo, label, opcoes]) => <div key={campo} className="space-y-1">
          <label htmlFor={`compras-${campo}`} className="text-xs font-medium">{label}</label>
          <Select value={form[campo]} onValueChange={v => setForm(f => ({ ...f, [campo]: v }))}>
            <SelectTrigger id={`compras-${campo}`}><SelectValue /></SelectTrigger>
            <SelectContent>{opcoes.map(([value, text]) => <SelectItem key={value} value={value}>{text}</SelectItem>)}</SelectContent>
          </Select>
        </div>)}
        <div className="flex flex-wrap items-end gap-2">
          <Button type="submit"><Filter size={14} className="mr-1" /> Filtrar</Button>
          <Button type="button" variant="outline" onClick={() => { setForm({ ...COMPRAS_FILTROS_VAZIOS }); setFiltros({ ...COMPRAS_FILTROS_VAZIOS }); setPagina(1); }}><X size={14} className="mr-1" /> Limpar filtros</Button>
        </div>
      </form>
      <div className="grid grid-cols-2 gap-3 py-2 lg:grid-cols-4">
        {([['Notas encontradas', lista.length], ['Valor total', brl(resumo.total)], ['XML completo', resumo.completos], ['Pendente de ciência', resumo.pendentes]] as const).map(([label, valor]) =>
          <div key={label} className="min-w-0"><div className="text-xs text-muted-foreground">{label}</div><div className="break-words text-lg font-semibold">{valor}</div></div>)}
      </div>
      {notas.length === 1000 && <p className="text-xs text-muted-foreground">Exibindo as 1.000 compras mais recentes recebidas no portal.</p>}
      <div className="flex flex-wrap items-center gap-2 border-y py-2">
        <span className="text-sm font-medium">{selecionados.size} selecionada(s)</span>
        <Button size="sm" variant="outline" disabled={ocupada || !lista.length} onClick={() => marcar(lista.map(n => n.id), true)}>Selecionar todas filtradas ({lista.length})</Button>
        <Button size="sm" variant="ghost" disabled={ocupada || !selecionados.size} onClick={() => setSelecionados(new Set())}>Limpar seleção</Button>
        <Button size="sm" disabled={ocupada || !pendentesSelecionadas.length} onClick={() => setConfirmacao('ciencia')}><ShieldCheck size={14} className="mr-1" />Dar ciência selecionadas ({pendentesSelecionadas.length})</Button>
        {podeExcluir && <Button size="sm" variant="destructive" disabled={ocupada || !selecionados.size} onClick={() => setConfirmacao('excluir')}><Trash2 size={14} className="mr-1" />Excluir selecionadas</Button>}
        {lote && <><span role="status" className="text-sm"><Loader2 size={14} className="mr-1 inline animate-spin" />{progresso}</span><Button size="sm" variant="outline" onClick={() => { pararLote.current = true; }}><Square size={14} className="mr-1" />Parar lote</Button></>}
      </div>
      {errosLote.length > 0 && <div role="alert" className="space-y-1 text-sm text-destructive"><p>Não concluídas (mantidas na seleção):</p>{errosLote.map((erro, i) => <p key={i} className="break-words">{erro}</p>)}</div>}
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs">
            <tr><th className="p-2"><Checkbox aria-label="Selecionar página" disabled={ocupada || !visiveis.length} checked={todasPagina ? true : visiveis.some(n => selecionados.has(n.id)) ? 'indeterminate' : false} onCheckedChange={v => marcar(visiveis.map(n => n.id), v === true)} /></th><th className="p-2">Fornecedor</th><th className="p-2">Emissão</th><th className="p-2 text-right">Valor</th><th className="p-2">Situação</th><th className="p-2">Ciência</th><th className="p-2"></th></tr>
          </thead>
          <tbody>
            {lista.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">{carregando ? 'Carregando compras...' : notas.length ? 'Nenhuma compra encontrada com esses filtros.' : 'Nenhuma nota de compra recebida. Clique em "Buscar notas (SEFAZ)".'}</td></tr>}
            {visiveis.map(n => (
              <tr key={n.id} className="border-t">
                <td className="p-2"><Checkbox aria-label={`Selecionar ${n.nome_emitente || n.chave_acesso}`} disabled={ocupada} checked={selecionados.has(n.id)} onCheckedChange={v => marcar([n.id], v === true)} /></td>
                <td className="p-2"><div className="font-medium">{n.nome_emitente || '—'}</div><div className="text-xs text-muted-foreground">{n.cnpj_emitente} · {n.chave_acesso}</div></td>
                <td className="p-2">{n.data_emissao ? new Date(n.data_emissao).toLocaleDateString('pt-BR') : '—'}</td>
                <td className="p-2 text-right">{brl(Number(n.valor_total || 0))}</td>
                <td className="p-2">{SITUACAO[n.situacao_nfe] || 'Não informada'}<div className="text-xs text-muted-foreground">{n.xml_completo ? 'XML completo' : 'Resumo'}</div></td>
                <td className="p-2">{n.manifestacao === 'ciencia' ? <span className="rounded bg-primary px-2 py-0.5 text-xs text-primary-foreground">ciência dada</span>
                  : <span className="text-xs text-muted-foreground" title={n.manifestacao_retorno || ''}>{n.manifestacao_retorno ? 'não registrada' : 'pendente'}</span>}</td>
                <td className="p-2 text-right whitespace-nowrap">
                  {n.manifestacao !== 'ciencia' && !n.xml_completo && (
                    <Button size="sm" variant="outline" disabled={ocupada} onClick={() => darCiencia(n)}><ShieldCheck size={14} className="mr-1" /> Dar ciência</Button>)}
                  {(n.manifestacao === 'ciencia' || n.xml_completo) && (
                    <Button size="sm" variant="outline" disabled={ocupada} onClick={() => baixarXml(n)}>
                      {acaoId === n.id ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Download size={14} className="mr-1" />} Baixar XML completo</Button>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{lista.length ? `${(pag - 1) * 20 + 1}–${Math.min(pag * 20, lista.length)} de ${lista.length} notas` : '0 notas'}</span>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" aria-label="Página anterior" disabled={pag <= 1} onClick={() => setPagina(pag - 1)}><ChevronLeft size={16} /></Button>
          <span className="text-sm">{pag} / {paginas}</span>
          <Button size="icon" variant="outline" aria-label="Próxima página" disabled={pag >= paginas} onClick={() => setPagina(pag + 1)}><ChevronRight size={16} /></Button>
        </div>
      </div>
      <AlertDialog open={!!confirmacao} onOpenChange={open => { if (!open) setConfirmacao(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmacao === 'excluir' ? `Excluir ${selecionadas.length} compra(s)?` : `Dar ciência em ${pendentesSelecionadas.length} compra(s)?`}</AlertDialogTitle>
            <AlertDialogDescription>{confirmacao === 'excluir'
              ? 'Exclusão permanente dos registros e XMLs selecionados do portal. Isso não cancela a NF-e nem desfaz a ciência na SEFAZ. Uma nova consulta pode trazer a nota novamente.'
              : 'A ciência será enviada à SEFAZ para as compras pendentes selecionadas, uma por vez, com intervalo de 10 segundos. Isso não confirma a operação nem dá entrada no estoque.'}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="max-h-48 overflow-y-auto text-sm">{(confirmacao === 'excluir' ? selecionadas : pendentesSelecionadas).map(n => <p key={n.id} className="break-words">{n.nome_emitente || 'Fornecedor'} · {n.chave_acesso}</p>)}</div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button variant={confirmacao === 'excluir' ? 'destructive' : 'default'} onClick={() => void executarLote()} disabled={ocupada}>Confirmar {confirmacao === 'excluir' ? 'exclusão' : 'ciência'}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
