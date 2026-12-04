import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface EmprestimoPdfRow {
  numero_pedido: string | null;
  vendedor_nome: string;
  modelo: string;
  tamanho: string;
  quantidade: number;
  pegou_em: string;
  devolveu_em?: string | null;
}

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

/** PDF agrupado por vendedor: "Resumo de emprestados [vendedor]" + tabela com assinatura por linha e total. */
export function gerarEmprestimosPdf(rows: EmprestimoPdfRow[], tipo: 'saida' | 'devolucao') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageH = doc.internal.pageSize.getHeight();
  const pageW = doc.internal.pageSize.getWidth();
  const porVendedor = new Map<string, EmprestimoPdfRow[]>();
  for (const r of rows) {
    if (!porVendedor.has(r.vendedor_nome)) porVendedor.set(r.vendedor_nome, []);
    porVendedor.get(r.vendedor_nome)!.push(r);
  }
  doc.setFontSize(9);
  doc.text(`7ESTRIVOS — ${tipo === 'saida' ? 'Relatório de emprestados (saída)' : 'Comprovante de devolução'} — ${fmt(new Date().toISOString())}`, 10, 8);
  let y = 14;
  let first = true;
  for (const [vendedor, lista] of [...porVendedor.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (!first) {
      if (y > pageH - 40) { doc.addPage(); y = 14; }
      else { doc.setDrawColor(120); doc.setLineWidth(0.5); doc.line(10, y, pageW - 10, y); y += 6; }
    }
    first = false;
    doc.setFontSize(13); doc.setFont('helvetica', 'bold');
    doc.text(`Resumo de emprestados ${vendedor}`, 10, y);
    doc.setFont('helvetica', 'normal');
    const total = lista.reduce((s, r) => s + r.quantidade, 0);
    autoTable(doc, {
      startY: y + 3,
      margin: { left: 10, right: 10 },
      head: [['Nº pedido', 'Vendedor', 'Modelo', 'Tam', 'Qtd', 'Data/hora que pegou', 'Data/hora que devolveu', 'Assinatura']],
      body: lista.map(r => [r.numero_pedido || '—', r.vendedor_nome, r.modelo, r.tamanho, String(r.quantidade), fmt(r.pegou_em), fmt(r.devolveu_em), '']),
      foot: [[{ content: `Quantidade total (${vendedor}): ${total}`, colSpan: 8 }]],
      styles: { fontSize: 8, minCellHeight: 10, valign: 'middle' },
      headStyles: { fillColor: [230, 120, 30] },
      footStyles: { fillColor: [245, 245, 245], textColor: 20, fontStyle: 'bold' },
      columnStyles: { 7: { cellWidth: 55 } },
      didDrawCell: d => {
        if (d.section === 'body' && d.column.index === 7) {
          doc.setDrawColor(80); doc.setLineWidth(0.2);
          doc.line(d.cell.x + 2, d.cell.y + d.cell.height - 2.5, d.cell.x + d.cell.width - 2, d.cell.y + d.cell.height - 2.5);
        }
      },
    });
    y = (doc as any).lastAutoTable.finalY + 8;
  }
  const nome = tipo === 'saida' ? 'relatorio-emprestados' : 'comprovante-devolucao';
  doc.save(`${nome}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.pdf`);
}
