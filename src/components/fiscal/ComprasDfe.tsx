import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Download, Loader2, Search, ShieldCheck, Square } from 'lucide-react';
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
  const [notas, setNotas] = useState<any[]>([]);
  const [busca, setBusca] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [ambiente, setAmbiente] = useState<number | null>(null);
  const [acaoId, setAcaoId] = useState<string | null>(null);
  const parar = useRef(false);

  const load = useCallback(async () => {
    const [{ data }, { data: cfg }] = await Promise.all([
      supabase.from('nfe_dfe_recebidos' as any).select('id, chave_acesso, cnpj_emitente, nome_emitente, data_emissao, valor_total, situacao_nfe, manifestacao, manifestacao_retorno, xml_completo')
        .order('data_emissao', { ascending: false }).limit(1000),
      supabase.from('nfe_config').select('ambiente').order('created_at').limit(1).maybeSingle(),
    ]);
    setNotas((data as any[]) || []); setAmbiente((cfg as any)?.ambiente ?? null);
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

  const q = busca.toLowerCase();
  const lista = notas.filter(n => !q || `${n.nome_emitente} ${n.cnpj_emitente} ${n.chave_acesso}`.toLowerCase().includes(q));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <Button onClick={buscar} disabled={buscando}>
          {buscando ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Search size={14} className="mr-1" />} Buscar notas (SEFAZ)
        </Button>
        {buscando && <Button variant="outline" onClick={() => { parar.current = true; }}><Square size={14} className="mr-1" /> Parar</Button>}
        {aviso && <span className="text-sm text-muted-foreground">{aviso}</span>}
        <Input className="ml-auto max-w-xs" placeholder="Fornecedor, CNPJ ou chave" value={busca} onChange={e => setBusca(e.target.value)} />
        {ambiente === 2 && <span className="rounded bg-secondary px-2 py-0.5 text-xs font-semibold">HOMOLOGAÇÃO</span>}
      </div>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs">
            <tr><th className="p-2">Fornecedor</th><th className="p-2">Emissão</th><th className="p-2 text-right">Valor</th><th className="p-2">Situação</th><th className="p-2">Ciência</th><th className="p-2"></th></tr>
          </thead>
          <tbody>
            {lista.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Nenhuma nota de compra. Clique em "Buscar notas (SEFAZ)".</td></tr>}
            {lista.map(n => (
              <tr key={n.id} className="border-t">
                <td className="p-2"><div className="font-medium">{n.nome_emitente || '—'}</div><div className="text-xs text-muted-foreground">{n.cnpj_emitente} · {n.chave_acesso}</div></td>
                <td className="p-2">{n.data_emissao ? new Date(n.data_emissao).toLocaleDateString('pt-BR') : '—'}</td>
                <td className="p-2 text-right">{brl(Number(n.valor_total || 0))}</td>
                <td className="p-2">{n.xml_completo ? 'XML completo' : SITUACAO[n.situacao_nfe] || 'Resumo'}</td>
                <td className="p-2">{n.manifestacao === 'ciencia' ? <span className="rounded bg-primary px-2 py-0.5 text-xs text-primary-foreground">ciência dada</span>
                  : <span className="text-xs text-muted-foreground" title={n.manifestacao_retorno || ''}>{n.manifestacao_retorno ? 'não registrada' : 'pendente'}</span>}</td>
                <td className="p-2 text-right whitespace-nowrap">
                  {n.manifestacao !== 'ciencia' && !n.xml_completo && (
                    <Button size="sm" variant="outline" disabled={acaoId === n.id} onClick={() => darCiencia(n)}><ShieldCheck size={14} className="mr-1" /> Dar ciência</Button>)}
                  {(n.manifestacao === 'ciencia' || n.xml_completo) && (
                    <Button size="sm" variant="outline" disabled={acaoId === n.id} onClick={() => baixarXml(n)}>
                      {acaoId === n.id ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Download size={14} className="mr-1" />} Baixar XML completo</Button>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
