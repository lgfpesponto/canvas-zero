import { useMemo, useState } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { getHolidaysInMonth, getDiasNaoUteis, descreverDiaNaoUtil } from '@/lib/holidays';
import { useDiasNaoUteisVersao } from '@/hooks/useDiasNaoUteis';
import { Button } from '@/components/ui/button';

/**
 * Aviso fixo com o que é descontado do prazo de produção:
 * - feriados do mês atual que caem em dia útil (feriados removidos em
 *   Configurações > Prazo não aparecem);
 * - dias não úteis criados em Configurações > Prazo, do mês atual em diante,
 *   citando os progressos quando não valem para todos.
 */
const MONTH_NAMES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

const HolidayNoticeBanner = () => {
  const [dismissed, setDismissed] = useState(false);
  const versao = useDiasNaoUteisVersao();

  const data = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const list = getHolidaysInMonth(year, month).filter(h => h.dow !== 0 && h.dow !== 6);
    const inicioMes = `${year}-${String(month).padStart(2, '0')}-01`;
    const criados = getDiasNaoUteis().filter(r => r.tipo === 'nao_util' && r.data_fim >= inicioMes);
    return { list, criados, monthName: MONTH_NAMES[month - 1] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versao]);

  if (dismissed || (data.list.length === 0 && data.criados.length === 0)) return null;

  return (
    <div className="mb-3 flex items-start gap-3 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
      <CalendarDays className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
      <div className="flex-1 space-y-1 leading-snug">
        {data.list.length > 0 && (
          <p>
            <span className="font-medium text-foreground">
              Feriados de {data.monthName} descontados do prazo:
            </span>{' '}
            <span className="text-muted-foreground">
              {data.list.map((h, i) => {
                const dd = String(h.date.getDate()).padStart(2, '0');
                const mm = String(h.date.getMonth() + 1).padStart(2, '0');
                return (
                  <span key={h.iso}>
                    {i > 0 && ', '}
                    {dd}/{mm} ({h.name})
                  </span>
                );
              })}
              .
            </span>
          </p>
        )}
        {data.criados.length > 0 && (
          <div>
            <span className="font-medium text-foreground">Dias não úteis descontados do prazo:</span>
            <ul className="text-muted-foreground">
              {data.criados.map(r => (
                <li key={r.id}>{descreverDiaNaoUtil(r)}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
        onClick={() => setDismissed(true)}
        aria-label="Fechar aviso"
      >
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
};

export default HolidayNoticeBanner;
