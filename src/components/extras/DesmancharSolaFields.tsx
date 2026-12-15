import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  desmancharSolaItem, normalizarSolaDesmanchar, opcoesSolaDesmanchar,
  type DesmancharPriceOf, type DesmancharSolaCampos,
} from '@/lib/desmancharFicha';

interface Props {
  form: Record<string, any>;
  /** Aplica os campos de sola de uma vez (já normalizados para o modelo). */
  onChange: (campos: DesmancharSolaCampos) => void;
  priceOf?: DesmancharPriceOf;
}

/** Sola do Desmanchar, preenchida como na ficha da bota: tipo, bico, cor da sola e cor da vira. */
export function DesmancharSolaFields({ form, onChange, priceOf }: Props) {
  const modelo = form.modeloMontar || '';
  const atual: DesmancharSolaCampos = {
    soladoMontar: form.soladoMontar || '',
    formatoBicoMontar: form.formatoBicoMontar || '',
    corSolaMontar: form.corSolaMontar || '',
    corViraMontar: form.corViraMontar || '',
  };
  const o = opcoesSolaDesmanchar(modelo, atual.soladoMontar, atual.formatoBicoMontar);
  const mudar = (campo: keyof DesmancharSolaCampos, valor: string) =>
    onChange(normalizarSolaDesmanchar(modelo, { ...atual, [campo]: valor }));
  const sola = desmancharSolaItem(atual, priceOf);
  // Como na ficha: a sola só abre depois do modelo e do tamanho.
  const semModelo = !modelo || !form.tamanhoMontar;

  return (
    <>
      <div>
        <Label>Tipo de sola *</Label>
        <Select value={atual.soladoMontar} onValueChange={v => mudar('soladoMontar', v)} disabled={semModelo}>
          <SelectTrigger><SelectValue placeholder={semModelo ? 'Escolha o modelo e o tamanho primeiro' : 'Selecione'} /></SelectTrigger>
          <SelectContent>
            {o.solados.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>Formato do bico *</Label>
        <Select value={atual.formatoBicoMontar} onValueChange={v => mudar('formatoBicoMontar', v)} disabled={semModelo || !atual.soladoMontar}>
          <SelectTrigger><SelectValue placeholder={atual.soladoMontar ? 'Selecione' : 'Escolha o tipo de sola primeiro'} /></SelectTrigger>
          <SelectContent>
            {o.bicos.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {o.coresSola.length > 0 && (
        <div>
          <Label>Cor da sola *</Label>
          <Select value={atual.corSolaMontar} onValueChange={v => mudar('corSolaMontar', v)}>
            <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
            <SelectContent>
              {o.coresSola.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      {o.coresVira.length > 0 && (
        <div>
          <Label>Cor da vira *</Label>
          <Select value={atual.corViraMontar} onValueChange={v => mudar('corViraMontar', v)}>
            <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
            <SelectContent>
              {o.coresVira.map(c => (
                <SelectItem key={c} value={c}>{c}{c === 'Preto' || c === 'Rosa' ? ' (+R$ 10)' : ''}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {sola && (
        <p className="text-xs text-muted-foreground">{sola[0]}: +R$ {sola[1]} (valor do Desmanchar, não da ficha)</p>
      )}
    </>
  );
}
