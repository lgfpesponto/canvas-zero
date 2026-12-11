import { Clock } from 'lucide-react';
import { useFichaTipos } from '@/hooks/useAdminConfig';
import { useExtraProdutos } from '@/hooks/useExtraProdutos';

const du = (n: number) => `${n} ${n === 1 ? 'dia útil' : 'dias úteis'}`;

/** Lista os prazos de produção vigentes (ficha de bota, cinto e produtos extras). */
const PrazoProducaoAtual = () => {
  const { data: tipos } = useFichaTipos();
  const { data: extras } = useExtraProdutos();

  const prazoFicha = (slug: string): number | null => {
    const t: any = (tipos || []).find((x: any) => x.slug === slug);
    return t && typeof t.lead_time_dias === 'number' ? t.lead_time_dias : null;
  };

  const itens: { nome: string; prazo: number }[] = [];
  const bota = prazoFicha('bota');
  const cinto = prazoFicha('cinto');
  if (bota != null) itens.push({ nome: 'Bota encomenda', prazo: bota });
  if (cinto != null) itens.push({ nome: 'Cinto encomenda', prazo: cinto });
  for (const e of extras || []) itens.push({ nome: e.nome, prazo: e.lead_time_dias });

  if (itens.length === 0) return null;

  return (
    <div className="mb-3 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
      <div className="flex items-center gap-2 font-medium text-foreground">
        <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
        Prazo de produção atual:
      </div>
      <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
        {itens.map(i => (
          <li key={i.nome} className="flex items-baseline justify-between gap-3 border-b border-border/40 py-0.5">
            <span className="text-foreground">{i.nome}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{du(i.prazo)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        Se quiser alterar vá na ficha de produção ou no produto em modo edição.
      </p>
    </div>
  );
};

export default PrazoProducaoAtual;
