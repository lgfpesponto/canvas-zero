export type TipoCadastroFiscal = 'cliente' | 'transportadora';
const camposCliente = ['nome', 'cpf_cnpj', 'inscricao_estadual', 'email', 'telefone', 'logradouro', 'numero', 'complemento', 'bairro', 'cep', 'cod_municipio', 'municipio', 'uf'];
const camposTransportadora = ['razao', 'cnpj', 'ie', 'endereco', 'municipio', 'uf', 'placa', 'ufPlaca', 'rntc'];
export function dadosCadastroFiscal(tipo: TipoCadastroFiscal, dados: Record<string, unknown>) {
  const campos = tipo === 'cliente' ? camposCliente : camposTransportadora;
  const out: Record<string, string | number> = {};
  campos.forEach(k => { out[k] = String(dados[k] ?? '').trim(); });
  const doc = tipo === 'cliente' ? 'cpf_cnpj' : 'cnpj';
  out[doc] = String(out[doc]).replace(/\D/g, '');
  out.uf = String(out.uf).toUpperCase();
  if (tipo === 'cliente') {
    out.ind_ie_dest = Number(dados.ind_ie_dest ?? 9);
    out.cep = String(out.cep).replace(/\D/g, '');
    out.cod_municipio = String(out.cod_municipio).replace(/\D/g, '');
  } else out.ufPlaca = String(out.ufPlaca).toUpperCase();
  return out;
}
export function filtrarCadastrosFiscais<T extends Record<string, unknown>>(rows: T[], busca: string, tipo: TipoCadastroFiscal): T[] {
  const normalizar = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const q = normalizar(busca.trim());
  const doc = busca.replace(/\D/g, '');
  return rows.filter(r => normalizar(r[tipo === 'cliente' ? 'nome' : 'razao']).includes(q) || (doc.length > 0 && String(r[tipo === 'cliente' ? 'cpf_cnpj' : 'cnpj']).replace(/\D/g, '').includes(doc)));
}