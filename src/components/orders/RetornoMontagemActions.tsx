import { Button } from '@/components/ui/button';

export type TipoRetornoMontagem = 'erro' | 'conserto';

export function RetornoMontagemActions({ disabled, podeConsertar, onSelect }: {
  disabled: boolean;
  podeConsertar: boolean;
  onSelect: (tipo: TipoRetornoMontagem) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button variant="outline" disabled={disabled} onClick={() => onSelect('erro')}
        className="h-auto min-h-14 whitespace-normal flex-col gap-1 px-2 py-2">
        <span>ERRO MONTAGEM</span>
        <span className="text-xs font-normal">Motivo opcional · não cobra novamente</span>
      </Button>
      <Button variant="outline" disabled={disabled || !podeConsertar} onClick={() => onSelect('conserto')}
        className="h-auto min-h-14 whitespace-normal flex-col gap-1 px-2 py-2">
        <span>CONSERTO 1 PÉ</span>
        <span className="text-xs font-normal">Motivo opcional · cobra 50% na baixa</span>
      </Button>
    </div>
  );
}