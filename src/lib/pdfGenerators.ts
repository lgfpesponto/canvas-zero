import jsPDF from 'jspdf';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { orderBarcodeValue } from '@/contexts/AuthContext';
import { recordPrintHistory } from '@/lib/printHistory';
import { getOrderFinalValue } from '@/lib/order-logic';
import { getBolaGrandeQtd } from '@/lib/bolaGrande';
import { desmancharModeloLabel, getDesmancharFicha } from '@/lib/desmancharFicha';

/**
 * Stamps "Página X-Y" in the top-right corner of every page.
 * Must be called once, immediately before doc.save(...).
 * Adapts to any page size/orientation via getWidth().
 */
export function stampPageNumbers(doc: jsPDF) {
  const total = (doc as any).internal.pages.length - 1;
  if (total <= 0) return;
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const prevSize = (doc as any).internal.getFontSize?.() ?? 10;
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 120, 120);
    doc.text(`Página ${i}-${total}`, pageWidth - 6, 6, { align: 'right' });
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(prevSize);
  }
}

const formatDateBR = (date: string, time?: string) => {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}${time ? ` — ${time}` : ''}`;
};

const formatCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const COURO_PRIORITY: Record<string, number> = {
  'crazy horse': 1,
  'látego': 2, 'latego': 2,
  'nobuck': 3,
  'fóssil': 4, 'fossil': 4,
  'floater': 5, 'floter': 5,
  'napa flay': 6,
};

export function getCouroSortKey(tipo: string): number {
  return COURO_PRIORITY[tipo.toLowerCase().trim()] ?? 99;
}

function barcodeDataUrl(value: string, opts?: { width?: number; height?: number }): string {
  const canvas = document.createElement('canvas');
  try {
    JsBarcode(canvas, value, {
      format: 'CODE128', width: opts?.width ?? 2, height: opts?.height ?? 50,
      displayValue: false, margin: 2,
    });
    return canvas.toDataURL('image/png');
  } catch { return ''; }
}

export function generateReportPDF(ordersToExport: any[], meta?: { userName: string }) {
  const doc = new jsPDF();
  const list = ordersToExport.slice().sort((a, b) => {
    const numA = parseInt(a.numero.replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(b.numero.replace(/\D/g, ''), 10) || 0;
    if (numB !== numA) return numB - numA;
    return new Date(b.dataCriacao).getTime() - new Date(a.dataCriacao).getTime();
  });
  doc.setFontSize(18);
  doc.text('Relatório de Pedidos — 7ESTRIVOS', 14, 20);
  doc.setFontSize(10);
  doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`, 14, 28);

  let y = 38;
  list.forEach((o, i) => {
    if (y > 270) { doc.addPage(); y = 20; }
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(`${i + 1}. ${o.numero}`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`Vendedor: ${o.vendedor} | Data: ${formatDateBR(o.dataCriacao, o.horaCriacao)} | Status: ${o.status}`, 14, y + 5);
    // Valor exibido = valor final do pedido (já com desconto, se houver).
    doc.text(`Valor: ${formatCurrency(getOrderFinalValue(o))} | Qtd: ${o.quantidade}`, 14, y + 10);
    y += 18;
  });

  if (y > 260) { doc.addPage(); y = 20; }
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total de Pedidos: ${list.length}`, 14, y + 5);
  doc.text(`Valor Total: ${formatCurrency(list.reduce((s, o) => s + getOrderFinalValue(o), 0))}`, 14, y + 12);
  stampPageNumbers(doc);
  void recordPrintHistory(list.map(o => o.id), 'Relatório de Pedidos', meta?.userName || '');
  doc.save('relatorio-pedidos.pdf');
}

export async function generateProductionSheetPDF(ordersToExport: any[], meta?: { userName: string }) {
  const { sortOrdersForPrint } = await import('@/lib/orderPrintSort');
  const list = sortOrdersForPrint(ordersToExport);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [148.5, 210] });
  const pw = 210;
  const ph = 148.5;
  const m = 6;

  for (let idx = 0; idx < list.length; idx++) {
    const order = list[idx];
    if (idx > 0) doc.addPage();

    const orderNumClean = order.numero.replace('7E-', '');

    // ─── HEADER ───
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('7ESTRIVOS', m + 2, m + 8);

    const qrSize = 30;
    const qrX = pw - qrSize - m - 2;
    const qrY = m + 2;
    let hasQR = false;
    if (order.fotos && order.fotos.length > 0 && order.fotos[0].startsWith('http')) {
      try {
        const qrDataUrl = await QRCode.toDataURL(order.fotos[0], { width: 300, margin: 1 });
        doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
        hasQR = true;
      } catch { /* skip */ }
    }

    const hx = m + 2;
    const hx2 = 105;
    let hy = m + 16;
    const hGap = 6;

    const printHeaderField = (label: string, value: string, x: number, y: number) => {
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(label, x, y);
      doc.setFont('helvetica', 'normal');
      doc.text(value, x + doc.getTextWidth(label), y);
    };

    printHeaderField('Código:    ', orderNumClean, hx, hy);
    printHeaderField('Vendedor:  ', order.vendedor, hx, hy + hGap);
    const dateStr = `${order.dataCriacao.slice(8, 10)}/${order.dataCriacao.slice(5, 7)} ${order.horaCriacao}`;
    printHeaderField('Data:      ', dateStr, hx, hy + hGap * 2);

    // ─── BELT-SPECIFIC LAYOUT ───
    if (order.tipoExtra === 'cinto') {
      const rhMaxW = qrX - hx2 - 4;
      let rhY = hy;
      printHeaderField('Produto:   ', 'CINTO', hx2, rhY);
      rhY += hGap;
      const det = order.extraDetalhes || {};
      if (det.tamanhoCinto) {
        printHeaderField('Tamanho:   ', String(det.tamanhoCinto), hx2, rhY);
        rhY += hGap;
      }
      if (hasQR) {
        doc.setFontSize(9);
        doc.setFont('helvetica', 'italic');
        doc.text('Escaneie para ver a foto ->', hx2, rhY);
      }

      const headerBottom = m + 37;
      doc.setLineWidth(0.4);
      doc.line(m, headerBottom, pw - m, headerBottom);

      const descTop = headerBottom + 5;
      const fs = 11;
      const fieldGap = 5.5;
      const catGap = 3;
      const descBottom = (ph - 34) - 4;

      type CatField = { label: string; value: string };
      type Category = { title: string; fields: CatField[] };
      const categories: Category[] = [];

      const couroFields: CatField[] = [];
      if (det.tipoCouro) couroFields.push({ label: 'Tipo:', value: String(det.tipoCouro).toLowerCase() });
      if (det.corCouro) couroFields.push({ label: 'Cor:', value: String(det.corCouro).toLowerCase() });
      if (couroFields.length) categories.push({ title: 'COURO', fields: couroFields });

      const fivelaFields: CatField[] = [];
      if (det.fivela) {
        const fivelaText = det.fivela === 'Outro' && det.fivelaOutroDesc ? `outro — ${det.fivelaOutroDesc}` : det.fivela.toLowerCase();
        fivelaFields.push({ label: 'Tipo:', value: fivelaText });
      }
      if (fivelaFields.length) categories.push({ title: 'FIVELA', fields: fivelaFields });

      const bordFields: CatField[] = [];
      if (det.bordadoP === 'Tem') bordFields.push({ label: 'Bordado P:', value: `${det.bordadoPDesc || ''}${det.bordadoPCor ? ' ' + det.bordadoPCor : ''}`.toLowerCase() });
      if (det.nomeBordado === 'Tem') bordFields.push({ label: 'Nome:', value: `${det.nomeBordadoDesc || ''}${det.nomeBordadoCor ? ' cor: ' + det.nomeBordadoCor : ''}${det.nomeBordadoFonte ? ' fonte: ' + det.nomeBordadoFonte : ''}`.toLowerCase() });
      if (bordFields.length) categories.push({ title: 'BORDADOS', fields: bordFields });

      const carFields: CatField[] = [];
      if (det.carimbo) carFields.push({ label: 'Carimbo:', value: `${det.carimbo}${det.carimboDesc ? ' - ' + det.carimboDesc : ''}` });
      if (det.ondeAplicado) carFields.push({ label: 'Onde:', value: String(det.ondeAplicado) });
      if (carFields.length) categories.push({ title: 'CARIMBO', fields: carFields });

      if (order.observacao) categories.push({ title: 'OBS', fields: [{ label: '', value: order.observacao }] });

      const colWidth = (pw - m * 2 - 4);
      const startX = m + 3;
      let cy = descTop;
      let truncated = false;
      categories.forEach(cat => {
        if (cy > descBottom) { truncated = true; return; }
        doc.setFillColor(232, 232, 232);
        doc.rect(startX - 1, cy - 3.5, colWidth, 5, 'F');
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(cat.title, startX, cy);
        cy += fieldGap;
        cat.fields.forEach(f => {
          if (cy > descBottom) { truncated = true; return; }
          doc.setFontSize(fs);
          if (f.label) {
            doc.setFont('helvetica', 'bold');
            doc.text(f.label, startX, cy);
            const lw = doc.getTextWidth(f.label) + 3;
            doc.setFont('helvetica', 'normal');
            const valLines = doc.splitTextToSize(f.value, colWidth - lw - 3);
            valLines.forEach((line: string, li: number) => {
              if (cy + li * (fieldGap * 0.8) <= descBottom) doc.text(line, startX + lw, cy + li * (fieldGap * 0.8));
              else truncated = true;
            });
            cy += Math.max(valLines.length, 1) * (fieldGap * 0.8);
          } else {
            doc.setFont('helvetica', 'normal');
            const valLines = doc.splitTextToSize(f.value, colWidth - 3);
            valLines.forEach((line: string, li: number) => {
              if (cy + li * (fieldGap * 0.8) <= descBottom) doc.text(line, startX, cy + li * (fieldGap * 0.8));
              else truncated = true;
            });
            cy += Math.max(valLines.length, 1) * (fieldGap * 0.8);
          }
        });
        cy += catGap;
      });
      if (truncated) {
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(200, 0, 0);
        doc.text('...conteúdo excedido', startX, descBottom + 3);
        doc.setTextColor(0, 0, 0);
      }

      const stubTop = ph - 34;
      doc.setLineWidth(0.3);
      (doc as any).setLineDash([1, 1]);
      doc.line(m, stubTop - 2, pw - m, stubTop - 2);
      (doc as any).setLineDash([]);

      const stubAreaW = pw - m * 2;
      const stubW = stubAreaW / 3;
      const bcVal = orderBarcodeValue(order.numero, order.id);
      const bcUrl = barcodeDataUrl(bcVal, { width: 2, height: 40 });

      const beltStubs = ['BORDADO', 'PESPONTO', 'EXPEDIÇÃO'];
      beltStubs.forEach((stubName, si) => {
        const stubX = m + si * stubW;
        if (si > 0) {
          doc.setLineWidth(0.3);
          doc.line(stubX, stubTop, stubX, ph - m);
        }
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(stubName, stubX + stubW / 2, stubTop + 4, { align: 'center' });
        if (bcUrl) { try { doc.addImage(bcUrl, 'PNG', stubX + 6, stubTop + 6, stubW - 12, 14); } catch {} }
        doc.setFontSize(10);
        doc.text(orderNumClean, stubX + stubW / 2, stubTop + 24, { align: 'center' });
      });

      continue;
    }

    // ─── BOOT LAYOUT ───
    const rhMaxW = qrX - hx2 - 4;
    let rhY = hy;

    // Desmanchar: tamanho e modelo que vão montar ficam em extra_detalhes.
    const desm = getDesmancharFicha(order);
    let tamText = `${(desm ? desm.tamanho : order.tamanho) || ''}${order.genero ? ' ' + order.genero.substring(0, 3).toLowerCase() + '.' : ''}`;
    if (order.sobMedida) {
      tamText += ` | sob medida${order.sobMedidaDesc ? ': ' + order.sobMedidaDesc : ''}`;
    }

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    const tamLabel = 'Tamanho:  ';
    doc.text(tamLabel, hx2, rhY);
    doc.setFont('helvetica', 'normal');
    const tamLabelW = doc.getTextWidth(tamLabel);
    const tamLines = doc.splitTextToSize(tamText, rhMaxW - tamLabelW);
    tamLines.forEach((line: string, li: number) => {
      doc.text(line, hx2 + tamLabelW, rhY + li * 4);
    });
    rhY += Math.max(tamLines.length, 1) * 4 + 2;

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    const modLabel = 'Modelo:   ';
    doc.text(modLabel, hx2, rhY);
    doc.setFont('helvetica', 'normal');
    const modLabelW = doc.getTextWidth(modLabel);
    const modeloText = (desm ? desmancharModeloLabel(desm) : (order.modelo || '')).toLowerCase();
    const modLines = doc.splitTextToSize(modeloText, rhMaxW - modLabelW);
    modLines.forEach((line: string, li: number) => {
      doc.text(line, hx2 + modLabelW, rhY + li * 4);
    });
    rhY += Math.max(modLines.length, 1) * 4 + 2;

    if (hasQR) {
      doc.setFontSize(9);
      doc.setFont('helvetica', 'italic');
      doc.text('Escaneie para ver a foto ->', hx2, rhY);
    }

    const headerBottom = m + 37;
    doc.setLineWidth(0.4);
    doc.line(m, headerBottom, pw - m, headerBottom);

    const descTop = headerBottom + 5;
    const fs = 11;
    const fieldGap = 5.5;
    const catGap = 3;
    const descBottom = (ph - 34) - 4;

    type CatField = { label: string; value: string };
    type Category = { title: string; fields: CatField[] };
    const categories: Category[] = [];

    // IDENTIFICAÇÃO (campos do topo do faça seu pedido que não cabem no header)
    const identFields: CatField[] = [];
    if (order.sobMedida && order.sobMedidaDesc) identFields.push({ label: 'Sob medida:', value: order.sobMedidaDesc.toLowerCase() });
    // Desenv. legacy (campo único) — só se pedido antigo NÃO tem os novos 3 campos
    const _detIdent: any = order.extraDetalhes || {};
    const _hasNewDesenv = !!(_detIdent.desenvBordado || _detIdent.desenvLaser || _detIdent.desenvEstampa);
    if (order.desenvolvimento && !_hasNewDesenv) identFields.push({ label: 'Desenv.:', value: order.desenvolvimento.toLowerCase() });
    if (order.observacao) identFields.push({ label: 'Obs.:', value: order.observacao });
    if (order.cliente) identFields.push({ label: 'Cliente:', value: order.cliente.toLowerCase() });
    if (identFields.length) categories.push({ title: 'IDENTIFICAÇÃO', fields: identFields });

    // COUROS
    const courosFields: CatField[] = [];
    if (order.couroCano) courosFields.push({ label: 'Cano:', value: `${order.couroCano.toLowerCase()}${order.corCouroCano ? ' ' + order.corCouroCano.toLowerCase() : ''}` });
    if (order.couroGaspea) courosFields.push({ label: 'Gáspea:', value: `${order.couroGaspea.toLowerCase()}${order.corCouroGaspea ? ' ' + order.corCouroGaspea.toLowerCase() : ''}` });
    if (order.couroTaloneira) courosFields.push({ label: 'Taloneira:', value: `${order.couroTaloneira.toLowerCase()}${order.corCouroTaloneira ? ' ' + order.corCouroTaloneira.toLowerCase() : ''}` });
    if (courosFields.length) categories.push({ title: 'COUROS', fields: courosFields });

    // PESPONTO
    const pespontoFields: CatField[] = [];
    if (order.corLinha) pespontoFields.push({ label: 'Linha:', value: order.corLinha.toLowerCase() });
    if (order.corBorrachinha) pespontoFields.push({ label: 'Borrachinha:', value: order.corBorrachinha.toLowerCase() });
    if (order.corVivo) pespontoFields.push({ label: 'Vivo lateral:', value: order.corVivo.toLowerCase() });
    if (order.viesPontaCano) pespontoFields.push({ label: 'Viés ponta cano:', value: order.viesPontaCano.toLowerCase() });
    if (pespontoFields.length) categories.push({ title: 'PESPONTO', fields: pespontoFields });

    // SOLADOS
    const soladoFields: CatField[] = [];
    const solaType = `${order.solado || 'Borracha'} ${order.formatoBico || 'quadrada'}`.toLowerCase();
    // Desmanchar não tem solado/bico de bota: mostra a sola escolhida no próprio extra.
    // Sola da ficha: da bota, ou a preenchida no Desmanchar (mesmos campos da ficha).
    const solaFicha = desm
      ? (desm.solado ? { tamanho: desm.tamanho, solado: desm.solado, formatoBico: desm.formatoBico, corSola: desm.corSola, corVira: desm.corVira } : null)
      : { tamanho: order.tamanho, solado: order.solado, formatoBico: order.formatoBico, corSola: order.corSola, corVira: order.corVira };
    if (desm && solaFicha) soladoFields.push({ label: 'Tipo:', value: `${solaFicha.solado} ${solaFicha.formatoBico}`.trim().toLowerCase() });
    else if (desm) { if (desm.sola) soladoFields.push({ label: 'Sola:', value: desm.sola.toLowerCase() }); }
    else soladoFields.push({ label: 'Tipo:', value: solaType });
    if (solaFicha?.corSola && solaFicha.solado !== 'Rústica') soladoFields.push({ label: 'Cor:', value: solaFicha.corSola.toLowerCase() });
    if (solaFicha?.corVira && solaFicha.solado !== 'Rústica' && !['Bege', 'Neutra'].includes(solaFicha.corVira)) soladoFields.push({ label: 'Vira:', value: solaFicha.corVira.toLowerCase() });
    if (soladoFields.length) categories.push({ title: 'SOLADOS', fields: soladoFields });

    // BORDADOS
    const bordadoFields: CatField[] = [];
    const replaceBordadoVariado = (text: string, desc?: string) => {
      if (!text) return text;
      return text.split(', ').map(b => {
        if (b.includes('Bordado Variado') && desc) return desc;
        return b;
      }).join(', ');
    };
    const bordCanoText = replaceBordadoVariado(order.bordadoCano, order.bordadoVariadoDescCano);
    const bordGaspeaText = replaceBordadoVariado(order.bordadoGaspea, order.bordadoVariadoDescGaspea);
    const bordTaloneiraText = replaceBordadoVariado(order.bordadoTaloneira, order.bordadoVariadoDescTaloneira);
    if (bordCanoText) bordadoFields.push({ label: 'Cano:', value: `${bordCanoText.toLowerCase()}${order.corBordadoCano ? ' ' + order.corBordadoCano.toLowerCase() : ''}` });
    if (bordGaspeaText) bordadoFields.push({ label: 'Gáspea:', value: `${bordGaspeaText.toLowerCase()}${order.corBordadoGaspea ? ' ' + order.corBordadoGaspea.toLowerCase() : ''}` });
    if (bordTaloneiraText) bordadoFields.push({ label: 'Taloneira:', value: `${bordTaloneiraText.toLowerCase()}${order.corBordadoTaloneira ? ' ' + order.corBordadoTaloneira.toLowerCase() : ''}` });
    if (order.nomeBordadoDesc || order.personalizacaoNome) bordadoFields.push({ label: 'Nome:', value: (order.nomeBordadoDesc || order.personalizacaoNome || '').toLowerCase() });
    if (_detIdent.desenvBordado) bordadoFields.push({ label: 'Desenv.:', value: (_detIdent.desenvBordadoDesc || 'sim').toString().toLowerCase() });
    if (bordadoFields.length) categories.push({ title: 'BORDADOS', fields: bordadoFields });

    // LASER E RECORTES
    const laserFields: CatField[] = [];
    if (order.laserCano) laserFields.push({ label: 'Cano:', value: `${order.laserCano.toLowerCase()}${order.corGlitterCano ? ' ' + order.corGlitterCano.toLowerCase() : ''}` });
    if (order.laserGaspea) laserFields.push({ label: 'Gáspea:', value: `${order.laserGaspea.toLowerCase()}${order.corGlitterGaspea ? ' ' + order.corGlitterGaspea.toLowerCase() : ''}` });
    if (order.laserTaloneira) laserFields.push({ label: 'Taloneira:', value: `${(order.laserTaloneira || '').toLowerCase()}${order.corGlitterTaloneira ? ' ' + order.corGlitterTaloneira.toLowerCase() : ''}` });
    if (order.recorteCano) laserFields.push({ label: 'Recorte cano:', value: `${order.recorteCano.toLowerCase()}${order.corRecorteCano ? ' ' + order.corRecorteCano.toLowerCase() : ''}` });
    if (order.recorteGaspea) laserFields.push({ label: 'Recorte gáspea:', value: `${order.recorteGaspea.toLowerCase()}${order.corRecorteGaspea ? ' ' + order.corRecorteGaspea.toLowerCase() : ''}` });
    if (order.recorteTaloneira) laserFields.push({ label: 'Recorte taloneira:', value: `${order.recorteTaloneira.toLowerCase()}${order.corRecorteTaloneira ? ' ' + order.corRecorteTaloneira.toLowerCase() : ''}` });
    if (order.pintura === 'Sim') laserFields.push({ label: 'Pintura:', value: order.pinturaDesc || 'sim' });
    if (_detIdent.desenvLaser) laserFields.push({ label: 'Desenv.:', value: (_detIdent.desenvLaserDesc || 'sim').toString().toLowerCase() });
    if (laserFields.length) categories.push({ title: 'LASER E RECORTES', fields: laserFields });

    // ESTAMPA (bloco próprio)
    if (order.estampa === 'Sim' || _detIdent.desenvEstampa) {
      const estampaLines: CatField[] = [];
      if (order.estampa === 'Sim') estampaLines.push({ label: '', value: order.estampaDesc || 'sim' });
      if (_detIdent.desenvEstampa) estampaLines.push({ label: 'Desenv.:', value: (_detIdent.desenvEstampaDesc || 'sim').toString().toLowerCase() });
      categories.push({ title: 'ESTAMPA', fields: estampaLines });
    }

    // METAIS
    const metaisFields: CatField[] = [];
    const det: any = order.extraDetalhes || {};
    const cavaloMetalQtd = det.cavaloMetal ? (Number(det.cavaloMetalQtd) || 0) : 0;
    const bolaGrandeQtd = getBolaGrandeQtd(order);
    const hasMetalData = !!(order.metais || order.tipoMetal || order.corMetal ||
      order.strassQtd || order.cruzMetalQtd || order.bridaoMetalQtd || cavaloMetalQtd || bolaGrandeQtd);
    if (hasMetalData) {
      if (order.metais || order.tipoMetal || order.corMetal) {
        const metalParts: string[] = [];
        if (order.metais) metalParts.push(order.metais.toLowerCase());
        if (order.tipoMetal) metalParts.push(order.tipoMetal.toLowerCase());
        if (order.corMetal) metalParts.push(order.corMetal.toLowerCase());
        metaisFields.push({ label: 'Metais:', value: metalParts.join(', ') });
      }
      const metalExtras: string[] = [];
      if (order.strassQtd) metalExtras.push(`strass x${order.strassQtd}`);
      if (bolaGrandeQtd) metalExtras.push(`bola grande x${bolaGrandeQtd}`);
      if (order.cruzMetalQtd) metalExtras.push(`cruz x${order.cruzMetalQtd}`);
      if (order.bridaoMetalQtd) metalExtras.push(`bridão x${order.bridaoMetalQtd}`);
      if (cavaloMetalQtd) metalExtras.push(`cavalo x${cavaloMetalQtd}`);
      if (metalExtras.length) metaisFields.push({ label: '', value: metalExtras.join(', ') });
      categories.push({ title: 'METAIS', fields: metaisFields });
    }

    // EXTRAS (acessórios + tricê + tiras + franja + corrente + costura atrás + carimbo)
    const extrasFields: CatField[] = [];
    if (order.acessorios) extrasFields.push({ label: 'Acessórios:', value: order.acessorios });
    if (order.trisce === 'Sim' && order.triceDesc) extrasFields.push({ label: 'Tricê:', value: order.triceDesc.toLowerCase() });
    if (order.tiras === 'Sim' && order.tirasDesc) extrasFields.push({ label: 'Tiras:', value: order.tirasDesc.toLowerCase() });
    if (det.franja) extrasFields.push({ label: 'Franja:', value: [det.franjaCouro, det.franjaCor].filter(Boolean).join(' — ').toLowerCase() || 'sim' });
    if (det.corrente) extrasFields.push({ label: 'Corrente:', value: det.correnteCor?.toLowerCase() || 'sim' });
    if (order.costuraAtras === 'Sim') extrasFields.push({ label: 'Costura atrás:', value: 'sim' });
    if (order.carimbo) extrasFields.push({ label: 'Carimbo:', value: `${order.carimbo}${order.carimboDesc ? ' - ' + order.carimboDesc : ''}` });
    if (extrasFields.length) categories.push({ title: 'EXTRAS', fields: extrasFields });

    // ADICIONAL (bloco próprio)
    if (order.adicionalDesc || order.adicionalValor) {
      categories.push({ title: 'ADICIONAL', fields: [{ label: '', value: `${order.adicionalDesc || ''}${order.adicionalValor ? ' R$' + order.adicionalValor : ''}`.trim() }] });
    }

    // OBS já vive dentro da IDENTIFICAÇÃO (campo Obs.:).

    const colWidth = (pw - m * 2 - 8) / 3;
    const col1X = m + 3;
    const col2X = col1X + colWidth + 2;
    const col3X = col2X + colWidth + 2;

    const estimateCatHeight = (cat: Category): number => {
      let h = fieldGap;
      cat.fields.forEach(f => {
        const labelW = f.label ? doc.getTextWidth(f.label) + 3 : 0;
        doc.setFontSize(fs);
        const valLines = doc.splitTextToSize(f.value, colWidth - labelW - 5);
        h += Math.max(valLines.length, 1) * (fieldGap * 0.8);
      });
      h += catGap;
      return h;
    };

    const catHeights = categories.map(c => estimateCatHeight(c));
    const totalContentHeight = catHeights.reduce((s, h) => s + h, 0);
    const availableHeight = (descBottom - descTop) * 3; // 3 columns
    // Reduce font if content is dense
    const useFontSize = totalContentHeight > availableHeight * 0.95 ? 9 : fs;
    const useFieldGap = totalContentHeight > availableHeight * 0.95 ? 4.5 : fieldGap;

    const colHeights = [0, 0, 0];
    const colCats: number[][] = [[], [], []];
    catHeights.forEach((h, i) => {
      const minCol = colHeights.indexOf(Math.min(...colHeights));
      colCats[minCol].push(i);
      colHeights[minCol] += h;
    });

    const renderCats = (catIndices: number[], startX: number) => {
      let cy = descTop;
      let truncated = false;
      catIndices.forEach(ci => {
        const cat = categories[ci];
        if (cy > descBottom) { truncated = true; return; }
        doc.setFillColor(232, 232, 232);
        doc.rect(startX - 1, cy - 3.5, colWidth, 5, 'F');
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text(cat.title, startX, cy);
        cy += useFieldGap;
        cat.fields.forEach(f => {
          if (cy > descBottom) { truncated = true; return; }
          doc.setFontSize(useFontSize);
          if (f.label) {
            doc.setFont('helvetica', 'bold');
            doc.text(f.label, startX, cy);
            const lw = doc.getTextWidth(f.label) + 3;
            doc.setFont('helvetica', 'normal');
            const valLines = doc.splitTextToSize(f.value, colWidth - lw - 3);
            valLines.forEach((line: string, li: number) => {
              if (cy + li * (useFieldGap * 0.8) <= descBottom) {
                doc.text(line, startX + lw, cy + li * (useFieldGap * 0.8));
              } else { truncated = true; }
            });
            cy += Math.max(valLines.length, 1) * (useFieldGap * 0.8);
          } else {
            doc.setFont('helvetica', 'normal');
            const valLines = doc.splitTextToSize(f.value, colWidth - 3);
            valLines.forEach((line: string, li: number) => {
              if (cy + li * (useFieldGap * 0.8) <= descBottom) {
                doc.text(line, startX, cy + li * (useFieldGap * 0.8));
              } else { truncated = true; }
            });
            cy += Math.max(valLines.length, 1) * (useFieldGap * 0.8);
          }
        });
        cy += catGap;
      });
      if (truncated) {
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(200, 0, 0);
        doc.text('...conteúdo excedido', startX, descBottom + 3);
        doc.setTextColor(0, 0, 0);
      }
    };

    renderCats(colCats[0], col1X);
    renderCats(colCats[1], col2X);
    renderCats(colCats[2], col3X);

    // ─── STUB ÚNICO em 3 partes: barcode | barcode | infos ───
    const stubTop = ph - 40;
    doc.setLineWidth(0.3);
    (doc as any).setLineDash([1, 1]);
    doc.line(m, stubTop - 2, pw - m, stubTop - 2);
    (doc as any).setLineDash([]);

    const stubAreaW = pw - m * 2;
    const thirdW = stubAreaW / 3;
    const bcVal = orderBarcodeValue(order.numero, order.id);
    const bcUrl = barcodeDataUrl(bcVal, { width: 2, height: 40 });

    // Divisórias verticais
    doc.setLineWidth(0.3);
    doc.line(m + thirdW, stubTop, m + thirdW, ph - m);
    doc.line(m + 2 * thirdW, stubTop, m + 2 * thirdW, ph - m);

    // Helper: desenha bloco de número + barcode (usado em 2 colunas)
    // Nº do pedido em cima do código de barras, mantendo o mesmo espaço vertical.
    const drawBarcodeBlock = (xLeft: number) => {
      const innerMargin = 4; // mm
      const bcW = thirdW - innerMargin * 2;
      const bcH = 16;
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(orderNumClean, xLeft + thirdW / 2, stubTop + 4, { align: 'center' });
      if (bcUrl) {
        try { doc.addImage(bcUrl, 'PNG', xLeft + innerMargin, stubTop + 6, bcW, bcH); } catch {}
      }
    };

    // Blocos 1 e 2: barcodes idênticos
    drawBarcodeBlock(m);
    drawBarcodeBlock(m + thirdW);

    // ─── BLOCO 3 (direita): infos do pedido ───
    // Abreviações restritas ao canhoto
    const abbrevSolado = (s?: string) => {
      const v = (s || '').trim();
      if (!v) return '';
      if (v.toLowerCase() === 'couro reta') return 'couro';
      return v;
    };
    const abbrevCorSola = (s?: string) => {
      const v = (s || '').trim();
      if (!v) return '';
      if (v.toLowerCase() === 'pintada de preto') return 'P. PRETA';
      return v;
    };
    const abbrevBico = (s?: string) => {
      const v = (s || 'quadrado').toLowerCase();
      return v.replace(/\bfino\b/gi, 'BF');
    };

    const rightX = m + 2 * thirdW;
    const leftX = rightX + 3;
    const maxW = thirdW - 6;

    const line1 = `Nº pedido: ${orderNumClean}`;
    // Desmanchar com a sola preenchida sai igual à ficha normal; o antigo mostra só a sola escolhida.
    const isRustica = solaFicha?.solado === 'Rústica';
    const line2 = solaFicha
      ? [
        solaFicha.tamanho,
        abbrevSolado(solaFicha.solado || 'borracha'),
        isRustica ? '' : abbrevCorSola(solaFicha.corSola),
      ].filter(Boolean).join(' ')
      : [desm?.tamanho, desm?.sola].filter(Boolean).join(' ');
    const viraText = (solaFicha && !isRustica && solaFicha.corVira && !['Bege', 'Neutra'].includes(solaFicha.corVira)) ? ` vira ${solaFicha.corVira.toLowerCase()}` : '';
    const line3 = solaFicha ? `${abbrevBico(solaFicha.formatoBico)}${viraText}` : '';
    const lineDesm = desm ? `DESM. ${desm.modelo}`.trim() : '';
    const formaVal = (order as any).forma || '';
    const line4 = formaVal ? `FORMA: ${formaVal}` : '';

    const lines = [
      { text: line1, size: 9, upper: false },
      { text: line2, size: 10, upper: true },
      { text: line3, size: 9, upper: true },
      { text: lineDesm, size: 9, upper: true },
      { text: line4, size: 9, upper: true },
    ].filter(l => l.text && l.text.trim().length > 0);

    let cy = stubTop + 6;
    lines.forEach(l => {
      doc.setFontSize(l.size);
      doc.setFont('helvetica', 'bold');
      doc.text(l.upper ? l.text.toUpperCase() : l.text, leftX, cy, { align: 'left', maxWidth: maxW });
      cy += 5.5;
    });
  }

  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  stampPageNumbers(doc);
  void recordPrintHistory(ordersToExport.map((o: any) => o.id), 'Ficha de Produção', meta?.userName || '');
  doc.save(`Fichas de Produção - ${dd}-${mm}-${yyyy} - ${hh}h${min}.pdf`);
}

export function generateCommissionPDF(orders: { id: string; numero: string; dataCriacao: string; cliente?: string }[], monthLabel: string, meta?: { userName: string }) {
  const doc = new jsPDF();
  const COMMISSION_PER_SALE = 10;

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(`Relatório de Comissão — Rancho Chique / Site`, 14, 20);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(`Período: ${monthLabel}`, 14, 28);
  doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`, 14, 34);

  // Table header
  let y = 46;
  const colX = { seq: 14, numero: 24, cliente: 64, barcode: 110, data: 172 };
  const rowH = 18;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setFillColor(240, 240, 240);
  doc.rect(12, y - 5, 186, 8, 'F');
  doc.text('Qtd', colX.seq, y);
  doc.text('Nº do Pedido', colX.numero, y);
  doc.text('Cliente', colX.cliente, y);
  doc.text('Cód. Barras', colX.barcode, y);
  doc.text('Data', colX.data, y);
  y += 10;

  doc.setFont('helvetica', 'normal');
  orders.forEach((o, i) => {
    if (y > 260) { doc.addPage(); y = 20; }
    const seq = String(i + 1);
    const dataFormatted = formatDateBR(o.dataCriacao);
    const textY = y + 5;
    doc.text(seq, colX.seq, textY);
    const numWidth = colX.cliente - colX.numero - 2;
    const numLinesComm = doc.splitTextToSize(o.numero, numWidth);
    numLinesComm.forEach((line: string, li: number) => {
      doc.text(line, colX.numero, textY + li * 4);
    });
    const cliWidth = colX.barcode - colX.cliente - 2;
    const cliLines = doc.splitTextToSize(o.cliente || '—', cliWidth);
    cliLines.slice(0, 2).forEach((line: string, li: number) => {
      doc.text(line, colX.cliente, textY + li * 4);
    });
    doc.text(dataFormatted, colX.data, textY);

    try {
      const bcVal = orderBarcodeValue(o.numero, o.id);
      const bcUrl = barcodeDataUrl(bcVal, { width: 1, height: 25 });
      doc.addImage(bcUrl, 'PNG', colX.barcode, y - 2, 55, 14);
    } catch { /* skip barcode on error */ }

    y += rowH;
  });

  // Footer totals
  if (y > 250) { doc.addPage(); y = 20; }
  y += 6;
  doc.setDrawColor(180);
  doc.line(12, y - 4, 198, y - 4);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total de pedidos: ${orders.length}`, 14, y + 2);
  doc.text(`Comissão por pedido: R$ 10,00`, 14, y + 9);
  const total = orders.length * COMMISSION_PER_SALE;
  doc.text(`Valor total da comissão: ${formatCurrency(total)}`, 14, y + 16);

  const [yearStr, monthStr] = monthLabel.includes(' ') ? [monthLabel.split(' ')[1], monthLabel.split(' ')[0]] : ['', ''];
  stampPageNumbers(doc);
  void recordPrintHistory(orders.map(o => o.id), 'Comissão', meta?.userName || '');
  doc.save(`Comissão - Rancho Chique - ${monthStr}-${yearStr}.pdf`);
}

/* ─────────── Resumo Baixa Bordado 7Estrivos ─────────── */
export async function generateBordadoBaixaResumoPDF(orders: any[], dataDe: string, dataAte: string, userName: string, usuariosFiltro?: string[]) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const FONT = 'helvetica';
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;
  const filtroUsuariosSet = usuariosFiltro && usuariosFiltro.length > 0 ? new Set(usuariosFiltro.map(u => u.trim())) : null;
  const filtroLabel = filtroUsuariosSet ? ` • Filtrado por: ${[...filtroUsuariosSet].join(', ')}` : '';
  const periodoBase = dataDe === dataAte ? formatDateBR(dataDe) : `${formatDateBR(dataDe)} a ${formatDateBR(dataAte)}`;
  const periodoLabel = `${periodoBase}${filtroLabel}`;
  const fmtBRL = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;
  const isDiaUtil = (yyyyMmDd: string) => {
    if (!yyyyMmDd || yyyyMmDd.length < 10) return false;
    const [y, m, d] = yyyyMmDd.split('-').map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    return dow >= 1 && dow <= 5;
  };
  const diaSemana = (yyyyMmDd: string) => {
    const [y, m, d] = yyyyMmDd.split('-').map(Number);
    return ['dom','seg','ter','qua','qui','sex','sáb'][new Date(y, m - 1, d).getDay()];
  };
  const barcodeOf = (id: string) => (id || '').replace(/-/g, '').slice(-12).toUpperCase();
  const comissaoFor = (o: any): { tipo: 'Bota' | 'Cinto' | null; valor: number } => {
    if (!o.tipo_extra) return { tipo: 'Bota', valor: 1.0 };
    if (o.tipo_extra === 'cinto') return { tipo: 'Cinto', valor: 0.5 };
    return { tipo: null, valor: 0 };
  };

  type Linha = {
    numero: string;
    barcode: string;
    tipo: 'Bota' | 'Cinto';
    comissao: number;
    dataEntrada: string;
    dataBaixa: string;
  };

  const ETAPAS_ANTES_BAIXA = new Set([
    'Em aberto','Impresso','Aguardando','Aguardando Couro','Aguardando Sola','Corte',
    'Sem bordado','Bordado Dinei','Bordado Sandro','Bordado Giovane','Bordado 7Estrivos',
    'Entrada Bordado 7Estrivos',
  ]);

  const linhas: Linha[] = [];
  for (const o of orders) {
    const c = comissaoFor(o);
    if (!c.tipo) continue;
    const hist = Array.isArray(o.historico) ? o.historico : [];
    const sorted = [...hist]
      .filter((h: any) => h && typeof h.data === 'string')
      .sort((a: any, b: any) => {
        const ka = `${a.data} ${a.hora || '00:00'}`;
        const kb = `${b.data} ${b.hora || '00:00'}`;
        return ka < kb ? -1 : ka > kb ? 1 : 0;
      });
    // Baixa válida = "Baixa Bordado 7Estrivos" sem regressão posterior
    const baixasValidas = sorted.filter((h: any, idx: number) => {
      if (h?.local !== 'Baixa Bordado 7Estrivos') return false;
      if (h.data < dataDe || h.data > dataAte || !isDiaUtil(h.data)) return false;
      if (filtroUsuariosSet) {
        const u = typeof h?.usuario === 'string' ? h.usuario.trim() : '';
        if (!filtroUsuariosSet.has(u)) return false;
      }
      for (let i = idx + 1; i < sorted.length; i++) {
        if (ETAPAS_ANTES_BAIXA.has(sorted[i]?.local)) return false;
      }
      return true;
    });
    if (baixasValidas.length === 0) continue;
    const baixa = baixasValidas[baixasValidas.length - 1];
    const entradaEntry = sorted.find((h: any) => h?.local === 'Entrada Bordado 7Estrivos');
    linhas.push({
      numero: String(o.numero || ''),
      barcode: barcodeOf(String(o.id || '')),
      tipo: c.tipo,
      comissao: c.valor,
      dataEntrada: entradaEntry?.data || '',
      dataBaixa: String(baixa.data || ''),
    });
  }

  const grupos = new Map<string, Linha[]>();
  for (const l of linhas) {
    if (!grupos.has(l.dataBaixa)) grupos.set(l.dataBaixa, []);
    grupos.get(l.dataBaixa)!.push(l);
  }
  const datasOrdenadas = [...grupos.keys()].sort();

  const totBotas = linhas.filter(l => l.tipo === 'Bota');
  const totCintos = linhas.filter(l => l.tipo === 'Cinto');
  const valBotas = totBotas.reduce((s, l) => s + l.comissao, 0);
  const valCintos = totCintos.reduce((s, l) => s + l.comissao, 0);
  const valTotal = valBotas + valCintos;

  const drawHeader = () => {
    doc.setTextColor(0, 0, 0);
    doc.setFont(FONT, 'bold');
    doc.setFontSize(13);
    doc.text('Resumo Comissão Bordado 7Estrivos', margin, 10);
    doc.setFont(FONT, 'normal');
    doc.setFontSize(9);
    doc.text(periodoLabel, pageW - margin, 10, { align: 'right' });
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.3);
    doc.line(margin, 14, pageW - margin, 14);
  };
  drawHeader();

  let y = 24;
  doc.setFont(FONT, 'normal');
  doc.setFontSize(9);
  doc.text(`Total geral: ${linhas.length} ${linhas.length === 1 ? 'item' : 'itens'} • ${fmtBRL(valTotal)}`, margin, y);
  doc.text(`Gerado por: ${userName}`, pageW - margin, y, { align: 'right' });
  y += 7;

  if (linhas.length === 0) {
    doc.setFontSize(11);
    doc.text('Nenhuma baixa elegível no período (apenas seg–sex contam comissão).', margin, y + 8);
    stampPageNumbers(doc);
    const baseSuffix = dataDe === dataAte ? dataDe : `${dataDe}_a_${dataAte}`;
    const userSuffix = filtroUsuariosSet ? `_${[...filtroUsuariosSet].join('-').replace(/\s+/g, '-')}` : '';
    doc.save(`Comissao-Bordado-${baseSuffix}${userSuffix}.pdf`);
    return;
  }

  // Layout colunas — barras embaixo do número
  const colQtd = margin + 2;
  const colNum = margin + 12;
  const colTipo = margin + 78;
  const colCom = margin + 100;
  const colEntrada = pageW - margin - 2;
  const barcodeW = 55;
  const barcodeH = 9;
  const rowH = 18; // espaço para número + barras

  const drawTableHeader = () => {
    doc.setFillColor(235, 235, 235);
    doc.rect(margin, y, pageW - 2 * margin, 7, 'F');
    doc.setFont(FONT, 'bold');
    doc.setFontSize(8.5);
    doc.text('Qtd', colQtd, y + 5);
    doc.text('Nº Pedido / Código', colNum, y + 5);
    doc.text('Tipo', colTipo, y + 5);
    doc.text('Comissão', colCom, y + 5);
    doc.text('Entrada bordado', colEntrada, y + 5, { align: 'right' });
    y += 8;
    doc.setFont(FONT, 'normal');
  };

  const ensureSpace = (need: number) => {
    if (y + need > pageH - 14) {
      doc.addPage();
      drawHeader();
      y = 24;
      drawTableHeader();
    }
  };

  for (const data of datasOrdenadas) {
    const itens = grupos.get(data)!;
    ensureSpace(14);
    doc.setFillColor(254, 243, 199);
    doc.rect(margin, y, pageW - 2 * margin, 7, 'F');
    doc.setFont(FONT, 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(120, 53, 15);
    doc.text(`Baixa: ${formatDateBR(data)} (${diaSemana(data)})`, margin + 2, y + 5);
    doc.setTextColor(0, 0, 0);
    y += 8;
    drawTableHeader();

    let qtdDia = 0;
    let valDia = 0;
    let seq = 0;
    for (const l of itens) {
      ensureSpace(rowH + 2);
      seq++;
      const midY = y + rowH / 2 + 1;
      doc.setFont(FONT, 'normal');
      doc.setFontSize(9);
      doc.text(String(seq), colQtd, midY);
      // Número (negrito) + barras CODE128 abaixo
      doc.setFont(FONT, 'bold');
      doc.setFontSize(10);
      doc.text(l.numero, colNum, y + 4);
      const bcVal = l.numero || l.barcode;
      try {
        const bcUrl = barcodeDataUrl(bcVal, { width: 3, height: 80 });
        doc.addImage(bcUrl, 'PNG', colNum, y + 5.5, barcodeW, barcodeH);
      } catch { /* skip */ }
      doc.setFont(FONT, 'normal');
      doc.setFontSize(9);
      doc.text(l.tipo, colTipo, midY);
      doc.text(fmtBRL(l.comissao), colCom, midY);
      doc.text(l.dataEntrada ? formatDateBR(l.dataEntrada) : '—', colEntrada, midY, { align: 'right' });
      y += rowH;
      doc.setDrawColor(230, 230, 230);
      doc.line(margin, y, pageW - margin, y);
      qtdDia++;
      valDia += l.comissao;
    }
    ensureSpace(8);
    doc.setFillColor(248, 248, 248);
    doc.rect(margin, y, pageW - 2 * margin, 6, 'F');
    doc.setFont(FONT, 'bold');
    doc.setFontSize(8.5);
    doc.text(`Subtotal ${formatDateBR(data)}: ${qtdDia} ${qtdDia === 1 ? 'item' : 'itens'} • ${fmtBRL(valDia)}`, pageW - margin - 2, y + 4, { align: 'right' });
    y += 10;
  }

  ensureSpace(40);
  y += 2;
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageW - margin, y);
  y += 6;
  doc.setFont(FONT, 'bold');
  doc.setFontSize(11);
  doc.text('Totais', margin, y);
  y += 6;
  doc.setFont(FONT, 'normal');
  doc.setFontSize(9.5);
  doc.text(`Botas: ${totBotas.length} ${totBotas.length === 1 ? 'par' : 'pares'} • ${fmtBRL(valBotas)}`, margin, y);
  y += 5.5;
  doc.text(`Cintos: ${totCintos.length} ${totCintos.length === 1 ? 'unidade' : 'unidades'} • ${fmtBRL(valCintos)}`, margin, y);
  y += 6;
  doc.setFont(FONT, 'bold');
  doc.setFontSize(11);
  doc.text(`TOTAL GERAL: ${linhas.length} ${linhas.length === 1 ? 'item' : 'itens'} • ${fmtBRL(valTotal)}`, margin, y);
  y += 8;

  doc.setFont(FONT, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 90, 90);
  const datasFmt = datasOrdenadas.map(d => `${formatDateBR(d)} (${diaSemana(d)})`).join(' • ');
  const datasLines = doc.splitTextToSize(`Datas de baixa: ${datasFmt}`, pageW - 2 * margin);
  for (const line of datasLines) {
    ensureSpace(5);
    doc.text(line, margin, y);
    y += 4.5;
  }
  doc.setTextColor(0, 0, 0);

  stampPageNumbers(doc);
  const baseSuffix = dataDe === dataAte ? dataDe : `${dataDe}_a_${dataAte}`;
  const userSuffix = filtroUsuariosSet ? `_${[...filtroUsuariosSet].join('-').replace(/\s+/g, '-')}` : '';
  doc.save(`Comissao-Bordado-${baseSuffix}${userSuffix}.pdf`);
}

/* ─────────────────────────────────────────────────────────────────
 * Baixa Montagem — PDF em 2 vias (uma folha)
 * Items: { numero, modelo, dataBaixa: "DD/MM/YYYY", quantidade, valorUnit, erroMontagem }
 * ───────────────────────────────────────────────────────────────── */
export interface BaixaMontagemItem {
  numero: string;
  modelo: string;
  dataBaixa: string;
  quantidade: number;
  valorUnit: number;
  erroMontagem: boolean;
  conserto1Pe?: boolean;
  /** UUID do pedido — usado para o código de barras */
  id?: string;
}

export function generateBaixaMontagemPDF(items: BaixaMontagemItem[], operador: string, opts?: { save?: boolean }): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();   // 210
  const pageH = doc.internal.pageSize.getHeight();  // 297
  const margin = 15;

  // Totais
  const totalsByValor: Record<number, { qtd: number; subtotal: number }> = {
    19: { qtd: 0, subtotal: 0 },
    21: { qtd: 0, subtotal: 0 },
    23: { qtd: 0, subtotal: 0 },
  };
  let erroQtd = 0;
  let consertoQtd = 0;
  let consertoSubtotal = 0;
  let outrosQtd = 0;
  let outrosSubtotal = 0;
  let totalGeral = 0;
  items.forEach(it => {
    const q = Math.max(1, Number(it.quantidade) || 1);
    if (it.erroMontagem) { erroQtd += q; return; }
    const v = Number(it.valorUnit) || 0;
    const sub = v * q;
    if (it.conserto1Pe) {
      consertoQtd += q;
      consertoSubtotal += sub;
    } else if (v === 19 || v === 21 || v === 23) {
      totalsByValor[v].qtd += q;
      totalsByValor[v].subtotal += sub;
    } else {
      outrosQtd += q;
      outrosSubtotal += sub;
    }
    totalGeral += sub;
  });

  const nowStr = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

  // Colunas (mm) — sem Qtd; mais espaço entre Nº pedido e Data; modelo largo
  const col = { num: margin, pedido: margin + 8, data: margin + 55, modelo: margin + 88, valor: pageW - margin };
  const rowH = 12; // espaço para nº + código de barras sem invadir a linha de baixo

  const drawViaHeader = (viaLabel: string, y: number): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('Relatório de Baixa Montagem — 7ESTRIVOS', pageW / 2, y, { align: 'center' });
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Gerado em: ${nowStr}   •   Operador: ${operador}   •   ${viaLabel}`, pageW / 2, y, { align: 'center' });
    return y + 5;
  };

  const drawTableHeader = (y: number): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('#', col.num, y);
    doc.text('Nº pedido', col.pedido, y);
    doc.text('Data baixa', col.data, y);
    doc.text('Modelo', col.modelo, y);
    doc.text('Valor', col.valor, y, { align: 'right' });
    y += 1.5;
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageW - margin, y);
    return y + 4;
  };

  const drawVia = (viaLabel: string) => {
    let y = drawViaHeader(viaLabel, margin + 3);
    y = drawTableHeader(y);

    const totaisHeight = 8
      + 5 * 3
      + (outrosQtd > 0 ? 5 : 0)
      + (erroQtd > 0 ? 5 : 0)
      + (consertoQtd > 0 ? 5 : 0)
      + 7
      + 6
      + 14;
    const limitY = pageH - margin - totaisHeight;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);

    items.forEach((it, idx) => {
      if (y > limitY) {
        doc.addPage();
        y = drawViaHeader(`${viaLabel} (cont.)`, margin + 3);
        y = drawTableHeader(y);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
      }
      const q = Math.max(1, Number(it.quantidade) || 1);
      const v = Number(it.valorUnit) || 0;
      const sub = it.erroMontagem ? 0 : v * q;
      doc.text(String(idx + 1), col.num, y);
      doc.text(String(it.numero), col.pedido, y);
      try {
        const bc = barcodeDataUrl(orderBarcodeValue(it.numero, it.id), { width: 1, height: 30 });
        if (bc) doc.addImage(bc, 'PNG', col.pedido, y + 1, 38, 5);
      } catch { /* sem barcode */ }
      doc.text(it.dataBaixa || '-', col.data, y);
      const maxModeloW = col.valor - col.modelo - 35;
      const modeloTxt = doc.splitTextToSize(it.modelo || '-', maxModeloW)[0];
      doc.text(modeloTxt, col.modelo, y);
      if (it.conserto1Pe && !it.erroMontagem) {
        doc.setFontSize(6);
        doc.text('CONSERTO 1 PÉ (50%)', col.modelo, y + 3.5);
        doc.setFontSize(8);
      }
      if (it.erroMontagem) {
        doc.setTextColor(200, 0, 0);
        doc.setFont('helvetica', 'bold');
        doc.text('ERRO', col.valor, y, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
      } else {
        const valorTxt = q > 1
          ? `${q} × ${formatCurrency(v)} = ${formatCurrency(sub)}`
          : formatCurrency(sub);
        doc.text(valorTxt, col.valor, y, { align: 'right' });
      }
      doc.setLineWidth(0.1);
      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y + 7.5, pageW - margin, y + 7.5);
      doc.setDrawColor(0, 0, 0);
      y += rowH;
    });


    // Totais — se não couber, nova página
    if (y + totaisHeight > pageH - margin) {
      doc.addPage();
      y = drawViaHeader(`${viaLabel} (cont.)`, margin + 3);
    } else {
      y += 4;
    }

    doc.setLineWidth(0.3);
    doc.line(margin, y, pageW - margin, y);
    y += 5;

    // Bloco alinhado à direita, uma linha por faixa: "N × R$ XX,00 = R$ YYY,YY"
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    const rightX = pageW - margin;
    const writeTot = (txt: string, red = false) => {
      if (red) doc.setTextColor(200, 0, 0);
      doc.text(txt, rightX, y, { align: 'right' });
      if (red) doc.setTextColor(0, 0, 0);
      // linha fina separadora
      doc.setLineWidth(0.1);
      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y + 1.8, pageW - margin, y + 1.8);
      doc.setDrawColor(0, 0, 0);
      y += 5;
    };
    writeTot(`${totalsByValor[19].qtd} × R$ 19,00 = ${formatCurrency(totalsByValor[19].subtotal)}`);
    writeTot(`${totalsByValor[21].qtd} × R$ 21,00 = ${formatCurrency(totalsByValor[21].subtotal)}`);
    writeTot(`${totalsByValor[23].qtd} × R$ 23,00 = ${formatCurrency(totalsByValor[23].subtotal)}`);
    if (outrosQtd > 0) writeTot(`${outrosQtd} × outros = ${formatCurrency(outrosSubtotal)}`);
    if (erroQtd > 0) writeTot(`${erroQtd} × ERRO MONTAGEM = não cobrado`, true);
    if (consertoQtd > 0) writeTot(`${consertoQtd} × CONSERTO 1 PÉ (50%) = ${formatCurrency(consertoSubtotal)}`);

    y += 2;
    doc.setLineWidth(0.4);
    doc.line(margin, y, pageW - margin, y);
    y += 6;
    doc.setFontSize(12);
    doc.text(`TOTAL GERAL  ${formatCurrency(totalGeral)}`, rightX, y, { align: 'right' });
    y += 6;
    const totalPares = items.reduce((acc, it) => acc + Math.max(1, Number(it.quantidade) || 1), 0);
    doc.setFontSize(10);
    doc.text(`TOTAL DE PARES: ${totalPares}`, rightX, y, { align: 'right' });
    y += 12;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Assinatura: ______________________________________', margin, y);
    doc.text('Data: ____/____/______', pageW - margin - 50, y);
  };

  drawVia('Via Montagem');
  doc.addPage();
  drawVia('Via 7Estrivos');

  stampPageNumbers(doc);
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  if (opts?.save !== false) doc.save(`Baixa-Montagem-${stamp}.pdf`);
  return doc;
}

/** Agrupa itens por valor unitário (e tipo erro/conserto) para o relatório resumido. */
export interface BaixaMontagemGrupo { qtd: number; pedidos: string[]; modelos: string[]; valorUnit: number; total: number; label?: string }
export function agruparBaixaMontagem(items: BaixaMontagemItem[]): BaixaMontagemGrupo[] {
  const map = new Map<string, BaixaMontagemGrupo>();
  for (const it of items) {
    const q = Math.max(1, Number(it.quantidade) || 1);
    const v = it.erroMontagem ? 0 : Number(it.valorUnit) || 0;
    const key = it.erroMontagem ? 'erro' : it.conserto1Pe ? `c${v}` : `n${v}`;
    const g = map.get(key) || { qtd: 0, pedidos: [], modelos: [], valorUnit: v, total: 0,
      label: it.erroMontagem ? 'ERRO (não cobra)' : it.conserto1Pe ? 'CONSERTO 1 PÉ' : undefined };
    g.qtd += q; g.total += v * q; g.pedidos.push(String(it.numero));
    const m = (it.modelo || '-').trim();
    if (!g.modelos.includes(m)) g.modelos.push(m);
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => b.valorUnit - a.valorUnit);
}

/** Relatório resumido: 1 folha A4 dividida ao meio (Via Montagem / Via 7Estrivos). */
export function generateBaixaMontagemResumidoPDF(items: BaixaMontagemItem[], operador: string, titulo?: string) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 10;
  const half = pageH / 2;
  const grupos = agruparBaixaMontagem(items);
  const totalGeral = grupos.reduce((a, g) => a + g.total, 0);
  const totalPares = grupos.reduce((a, g) => a + g.qtd, 0);
  const nowStr = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  // ordem: Qtd | Preço uni. | Preço total | Modelo | Nº pedidos
  const cx = { qtd: margin, unit: margin + 32, tot: margin + 56, mod: margin + 60, ped: margin + 100 };
  const modW = cx.ped - cx.mod - 2, pedW = pageW - margin - cx.ped;

  const drawVia = (top: number, via: string) => {
    let fs = 7;
    // reduz fonte se os números de pedidos não couberem na meia folha
    const fits = (size: number) => {
      doc.setFontSize(size);
      let h = 0;
      for (const g of grupos) {
        const pl = doc.splitTextToSize(g.pedidos.join(', '), pedW).length;
        const ml = doc.splitTextToSize(g.modelos.join(', ') + (g.label ? ` (${g.label})` : ''), modW).length;
        h += Math.max(pl, ml) * size * 0.4 + 1.5;
      }
      return h <= half - 42;
    };
    while (fs > 4.5 && !fits(fs)) fs -= 0.5;
    let y = top + margin + 3;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
    doc.text('Relatório de Baixa Montagem — 7ESTRIVOS', pageW / 2, y, { align: 'center' });
    y += 4.5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
    doc.text(`${titulo ? titulo + '   •   ' : ''}Gerado em: ${nowStr}   •   Operador: ${operador}   •   ${via}`, pageW / 2, y, { align: 'center' });
    y += 6;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5);
    doc.text('Qtd', cx.qtd, y); doc.text('Preço uni.', cx.unit, y, { align: 'right' }); doc.text('Preço total', cx.tot, y, { align: 'right' });
    doc.text('Modelo', cx.mod, y); doc.text('Nº pedidos', cx.ped, y);
    y += 1.5; doc.setLineWidth(0.3); doc.line(margin, y, pageW - margin, y); y += 3.5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(fs);
    const lh = fs * 0.4;
    for (const g of grupos) {
      const pl = doc.splitTextToSize(g.pedidos.join(', '), pedW);
      const ml = doc.splitTextToSize(g.modelos.join(', ') + (g.label ? ` (${g.label})` : ''), modW);
      doc.text(String(g.qtd), cx.qtd, y);
      doc.text(pl, cx.ped, y);
      doc.text(ml, cx.mod, y);
      doc.text(formatCurrency(g.valorUnit), cx.unit, y, { align: 'right' });
      doc.text(formatCurrency(g.total), cx.tot, y, { align: 'right' });
      y += Math.max(pl.length, ml.length) * lh;
      doc.setLineWidth(0.1); doc.setDrawColor(200, 200, 200);
      doc.line(margin, y - lh + 1.2, pageW - margin, y - lh + 1.2); doc.setDrawColor(0, 0, 0);
      y += 1.5;
    }
    y += 2; doc.setLineWidth(0.4); doc.line(margin, y, pageW - margin, y); y += 5;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    // totais lado a lado e, logo em seguida, a assinatura na mesma linha
    const tp = `TOTAL DE PARES: ${totalPares}`;
    const tg = `TOTAL GERAL  ${formatCurrency(totalGeral)}`;
    doc.text(tp, margin, y);
    const xg = margin + doc.getTextWidth(tp) + 8;
    doc.text(tg, xg, y);
    const xa = xg + doc.getTextWidth(tg) + 8;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text('Assinatura:', xa, y);
    const xl = xa + doc.getTextWidth('Assinatura:') + 2;
    doc.setLineWidth(0.3); doc.line(xl, y + 0.6, pageW - margin, y + 0.6);
  };

  drawVia(0, 'Via Montagem');
  (doc as any).setLineDash([2, 2]); doc.setLineWidth(0.2);
  doc.line(margin, half, pageW - margin, half);
  (doc as any).setLineDash([]);
  drawVia(half, 'Via 7Estrivos');
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  doc.save(titulo ? `Baixa-Montagem-Resumido-${titulo.replace(/[^\w-]+/g, '_')}.pdf` : `Baixa-Montagem-Resumido-${stamp}.pdf`);
}

/** PDF resumido de semana/mês: via única, tabela continua em quantas folhas precisar. */
export function generateBaixaMontagemResumidoPeriodoPDF(items: BaixaMontagemItem[], operador: string, titulo: string) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;
  const grupos = agruparBaixaMontagem(items);
  const totalGeral = grupos.reduce((a, g) => a + g.total, 0);
  const totalPares = grupos.reduce((a, g) => a + g.qtd, 0);
  const nowStr = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  // ordem: Qtd | Preço uni. | Preço total | Modelo | Nº pedidos
  const cx = { qtd: margin, unit: margin + 32, tot: margin + 56, mod: margin + 60, ped: margin + 100 };
  const modW = cx.ped - cx.mod - 2, pedW = pageW - margin - cx.ped;
  const fs = 8, lh = fs * 0.42;
  const header = (cont: boolean) => {
    let y = margin + 3;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
    doc.text('Relatório de Baixa Montagem — 7ESTRIVOS', pageW / 2, y, { align: 'center' });
    y += 4.5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
    doc.text(`${titulo}${cont ? ' (cont.)' : ''}   •   Gerado em: ${nowStr}   •   Operador: ${operador}`, pageW / 2, y, { align: 'center' });
    y += 6;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5);
    doc.text('Qtd', cx.qtd, y); doc.text('Preço uni.', cx.unit, y, { align: 'right' }); doc.text('Preço total', cx.tot, y, { align: 'right' });
    doc.text('Modelo', cx.mod, y); doc.text('Nº pedidos', cx.ped, y);
    y += 1.5; doc.setLineWidth(0.3); doc.line(margin, y, pageW - margin, y); y += 3.5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(fs);
    return y;
  };
  const bottom = pageH - margin - 8;
  let y = header(false);
  for (const g of grupos) {
    doc.setFontSize(fs);
    const pl: string[] = doc.splitTextToSize(g.pedidos.join(', '), pedW);
    const ml: string[] = doc.splitTextToSize(g.modelos.join(', ') + (g.label ? ` (${g.label})` : ''), modW);
    let i = 0;
    while (i < Math.max(pl.length, ml.length)) {
      if (y + lh > bottom) { doc.addPage(); y = header(true); }
      const room = Math.max(1, Math.floor((bottom - y) / lh));
      const pc = pl.slice(i, i + room), mc = ml.slice(i, i + room);
      if (i === 0) {
        doc.text(String(g.qtd), cx.qtd, y);
        doc.text(formatCurrency(g.valorUnit), cx.unit, y, { align: 'right' });
        doc.text(formatCurrency(g.total), cx.tot, y, { align: 'right' });
      }
      if (pc.length) doc.text(pc, cx.ped, y);
      if (mc.length) doc.text(mc, cx.mod, y);
      const n = Math.max(pc.length, mc.length, 1);
      y += n * lh; i += n;
    }
    doc.setLineWidth(0.1); doc.setDrawColor(200, 200, 200);
    doc.line(margin, y - lh + 1.2, pageW - margin, y - lh + 1.2); doc.setDrawColor(0, 0, 0);
    y += 1.5;
  }
  const fechamento = grupos.length * 4.5 + 18;
  if (y + fechamento > bottom) { doc.addPage(); y = header(true); }
  y += 2; doc.setLineWidth(0.4); doc.line(margin, y, pageW - margin, y); y += 5;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  for (const g of grupos) {
    const erro = g.label === 'ERRO (não cobra)';
    doc.text(`${g.qtd} × ${erro ? 'ERRO MONTAGEM' : formatCurrency(g.valorUnit) + (g.label ? ` (${g.label} 50%)` : '')}`, margin, y);
    doc.text(erro ? 'não cobrado' : formatCurrency(g.total), pageW - margin, y, { align: 'right' });
    y += 4.5;
  }
  y += 1.5;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
  // totais lado a lado e, logo em seguida, a assinatura na mesma linha
  const tp = `TOTAL DE PARES: ${totalPares}`;
  const tg = `TOTAL GERAL  ${formatCurrency(totalGeral)}`;
  doc.text(tp, margin, y);
  const xg = margin + doc.getTextWidth(tp) + 8;
  doc.text(tg, xg, y);
  const xa = xg + doc.getTextWidth(tg) + 8;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  doc.text('Assinatura:', xa, y);
  const xl = xa + doc.getTextWidth('Assinatura:') + 2;
  doc.setLineWidth(0.3); doc.line(xl, y + 0.6, pageW - margin, y + 0.6);
  stampPageNumbers(doc);
  doc.save(`Baixa-Montagem-Resumido-${titulo.replace(/[^\w-]+/g, '_')}.pdf`);
  return doc;
}

/** Resumo por semana/mês: lista com divisão por dia + código de barras. Itens com dataBaixa DD/MM/YYYY. */
export function generateBaixaMontagemPeriodoPDF(items: BaixaMontagemItem[], titulo: string, operador: string) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 15;
  const nowStr = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const col = { num: margin, pedido: margin + 8, modelo: margin + 60, valor: pageW - margin };
  const header = (cont: boolean) => {
    let y = margin + 3;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
    doc.text('Relatório de Baixa Montagem — 7ESTRIVOS', pageW / 2, y, { align: 'center' }); y += 5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
    doc.text(`${titulo}${cont ? ' (cont.)' : ''}   •   Gerado em: ${nowStr}   •   Operador: ${operador}`, pageW / 2, y, { align: 'center' });
    return y + 7;
  };
  let y = header(false);
  const ensure = (h: number) => { if (y + h > pageH - margin) { doc.addPage(); y = header(true); } };
  const porDia = new Map<string, BaixaMontagemItem[]>();
  for (const it of items) { const k = it.dataBaixa || '-'; porDia.set(k, [...(porDia.get(k) || []), it]); }
  const dias = [...porDia.keys()].sort((a, b) => a.split('/').reverse().join('').localeCompare(b.split('/').reverse().join('')));
  const nomes = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  let idx = 0, totalGeral = 0, totalPares = 0;
  for (const dia of dias) {
    const [dd, mm, yy] = dia.split('/').map(Number);
    const dow = dd ? nomes[new Date(yy, mm - 1, dd).getDay()] : '';
    ensure(20);
    doc.setFillColor(235, 235, 235); doc.rect(margin, y - 4, pageW - 2 * margin, 6, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
    doc.text(`${dow} ${dia}`, margin + 2, y);
    y += 6;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
    for (const it of porDia.get(dia)!) {
      ensure(12);
      const q = Math.max(1, Number(it.quantidade) || 1);
      const v = it.erroMontagem ? 0 : Number(it.valorUnit) || 0;
      totalGeral += v * q; totalPares += q; idx++;
      doc.text(String(idx), col.num, y);
      doc.text(String(it.numero), col.pedido, y);
      try {
        const bc = barcodeDataUrl(orderBarcodeValue(it.numero, it.id), { width: 1, height: 30 });
        if (bc) doc.addImage(bc, 'PNG', col.pedido, y + 1, 38, 5);
      } catch { /* sem barcode */ }
      const mod = doc.splitTextToSize((it.modelo || '-') + (it.conserto1Pe && !it.erroMontagem ? ' — CONSERTO 1 PÉ (50%)' : ''), col.valor - col.modelo - 40)[0];
      doc.text(mod, col.modelo, y);
      doc.text(it.erroMontagem ? 'ERRO' : (q > 1 ? `${q} × ${formatCurrency(v)} = ${formatCurrency(v * q)}` : formatCurrency(v)), col.valor, y, { align: 'right' });
      doc.setLineWidth(0.1); doc.setDrawColor(200, 200, 200);
      doc.line(margin, y + 7.5, pageW - margin, y + 7.5); doc.setDrawColor(0, 0, 0);
      y += 12;
    }
  }
  const gruposRes = agruparBaixaMontagem(items);
  ensure(25 + gruposRes.length * 5);
  y += 2; doc.setLineWidth(0.4); doc.line(margin, y, pageW - margin, y); y += 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  for (const g of gruposRes) {
    doc.text(`${g.qtd} × ${g.label === 'ERRO (não cobra)' ? 'ERRO MONTAGEM' : formatCurrency(g.valorUnit) + (g.label ? ` (${g.label})` : '')}`, margin, y);
    doc.text(g.label === 'ERRO (não cobra)' ? 'não cobrado' : formatCurrency(g.total), pageW - margin, y, { align: 'right' });
    y += 5;
  }
  y += 1; doc.setLineWidth(0.2); doc.line(margin, y, pageW - margin, y); y += 5;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(`TOTAL DE PARES: ${totalPares}`, margin, y);
  doc.text(`TOTAL GERAL  ${formatCurrency(totalGeral)}`, pageW - margin, y, { align: 'right' });
  y += 12;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  doc.text('Assinatura: ______________________________________', margin, y);
  doc.text('Data: ____/____/______', pageW - margin - 50, y);
  stampPageNumbers(doc);
  doc.save(`Baixa-Montagem-${titulo.replace(/[^\w-]+/g, '_')}.pdf`);
}

/**
 * Resumo de baixas do Portal Corte: lista os pedidos que tiveram baixa de corte
 * no período, agrupados pela data da baixa.
 */
export async function generateCorteBaixaResumoPDF(orders: any[], dataDe: string, dataAte: string, userName: string) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const FONT = 'helvetica';
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;
  const periodoLabel = dataDe === dataAte ? formatDateBR(dataDe) : `${formatDateBR(dataDe)} a ${formatDateBR(dataAte)}`;

  type Linha = { numero: string; tipo: string; vendedor: string; dataEntrada: string; dataBaixa: string };
  const linhas: Linha[] = [];

  for (const o of orders) {
    const tipoExtra = (o.tipo_extra || o.tipoExtra || '').trim();
    if (tipoExtra && tipoExtra !== 'cinto') continue;
    const tipo = tipoExtra === 'cinto' ? 'Cinto' : 'Bota';
    const hist = Array.isArray(o.historico) ? o.historico : [];
    const sorted = [...hist]
      .filter((h: any) => h && typeof h.data === 'string')
      .sort((a: any, b: any) => `${a.data} ${a.hora || '00:00'}` < `${b.data} ${b.hora || '00:00'}` ? -1 : 1);
    const baixas = sorted.filter((h: any) => h?.local === 'Baixa Corte' && h.data >= dataDe && h.data <= dataAte);
    if (baixas.length === 0) continue;
    const baixa = baixas[baixas.length - 1];
    const entrada = sorted.find((h: any) => h?.local === 'Corte');
    linhas.push({
      numero: String(o.numero || ''),
      tipo,
      vendedor: String(o.vendedor || ''),
      dataEntrada: entrada?.data || '',
      dataBaixa: String(baixa.data || ''),
    });
  }

  const grupos = new Map<string, Linha[]>();
  for (const l of linhas) {
    if (!grupos.has(l.dataBaixa)) grupos.set(l.dataBaixa, []);
    grupos.get(l.dataBaixa)!.push(l);
  }
  const datas = [...grupos.keys()].sort();

  const drawHeader = () => {
    doc.setTextColor(0, 0, 0);
    doc.setFont(FONT, 'bold');
    doc.setFontSize(13);
    doc.text('Resumo de Baixas — Corte', margin, 10);
    doc.setFont(FONT, 'normal');
    doc.setFontSize(9);
    doc.text(periodoLabel, pageW - margin, 10, { align: 'right' });
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.3);
    doc.line(margin, 14, pageW - margin, 14);
  };
  drawHeader();

  let y = 24;
  doc.setFont(FONT, 'normal');
  doc.setFontSize(9);
  const totBotas = linhas.filter(l => l.tipo === 'Bota').length;
  const totCintos = linhas.filter(l => l.tipo === 'Cinto').length;
  doc.text(`Total: ${linhas.length} pedido(s) • ${totBotas} bota(s) • ${totCintos} cinto(s)`, margin, y);
  doc.text(`Gerado por: ${userName}`, pageW - margin, y, { align: 'right' });
  y += 7;

  if (linhas.length === 0) {
    doc.setFontSize(11);
    doc.text('Nenhuma baixa de corte no período.', margin, y + 8);
    stampPageNumbers(doc);
    doc.save(`Baixas-Corte-${dataDe === dataAte ? dataDe : `${dataDe}_a_${dataAte}`}.pdf`);
    return;
  }

  const colSeq = margin + 2;
  const colNum = margin + 12;
  const colTipo = margin + 60;
  const colVend = margin + 82;
  const colEntrada = pageW - margin - 2;

  const drawTableHeader = () => {
    doc.setFillColor(235, 235, 235);
    doc.rect(margin, y, pageW - 2 * margin, 7, 'F');
    doc.setFont(FONT, 'bold');
    doc.setFontSize(8.5);
    doc.text('#', colSeq, y + 5);
    doc.text('Nº Pedido', colNum, y + 5);
    doc.text('Tipo', colTipo, y + 5);
    doc.text('Vendedor', colVend, y + 5);
    doc.text('Entrada corte', colEntrada, y + 5, { align: 'right' });
    y += 8;
    doc.setFont(FONT, 'normal');
  };

  const ensureSpace = (need: number) => {
    if (y + need > pageH - 14) {
      doc.addPage();
      drawHeader();
      y = 24;
      drawTableHeader();
    }
  };

  for (const data of datas) {
    const itens = grupos.get(data)!;
    ensureSpace(16);
    doc.setFillColor(254, 243, 199);
    doc.rect(margin, y, pageW - 2 * margin, 7, 'F');
    doc.setFont(FONT, 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(120, 53, 15);
    doc.text(`Baixa: ${formatDateBR(data)} — ${itens.length} pedido(s)`, margin + 2, y + 5);
    doc.setTextColor(0, 0, 0);
    y += 8;
    drawTableHeader();

    let seq = 0;
    for (const l of itens) {
      ensureSpace(8);
      seq++;
      doc.setFont(FONT, 'normal');
      doc.setFontSize(9);
      doc.text(String(seq), colSeq, y + 5);
      doc.setFont(FONT, 'bold');
      doc.text(l.numero, colNum, y + 5);
      doc.setFont(FONT, 'normal');
      doc.text(l.tipo, colTipo, y + 5);
      doc.text((l.vendedor || '').slice(0, 28), colVend, y + 5);
      doc.text(l.dataEntrada ? formatDateBR(l.dataEntrada) : '—', colEntrada, y + 5, { align: 'right' });
      doc.setDrawColor(225, 225, 225);
      doc.line(margin, y + 7, pageW - margin, y + 7);
      y += 8;
    }
    y += 4;
  }

  stampPageNumbers(doc);
  doc.save(`Baixas-Corte-${dataDe === dataAte ? dataDe : `${dataDe}_a_${dataAte}`}.pdf`);
}
