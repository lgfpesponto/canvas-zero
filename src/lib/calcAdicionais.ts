import {
  ACESSORIOS, CARIMBO, AREA_METAL, NOME_BORDADO_PRECO, TRICE_PRECO, TIRAS_PRECO,
  STRASS_PRECO, BOLA_GRANDE_PRECO, CRUZ_METAL_PRECO, BRIDAO_METAL_PRECO, CAVALO_METAL_PRECO,
  FRANJA_PRECO, CORRENTE_PRECO, DESENVOLVIMENTO,
} from '@/lib/orderFieldsConfig';

/**
 * Calculadora: adicionais que NÃO recebem tarifas — somados depois do valor com tarifas.
 * Bota: nome bordado, carimbo a fogo, acessórios, tiras, trice, metais, corrente, franja e desenvolvimentos.
 */
const on = (v: unknown) => v === true || v === 'true';
const n = (v: unknown) => Number(v) || 0;

export function adicionaisBota(fd: Record<string, any> = {}): number {
  let s = 0;
  s += DESENVOLVIMENTO.find(d => d.label === fd.desenvolvimento)?.preco || 0;
  if (on(fd.desenvBordado)) s += DESENVOLVIMENTO.find(d => d.label === 'Bordado')?.preco || 0;
  if (on(fd.desenvLaser)) s += DESENVOLVIMENTO.find(d => d.label === 'Laser')?.preco || 0;
  if (on(fd.desenvEstampa)) s += DESENVOLVIMENTO.find(d => d.label === 'Estampa')?.preco || 0;
  if (on(fd.nomeBordado)) s += NOME_BORDADO_PRECO;
  s += CARIMBO.find(c => c.label === fd.carimbo)?.preco || 0;
  const acess = Array.isArray(fd.acessorios) ? fd.acessorios : String(fd.acessorios || '').split(',').map(x => x.trim()).filter(Boolean);
  acess.forEach((a: string) => { s += ACESSORIOS.find(x => x.label === a)?.preco || 0; });
  if (on(fd.tiras)) s += TIRAS_PRECO;
  if (on(fd.trice)) s += TRICE_PRECO;
  s += AREA_METAL.find(a => a.label === fd.areaMetal)?.preco || 0;
  if (on(fd.strass)) s += n(fd.strassQtd) * STRASS_PRECO;
  if (on(fd.bolaGrande)) s += n(fd.bolaGrandeQtd) * BOLA_GRANDE_PRECO;
  if (on(fd.cruzMetal)) s += n(fd.cruzMetalQtd) * CRUZ_METAL_PRECO;
  if (on(fd.bridaoMetal)) s += n(fd.bridaoMetalQtd) * BRIDAO_METAL_PRECO;
  if (on(fd.cavaloMetal)) s += n(fd.cavaloMetalQtd) * CAVALO_METAL_PRECO;
  if (on(fd.corrente)) s += CORRENTE_PRECO;
  if (on(fd.franja)) s += FRANJA_PRECO;
  return Math.round(s * 100) / 100;
}

type ItemLike = { tipo: 'bota' | 'cinto' | 'extra'; custo: number; formData?: Record<string, any> };

/** Divide o custo em base (recebe tarifas) e adicional (soma depois). Cinto/extra só viram adicional se houver bota. */
export function dividirCusto(lista: ItemLike[]): { base: number; adicional: number } {
  const temBota = lista.some(i => i.tipo === 'bota');
  let base = 0, adicional = 0;
  for (const it of lista) {
    const c = Number(it.custo) || 0;
    if (it.tipo === 'bota') { const a = Math.min(c, adicionaisBota(it.formData)); base += c - a; adicional += a; }
    else if (temBota) adicional += c;
    else base += c;
  }
  return { base: Math.round(base * 100) / 100, adicional: Math.round(adicional * 100) / 100 };
}
