/**
 * Escolha da cobrança ao enviar Desmanchar ou pedido de erro para a montagem:
 * cobrança normal, erro montagem (não cobra) ou cobrar 1 pé (50%).
 */
import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { BlockedItem } from '@/components/BulkBlockedDialog';

export interface EnvioMontagemItem { id: string; numero: string; status: string }
export interface EnvioMontagemResultado { ok: number; blocked: BlockedItem[] }
type TipoCobranca = 'normal' | 'erro' | 'conserto';

const OPCOES: { tipo: TipoCobranca; titulo: string; detalhe: string }[] = [
  { tipo: 'normal', titulo: 'COBRAR MONTAGEM', detalhe: 'Valor inteiro do modelo na baixa' },
  { tipo: 'erro', titulo: 'ERRO MONTAGEM', detalhe: 'Não cobra na baixa' },
  { tipo: 'conserto', titulo: 'COBRAR 1 PÉ', detalhe: 'Cobra 50% na baixa' },
];

export function EnvioMontagemDialog({ itens, destino, onDone }: {
  itens: EnvioMontagemItem[];
  destino: string;
  /** `null` quando o usuário fecha sem escolher. */
  onDone: (resultado: EnvioMontagemResultado | null) => void;
}) {
  const [motivo, setMotivo] = useState('');
  const [progresso, setProgresso] = useState<{ atual: number; total: number } | null>(null);

  const enviar = async (tipo: TipoCobranca) => {
    let ok = 0;
    const blocked: BlockedItem[] = [];
    let primeiroErro = '';
    setProgresso({ atual: 0, total: itens.length });
    try {
      for (const item of itens) {
        const { error } = await supabase.rpc('montagem_enviar_especial' as any, {
          _order_id: item.id, _destino: destino, _tipo: tipo, _motivo: motivo.trim() || null,
        } as any);
        if (error) {
          blocked.push({ numero: item.numero, statusAtual: item.status });
          if (!primeiroErro) primeiroErro = `${item.numero}: ${error.message}`;
        } else ok++;
        setProgresso(p => p ? { ...p, atual: p.atual + 1 } : p);
      }
    } finally {
      setProgresso(null);
    }
    if (primeiroErro) toast.error(primeiroErro);
    setMotivo('');
    onDone({ ok, blocked });
  };

  return (
    <Dialog open={itens.length > 0} onOpenChange={(o) => { if (!o && !progresso) { setMotivo(''); onDone(null); } }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Como cobrar a montagem?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {itens.length === 1 ? `Pedido ${itens[0].numero}` : `${itens.length} pedidos (${itens.map(i => i.numero).join(', ')})`} indo para "{destino}".
          Escolha como sai no relatório de baixa da montagem.
        </p>
        <textarea
          value={motivo}
          onChange={e => setMotivo(e.target.value)}
          maxLength={500}
          placeholder="Motivo (opcional)"
          className="w-full bg-muted rounded-lg px-4 py-2.5 text-sm border border-border focus:border-primary outline-none min-h-[60px]"
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {OPCOES.map(o => (
            <Button key={o.tipo} variant="outline" disabled={!!progresso} onClick={() => enviar(o.tipo)}
              className="h-auto min-h-14 whitespace-normal flex-col gap-1 px-2 py-2">
              <span>{o.titulo}</span>
              <span className="text-xs font-normal">{o.detalhe}</span>
            </Button>
          ))}
        </div>
        {progresso && (
          <p className="text-sm inline-flex items-center gap-2">
            <Loader2 className="animate-spin" size={14} /> {progresso.atual} / {progresso.total}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
