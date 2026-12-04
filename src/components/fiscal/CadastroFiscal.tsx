import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, Save, Search, UserRoundCheck } from 'lucide-react';
import { toast } from 'sonner';
import { dadosCadastroFiscal, filtrarCadastrosFiscais, type TipoCadastroFiscal } from '@/lib/fiscal/cadastros';

type Registro = Record<string, any>;
export default function CadastroFiscal({ tipo, dados, onPreencher }: { tipo: TipoCadastroFiscal; dados: Registro; onPreencher: (dados: Registro, id: string) => void }) {
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [busca, setBusca] = useState('');
  const [id, setId] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const tabela = tipo === 'cliente' ? 'nfe_destinatarios' : 'nfe_transportadoras';
  const nomeCampo = tipo === 'cliente' ? 'nome' : 'razao';
  const docCampo = tipo === 'cliente' ? 'cpf_cnpj' : 'cnpj';
  const carregar = async () => {
    setCarregando(true);
    try {
      const rows: Registro[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.from(tabela).select('*').order(nomeCampo).order('id').range(offset, offset + 999);
        if (error) throw error;
        rows.push(...(data || []));
        if (!data || data.length < 1000) break;
      }
      setRegistros(rows);
    } catch { toast.error(`Não foi possível carregar ${tipo === 'cliente' ? 'os clientes' : 'as transportadoras'}.`); }
    finally { setCarregando(false); }
  };
  useEffect(() => { void carregar(); }, [tipo]);
  const salvar = async () => {
    const payload = dadosCadastroFiscal(tipo, dados);
    const doc = String(payload[docCampo]);
    if (!payload[nomeCampo] || (doc.length !== 11 && doc.length !== 14)) {
      toast.error('Preencha o nome/razão social e um CPF/CNPJ com 11 ou 14 dígitos.'); return;
    }
    setSalvando(true);
    try {
      const existentes = registros.filter(r => String(r[docCampo]).replace(/\D/g, '') === doc);
      const escolhido = existentes.find(r => r.id === id);
      if (existentes.length > 1 && !escolhido) { toast.error('Há mais de um cadastro com esse documento. Selecione o cadastro antes de salvar.'); return; }
      const existente = escolhido || existentes[0];
      if (existente && !window.confirm(`Atualizar o cadastro de ${existente[nomeCampo]} com os dados preenchidos?`)) return;
      const query = existente ? supabase.from(tabela).update(payload as any).eq('id', existente.id) : supabase.from(tabela).insert(payload as any);
      const { data, error } = await query.select('id').single();
      if (error) throw error;
      setId(data.id); setBusca(''); await carregar();
      toast.success(tipo === 'cliente' ? 'Cliente salvo.' : 'Transportadora salva.');
    } catch (e: any) { toast.error(e.message || 'Não foi possível salvar o cadastro.'); }
    finally { setSalvando(false); }
  };
  const selecionado = registros.find(r => r.id === id);
  const encontrados = filtrarCadastrosFiscais(registros, busca, tipo);
  return <div className="mb-4 flex flex-wrap items-end gap-2">
    <div className="min-w-0 flex-1 basis-56 space-y-2">
      <label className="block text-xs font-medium" htmlFor={`busca-${tipo}`}>Buscar {tipo === 'cliente' ? 'cliente' : 'transportadora'}</label>
      <div className="relative"><Search size={14} className="absolute left-3 top-3 text-muted-foreground" /><Input id={`busca-${tipo}`} className="pl-9" value={busca} onChange={e => { setBusca(e.target.value); setId(''); }} placeholder="Nome ou CPF/CNPJ" /></div>
      <select aria-label={`Selecionar ${tipo}`} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" disabled={carregando} value={id} onChange={e => setId(e.target.value)}>
        <option value="">{carregando ? 'Carregando...' : encontrados.length ? 'Selecione um cadastro' : 'Nenhum cadastro encontrado'}</option>
        {encontrados.map(r => <option key={r.id} value={r.id}>{r[nomeCampo]} — {r[docCampo]}</option>)}
      </select>
    </div>
    <Button type="button" variant="outline" disabled={!selecionado} onClick={() => { if (selecionado) onPreencher(dadosCadastroFiscal(tipo, selecionado), selecionado.id); }}><UserRoundCheck size={16} className="mr-2" />Preencher dados</Button>
    <Button type="button" variant="outline" disabled={salvando || carregando} onClick={salvar}>{salvando ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Save size={16} className="mr-2" />}Salvar {tipo}</Button>
  </div>;
}