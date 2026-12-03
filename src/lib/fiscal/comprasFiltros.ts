export type ComprasFiltros = {
  busca: string; de: string; ate: string; situacao: string; ciencia: string; xml: string;
};
export const COMPRAS_FILTROS_VAZIOS: ComprasFiltros = {
  busca: '', de: '', ate: '', situacao: 'todas', ciencia: 'todas', xml: 'todos',
};
type NotaCompra = {
  nome_emitente?: string | null; cnpj_emitente?: string | null; chave_acesso?: string | null;
  data_emissao?: string | null; situacao_nfe?: string | null; manifestacao?: string | null;
  xml_completo?: string | null;
};
const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function filtrarCompras<T extends NotaCompra>(notas: T[], f: ComprasFiltros): T[] {
  const texto = normalizar(f.busca);
  const digitos = f.busca.replace(/\D/g, '');
  const buscaDocumento = !!digitos && /^[\d\s./-]+$/.test(f.busca.trim());
  return notas.filter(n => {
    const dia = n.data_emissao ? new Date(n.data_emissao).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) : '';
    if (texto && !normalizar(n.nome_emitente || '').includes(texto) &&
      !(buscaDocumento && `${n.cnpj_emitente || ''} ${n.chave_acesso || ''}`.replace(/\D/g, '').includes(digitos))) return false;
    if ((f.de || f.ate) && (!dia || dia === 'Invalid Date')) return false;
    if (f.de && dia < f.de || f.ate && dia > f.ate) return false;
    if (f.situacao !== 'todas' && String(n.situacao_nfe) !== f.situacao) return false;
    if (f.ciencia === 'dada' && n.manifestacao !== 'ciencia') return false;
    if (f.ciencia === 'pendente' && n.manifestacao === 'ciencia') return false;
    if (f.xml === 'completo' && !n.xml_completo || f.xml === 'resumo' && n.xml_completo) return false;
    return true;
  });
}

export function chaveDfeValida(chave: string): boolean {
  return /^\d{44}$/.test(chave.replace(/\s/g, ''));
}