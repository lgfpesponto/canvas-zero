import type { Json } from '@/integrations/supabase/types';

export interface ProdutoReposicao {
  id: string;
  nome: string;
  sku_base: string;
  tamanho: string;
  foto_url: string | null;
  ficha_snapshot: Record<string, Json | undefined>;
}

export const normalizarNomeEstoque = (nome: string) => nome.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function raizSkuEstoque(sku: string, tamanho: string) {
  const valor = sku.trim();
  const sufixo = `-${tamanho.trim()}`;
  return tamanho.trim() && valor.endsWith(sufixo) ? valor.slice(0, -sufixo.length) : valor;
}

export function skuReposicao(produtos: ProdutoReposicao[], tamanho: string) {
  const exato = produtos.find(p => p.tamanho === tamanho);
  const primeiro = produtos[0];
  return exato?.sku_base || (primeiro && tamanho ? `${raizSkuEstoque(primeiro.sku_base, primeiro.tamanho)}-${tamanho}` : '');
}

interface PedidoGrade {
  id: string;
  numero: string;
  tamanho: string;
  vendedor: string;
  data_criacao: string;
  hora_criacao: string;
  extra_detalhes?: Record<string, unknown> | null;
  historico?: unknown;
}

export function baseGradeEstoque(p: PedidoGrade) {
  const sufixo = new RegExp(`${p.tamanho.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\d{2}$`);
  const gradeRegistrada = p.extra_detalhes?.estoque_grade_base;
  if (typeof gradeRegistrada === 'string') return gradeRegistrada;
  const temHistoricoGrade = Array.isArray(p.historico) && p.historico.some(h => h?.descricao === 'Pedido criado (grade)');
  return temHistoricoGrade && sufixo.test(p.numero) ? p.numero.replace(sufixo, '') : null;
}

export function mesmaGradeEstoque(origem: PedidoGrade, outro: PedidoGrade) {
  if (origem.vendedor !== 'Estoque' || outro.vendedor !== 'Estoque') return false;
  const gradeId = origem.extra_detalhes?.estoque_grade_id;
  if (typeof gradeId === 'string') return gradeId === outro.extra_detalhes?.estoque_grade_id;
  const base = baseGradeEstoque(origem);
  return !!base && base === baseGradeEstoque(outro)
    && origem.data_criacao === outro.data_criacao && origem.hora_criacao === outro.hora_criacao;
}

/** Somente metadados de estoque: nunca inclui especificações, tamanho, preço ou quantidade. */
export function dadosGradeEstoque(nome: string, foto: string, sku: string, tamanhoOrigem: string, tamanhoDestino: string, reposicao = false) {
  if (reposicao) throw new Error('Reposição: nome, foto e SKU seguem o cadastro existente.');
  return {
    nome_produto_estoque: nome.trim(),
    fotos: foto.trim() ? [foto.trim()] : [],
    sku_estoque: `${raizSkuEstoque(sku, tamanhoOrigem)}-${tamanhoDestino}`,
  };
}

/** Converte o snapshot do estoque para o mesmo preenchimento usado pelos modelos rascunho. */
export function fichaEstoqueParaFormulario(snapshot: Record<string, unknown>): Record<string, string> {
  const fd: Record<string, string> = {};
  const texto = (v: unknown) => v == null ? '' : String(v);
  const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  for (const [k, v] of Object.entries(snapshot)) {
    if (k !== 'extra_detalhes') fd[camel(k)] = texto(v);
  }
  const extra = snapshot.extra_detalhes;
  if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
    for (const [k, v] of Object.entries(extra)) fd[camel(k)] = texto(v);
  }
  const sim = (v: unknown) => v === true || v === 'true' || v === 'Sim';
  for (const k of ['sobMedida', 'pintura', 'estampa', 'costuraAtras', 'franja', 'corrente', 'cavaloMetal', 'desenvBordado', 'desenvLaser', 'desenvEstampa']) fd[k] = String(sim(fd[k]));
  fd.trice = String(sim(snapshot.trisce));
  fd.tiras = String(sim(snapshot.tiras));
  fd.areaMetal = texto(snapshot.metais);
  fd.nomeBordadoDesc = texto(snapshot.nome_bordado_desc || snapshot.personalizacao_nome);
  fd.nomeBordado = String(!!fd.nomeBordadoDesc);
  for (const k of ['strass', 'cruzMetal', 'bridaoMetal', 'bolaGrande']) fd[k] = String(Number(fd[`${k}Qtd`]) > 0);
  for (const k of ['bordadoCano', 'bordadoGaspea', 'bordadoTaloneira', 'laserCano', 'laserGaspea', 'laserTaloneira', 'tipoMetal', 'acessorios']) fd[k] = (fd[k] || '').split(/,\s*|\|\|/).filter(Boolean).join('||');
  return fd;
}