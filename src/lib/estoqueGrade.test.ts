import { describe, expect, it } from 'vitest';
import { dadosGradeEstoque, fichaEstoqueParaFormulario, gradeIdEstoque, mesmaGradeEstoque, raizSkuEstoque, skuReposicao, type ProdutoReposicao } from './estoqueGrade';

const produtos: ProdutoReposicao[] = [
  { id: 'p38', nome: 'Bota Country', sku_base: 'bota-country-38', tamanho: '38', foto_url: 'https://example.com/bota.jpg', ficha_snapshot: {} },
  { id: 'p39', nome: 'Bota Country', sku_base: 'bota-country-39', tamanho: '39', foto_url: 'https://example.com/bota.jpg', ficha_snapshot: {} },
];
const pedido = { id: 'a', numero: 'EST0013801', tamanho: '38', vendedor: 'Estoque' };

describe('edição de metadados de estoque por grade', () => {
  it('usa o mesmo nome e foto, mas o SKU termina com o tamanho de cada pedido', () => {
    expect(dadosGradeEstoque('Bota Country', 'https://example.com/bota.jpg', 'bota-country-38', '38', '39')).toEqual({
      nome_produto_estoque: 'Bota Country', fotos: ['https://example.com/bota.jpg'], sku_estoque: 'bota-country-39',
    });
  });
  it('não altera ficha, quantidade, preço ou tamanho em edição de metadados', () => {
    const original = { modelo: 'Botina', quantidade: 2, preco: 200, tamanho: '39', ficha_snapshot: { solado: 'PVC' } };
    expect({ ...original, ...dadosGradeEstoque('Country', 'foto', 'country-38', '38', '39') }).toMatchObject(original);
  });
  it('bloqueia a alteração dos dados de estoque em reposições', () => {
    expect(() => dadosGradeEstoque('Outro nome', 'outra-foto', 'outro-sku', '38', '39', true)).toThrow('Reposição');
  });
  it('retira apenas o sufixo do tamanho, sem remover números da raiz', () => {
    expect(raizSkuEstoque('modelo-2026-38', '38')).toBe('modelo-2026');
    expect(raizSkuEstoque('modelo-2026', '38')).toBe('modelo-2026');
  });
  it('não permite edição em lote de pedidos criados antes da grade', () => {
    expect(gradeIdEstoque(pedido)).toBeNull();
    expect(mesmaGradeEstoque(pedido, { ...pedido, id: 'b', numero: 'EST0013901', tamanho: '39' })).toBe(false);
    expect(mesmaGradeEstoque({ ...pedido, extra_detalhes: {} }, { ...pedido, id: 'b', numero: 'EST0013901', tamanho: '39' })).toBe(false);
  });
  it('não mistura pedidos individuais ou de outros vendedores com a grade', () => {
    const origem = { ...pedido, extra_detalhes: { estoque_grade_id: 'grade-1' } };
    expect(mesmaGradeEstoque(origem, { ...origem, id: 'b', vendedor: 'Mari' })).toBe(false);
    expect(mesmaGradeEstoque(origem, { ...origem, id: 'b', vendedor: 'Estoque', extra_detalhes: null })).toBe(false);
  });
  it('nas novas grades exige o mesmo identificador compartilhado', () => {
    const origem = { ...pedido, extra_detalhes: { estoque_grade_id: 'grade-1', estoque_grade_base: 'EST001' } };
    expect(gradeIdEstoque(origem)).toBe('grade-1');
    expect(mesmaGradeEstoque(origem, { ...origem, id: 'b', tamanho: '39' })).toBe(true);
    expect(mesmaGradeEstoque(origem, { ...origem, extra_detalhes: { estoque_grade_id: 'grade-2' } })).toBe(false);
  });
});

describe('preenchimento de reposição a partir do estoque', () => {
  it('reutiliza o SKU exato do tamanho e deriva o sufixo quando o tamanho ainda não existe', () => {
    expect(skuReposicao(produtos, '38')).toBe('bota-country-38');
    expect(skuReposicao(produtos, '39')).toBe('bota-country-39');
    expect(skuReposicao(produtos, '40')).toBe('bota-country-40');
  });
  it('preenche a ficha do estoque, incluindo couros, bordados, recortes e acessórios', () => {
    expect(fichaEstoqueParaFormulario({
      modelo: 'Botina', genero: 'Feminino', tipo_couro_cano: 'Látego', cor_couro_cano: 'Preto',
      bordado_cano: 'Bordado A, Bordado B', recorte_gaspea: 'Recorte 1', solado: 'PVC', formato_bico: 'Quadrado',
      acessorios: 'Zíper, Bolso', trisce: 'Sim', tiras: 'Não', strass_qtd: 2, personalizacao_nome: 'Maria',
      extra_detalhes: { franja: true, franjaCouro: 'Látego', corrente: true, correnteCor: 'Prata' },
    })).toMatchObject({
      modelo: 'Botina', genero: 'Feminino', tipoCouroCano: 'Látego', corCouroCano: 'Preto', bordadoCano: 'Bordado A||Bordado B',
      recorteGaspea: 'Recorte 1', solado: 'PVC', formatoBico: 'Quadrado', acessorios: 'Zíper||Bolso', trice: 'true',
      tiras: 'false', strass: 'true', strassQtd: '2', nomeBordado: 'true', nomeBordadoDesc: 'Maria', franja: 'true',
      franjaCouro: 'Látego', corrente: 'true', correnteCor: 'Prata',
    });
  });
});