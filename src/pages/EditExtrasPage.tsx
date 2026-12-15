import { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FotoPedidoSidePanel } from '@/components/FotoPedidoSidePanel';
import { isHttpUrl } from '@/lib/driveUrl';
import { useAuth } from '@/contexts/AuthContext';
import { useOrderById } from '@/hooks/useOrderById';
import { useCheckDuplicateOrder, DUPLICATE_MSG } from '@/hooks/useCheckDuplicateOrder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import SearchableSelect from '@/components/SearchableSelect';
import { toast } from 'sonner';
import { TemplateTag } from '@/components/orders/TemplateTag';
import { TIPOS_COURO, CORES_COURO, getCoresCouroFiltradas, TAMANHOS, couroExtraAdicional, MODELOS, getTamanhosForModelo } from '@/lib/orderFieldsConfig';
import { EXTRA_PRODUCTS, EXTRA_PRODUCT_NAME_MAP, PALMILHA_FORMATO_BICO, PALMILHA_PRECO_UNITARIO } from '@/lib/extrasConfig';
import { ArrowLeft, Save, X, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import { BotaPEItem, BotaPEExtra, BOTA_PE_EXTRA_TYPES, BOTA_PE_EXTRA_LABEL, calcEmbeddedExtraPrice, calcBootTotal, emptyBotaPE, serializeBota, deserializeBota } from '@/lib/botaExtraHelpers';
import { useEditWithJustification } from '@/hooks/useEditWithJustification';
import { useCanEditOrder } from '@/hooks/useCanEditOrder';
import { JustificativaDialog } from '@/components/JustificativaDialog';
import { DesmancharSolaFields } from '@/components/extras/DesmancharSolaFields';
import { desmancharTotal, faltaSolaDesmanchar, normalizarSolaDesmanchar } from '@/lib/desmancharFicha';

const EditExtrasPage = () => {
  const { id } = useParams();
  const { isAdmin, updateOrder, allProfiles, user } = useAuth();
  const { requestSave, dialogProps } = useEditWithJustification();
  const { order, loading: orderLoading } = useOrderById(id);
  const canEdit = useCanEditOrder(order);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const fotoParam = searchParams.get('foto') === '1';
  const fotoUrlAtual = (order?.fotos || []).find(f => isHttpUrl(f)) ?? null;
  const showFotoPanel = fotoParam && !!fotoUrlAtual;
  const closeFotoPanel = () => {
    const sp = new URLSearchParams(searchParams);
    sp.delete('foto');
    setSearchParams(sp, { replace: true });
  };

  const [form, setForm] = useState<Record<string, any>>({});
  const [botasPE, setBotasPE] = useState<BotaPEItem[]>([emptyBotaPE()]);
  const { isDuplicate: orderDuplicate } = useCheckDuplicateOrder(form.numeroPedidoBota || '', order?.id);
  const [loaded, setLoaded] = useState(false);

  const set = (key: string, value: any) => setForm(prev => ({ ...prev, [key]: value }));

  useEffect(() => {
    if (!order || loaded) return;
    const det = (order.extraDetalhes || {}) as Record<string, any>;
    setForm({
      numeroPedidoBota: order.numeroPedidoBota || order.numero || '',
      vendedorSelecionado: order.vendedor || '',
      corTiras: det.corTiras || '',
      qualSola: det.qualSola || '',
      trocaGaspea: det.trocaGaspea || 'Não',
      modeloMontar: det.modeloMontar || '',
      tamanhoMontar: det.tamanhoMontar || '',
      soladoMontar: det.soladoMontar || '',
      formatoBicoMontar: det.formatoBicoMontar || '',
      corSolaMontar: det.corSolaMontar || '',
      corViraMontar: det.corViraMontar || '',
      tipoCouro: det.tipoCouro || '',
      corCouro: det.corCouro || '',
      vaiCanivete: det.vaiCanivete || 'Não',
      qtdCarimbos: det.qtdCarimbos || '1',
      descCarimbos: det.descCarimbos || '',
      ondeAplicado: det.ondeAplicado || '',
      tipoRevitalizador: det.tipoRevitalizador || '',
      quantidade: det.quantidade || String(order.quantidade || 1),
      corTira: det.corTira || '',
      tipoMetal: det.tipoMetal || '',
      corBridao: det.corBridao || '',
      metaisSelecionados: det.metaisSelecionados || [],
      qtdStrass: det.qtdStrass || '1',
      qtdBolaGrande: det.qtdBolaGrande || '1',
      corRegata: det.corRegata || '',
      descBordadoRegata: det.descBordadoRegata || '',
      descricaoProduto: det.descricaoProduto || '',
      valorManual: det.valorManual || String(order.preco || ''),
      numeroPedidoBotaVinculo: det.numeroPedidoBotaVinculo || '',
      vinculadoBota: det.vinculadoBota === true,
      corTecidoRegata: det.corTecidoRegata || '',
      corBordadoRegata: det.corBordadoRegata || '',
      desenhoBordadoRegata: det.desenhoBordadoRegata || '',
      corBrilho: det.corBrilho || '',
      tamanhoPalmilha: det.tamanhoPalmilha || '',
      formatoBicoPalmilha: det.formatoBicoPalmilha || '',
      gravatas: Array.isArray(det.gravatas) ? det.gravatas : [],
    });
    // Load multi-bota data
    if (order.tipoExtra === 'bota_pronta_entrega' && Array.isArray(det.botas) && det.botas.length > 0) {
      setBotasPE(det.botas.map((b: any) => deserializeBota(b)));
    } else if (order.tipoExtra === 'bota_pronta_entrega') {
      setBotasPE([{
        descricao: det.descricaoProduto || '',
        valor: det.valorManual || String(order.preco || ''),
        quantidade: '1',
        extras: [],
      }]);
    }
    setLoaded(true);
  }, [order, loaded]);

  if (!canEdit) return <div className="min-h-[60vh] flex items-center justify-center"><p className="text-muted-foreground">Este pedido não pode mais ser editado.</p></div>;
  if (!order) return <div className="min-h-[60vh] flex items-center justify-center"><p className="text-muted-foreground">Pedido não encontrado.</p></div>;

  const productId = order.tipoExtra || '';
  const productName = EXTRA_PRODUCT_NAME_MAP[productId] || productId;

  const calcPrice = (): number => {
    switch (productId) {
      case 'tiras_laterais': return 15;
      case 'desmanchar': return desmancharTotal(form);
      case 'kit_canivete': return 30 + (form.vaiCanivete === 'Sim' ? 30 : 0);
      case 'kit_faca': return 35 + (form.vaiCanivete === 'Sim' ? 35 : 0);
      case 'carimbo_fogo': {
        const qty = parseInt(form.qtdCarimbos) || 1;
        return qty >= 4 ? 40 : 20;
      }
      case 'revitalizador': return 10 * (parseInt(form.quantidade) || 1);
      case 'kit_revitalizador': return 26 * (parseInt(form.quantidade) || 1);
      case 'gravata_country': return 30 * (parseInt(form.quantidade) || 1);
      case 'adicionar_metais': {
        let total = 0;
        const sel = (form.metaisSelecionados || []) as string[];
        if (sel.includes('Bola grande')) total += 0.60 * (parseInt(form.qtdBolaGrande) || 1);
        if (sel.includes('Strass')) total += 0.60 * (parseInt(form.qtdStrass) || 1);
        return total;
      }
      case 'chaveiro_carimbo': return 50 + couroExtraAdicional(form.tipoCouro);
      case 'bainha_cartao': return 15 + couroExtraAdicional(form.tipoCouro);
      case 'bainha_celular': return 50 + couroExtraAdicional(form.tipoCouro);
      case 'regata': return 50;
      case 'regata_pronta_entrega': return 50;
      case 'gravata_pronta_entrega': {
        const lista = (form.gravatas || []) as any[];
        const qty = lista.length > 0
          ? lista.reduce((s: number, g: any) => s + (parseInt(g?.quantidade) || 1), 0)
          : (parseInt(form.quantidade) || 1);
        return 30 * qty;
      }
      case 'bota_pronta_entrega': return botasPE.reduce((sum, b) => sum + calcBootTotal(b), 0);
      case 'palmilha': return PALMILHA_PRECO_UNITARIO * (parseInt(form.quantidade) || 1);
      default: return 0;
    }
  };

  const PRODUCT_FIELDS: Record<string, string[]> = {
    tiras_laterais: ['corTiras', 'numeroPedidoBotaVinculo'],
    desmanchar: ['trocaGaspea', 'numeroPedidoBotaVinculo', 'modeloMontar', 'tamanhoMontar', 'soladoMontar', 'formatoBicoMontar', 'corSolaMontar', 'corViraMontar'],
    kit_canivete: ['tipoCouro', 'corCouro', 'vaiCanivete', 'numeroPedidoBotaVinculo'],
    kit_faca: ['tipoCouro', 'corCouro', 'vaiCanivete', 'numeroPedidoBotaVinculo'],
    carimbo_fogo: ['qtdCarimbos', 'descCarimbos', 'ondeAplicado', 'numeroPedidoBotaVinculo', 'vinculadoBota'],
    revitalizador: ['tipoRevitalizador', 'quantidade'],
    kit_revitalizador: ['tipoRevitalizador', 'quantidade'],
    gravata_country: ['corTira', 'tipoMetal', 'corBridao', 'quantidade'],
    gravata_pronta_entrega: ['corTira', 'tipoMetal', 'corBrilho', 'gravatas'],
    adicionar_metais: ['metaisSelecionados', 'qtdStrass', 'qtdBolaGrande', 'numeroPedidoBotaVinculo'],
    chaveiro_carimbo: ['tipoCouro', 'corCouro', 'descCarimbos'],
    bainha_cartao: ['tipoCouro', 'corCouro'],
    bainha_celular: ['tipoCouro', 'corCouro'],
    regata: ['corRegata', 'descBordadoRegata'],
    regata_pronta_entrega: ['corTecidoRegata', 'corBordadoRegata', 'desenhoBordadoRegata'],
    bota_pronta_entrega: ['descricaoProduto', 'valorManual'],
    palmilha: ['tamanhoPalmilha', 'formatoBicoPalmilha', 'quantidade'],
  };

  const handleSave = async () => {
    if (!form.numeroPedidoBota?.trim()) {
      toast.error('Preencha o Nº do pedido');
      return;
    }
    if (productId === 'desmanchar') {
      if (!form.modeloMontar) { toast.error('Selecione o modelo'); return; }
      if (!form.tamanhoMontar) { toast.error('Selecione qual tamanho vai montar'); return; }
      const faltaSola = faltaSolaDesmanchar(form.modeloMontar, form);
      if (faltaSola) { toast.error(faltaSola); return; }
    }
    if (productId === 'bota_pronta_entrega') {
      for (let i = 0; i < botasPE.length; i++) {
        if (!botasPE[i].descricao.trim()) {
          toast.error(`Preencha a descrição da bota ${i + 1}`);
          return;
        }
        if (!botasPE[i].valor || parseFloat(botasPE[i].valor) <= 0) {
          toast.error(`Preencha o valor da bota ${i + 1}`);
          return;
        }
      }
    }

    // Check for duplicate order number if changed
    const newNumero = form.numeroPedidoBota.trim();
    if (newNumero !== order.numero) {
      const { supabase } = await import('@/integrations/supabase/client');
      const { data: existing } = await supabase.from('orders').select('id').eq('numero', newNumero).neq('id', order.id).maybeSingle();
      if (existing) {
        toast.error('Número de pedido já cadastrado no sistema. Por favor, utilize outro número.');
        return;
      }
    }

    const price = calcPrice();
    let detalhes: Record<string, any> = {};

    if (productId === 'bota_pronta_entrega') {
      detalhes = {
        botas: botasPE.map(b => serializeBota(b)),
      };
      if (botasPE.length === 1) {
        detalhes.descricaoProduto = botasPE[0].descricao;
        detalhes.valorManual = botasPE[0].valor;
      }
    } else {
      const relevantKeys = PRODUCT_FIELDS[productId] || [];
      for (const key of relevantKeys) {
        if (form[key] !== undefined && form[key] !== '') detalhes[key] = form[key];
      }
      // Marcas de cobrança da montagem não são campos do formulário: preservar ao editar.
      const anteriores = (order.extraDetalhes || {}) as Record<string, any>;
      for (const key of ['montagem_erro', 'montagem_conserto_1pe']) {
        if (anteriores[key] !== undefined) detalhes[key] = anteriores[key];
      }
      // Modelo usado na cobrança da montagem acompanha o modelo do Desmanchar já enviado.
      if (anteriores.montagem_modelo !== undefined) {
        detalhes.montagem_modelo = productId === 'desmanchar' && form.modeloMontar ? form.modeloMontar : anteriores.montagem_modelo;
      }
    }

    const payload = {
      numero: form.numeroPedidoBota.trim(),
      numeroPedidoBota: form.numeroPedidoBota.trim(),
      vendedor: form.vendedorSelecionado || order.vendedor,
      // Modelo v2: preco gravado é o TOTAL FINAL (− desconto se houver).
      preco: Math.max(0, price - (Number(order.desconto) || 0)),
      precoMigradoV2: true,
      precoCongelado: false,
      quantidade: productId === 'gravata_pronta_entrega'
        ? (((form.gravatas || []) as any[]).reduce((s: number, g: any) => s + (parseInt(g?.quantidade) || 1), 0) || (parseInt(form.quantidade) || 1))
        : ['revitalizador', 'kit_revitalizador', 'palmilha', 'gravata_country'].includes(productId)
          ? (parseInt(form.quantidade) || 1)
          : 1,
      extraDetalhes: detalhes,
    };

    await requestSave(order.id, payload, async (oid, data, just) => {
      await updateOrder(oid, data, just);
      toast.success('Pedido atualizado com sucesso!');
      const sp = new URLSearchParams(searchParams);
      if (fotoParam) sp.set('foto', '1'); else sp.delete('foto');
      const qs = sp.toString();
      navigate(`/pedido/${order.id}${qs ? `?${qs}` : ''}`, { replace: true });
    });
  };

  const price = calcPrice();

  return (
    <div className={`container mx-auto px-4 py-8 ${showFotoPanel ? 'max-w-5xl' : 'max-w-lg'} transition-[max-width] duration-300`}>
      <div className={showFotoPanel ? 'grid lg:grid-cols-[minmax(0,1fr)_400px] gap-6 items-start' : ''}>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="min-w-0">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
          <ArrowLeft size={16} /> Voltar
        </button>

        <h1 className="text-2xl font-display font-bold mb-6 flex flex-wrap items-center gap-2">
          Editar — {productName}
          <TemplateTag nome={order.templateNome} sku={order.templateSku} />
        </h1>

        <div className="space-y-4">
          {/* Vendedor — ADM only */}
          {isAdmin && (
            <div>
              <Label>Vendedor</Label>
              <Select value={form.vendedorSelecionado || ''} onValueChange={v => set('vendedorSelecionado', v)}>
                <SelectTrigger><SelectValue placeholder="Selecione vendedor" /></SelectTrigger>
                <SelectContent>
                  {allProfiles.filter(p => !(user?.nomeUsuario?.toLowerCase() === 'fernanda' && p.nomeUsuario?.toLowerCase() === 'fernanda')).map(p => <SelectItem key={p.id} value={p.nomeCompleto}>{p.nomeCompleto}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Número do pedido */}
          <div>
          <Label>{productId === 'bota_pronta_entrega' ? 'Nº do pedido (mesmo do site) *' : 'Nº do pedido *'}</Label>
            <Input value={form.numeroPedidoBota || ''} onChange={e => set('numeroPedidoBota', e.target.value)} placeholder="Ex: 7E-20240001" className={orderDuplicate ? 'border-destructive' : ''} />
            {orderDuplicate && <p className="text-xs text-destructive mt-1">{DUPLICATE_MSG}</p>}
          </div>

          {/* Número do pedido da bota — opcional, para produtos específicos */}
          {['tiras_laterais', 'desmanchar', 'kit_faca', 'kit_canivete', 'carimbo_fogo', 'adicionar_metais'].includes(productId) && (
            <div>
              <Label>Número do pedido da bota (opcional)</Label>
              <Input value={form.numeroPedidoBotaVinculo || ''} onChange={e => set('numeroPedidoBotaVinculo', e.target.value)} placeholder="Ex: 7E-20240010" />
            </div>
          )}

          {/* Product-specific fields — same as ExtrasPage */}
          {productId === 'tiras_laterais' && (
            <div>
              <Label>Cor das tiras *</Label>
              <Input value={form.corTiras || ''} onChange={e => set('corTiras', e.target.value)} placeholder="Ex: Marrom" />
            </div>
          )}

          {productId === 'desmanchar' && (
            <>
              <div>
                <Label>Modelo *</Label>
                <Select value={form.modeloMontar || ''} onValueChange={v => setForm(prev => ({ ...prev, modeloMontar: v, tamanhoMontar: getTamanhosForModelo(v).includes(prev.tamanhoMontar) ? prev.tamanhoMontar : '', ...normalizarSolaDesmanchar(v, prev) }))}>
                  <SelectTrigger><SelectValue placeholder="Selecione o modelo" /></SelectTrigger>
                  <SelectContent>
                    {MODELOS.map(m => <SelectItem key={m.label} value={m.label}>{m.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Qual tamanho vai montar? *</Label>
                <Select value={form.tamanhoMontar || ''} onValueChange={v => set('tamanhoMontar', v)} disabled={!form.modeloMontar}>
                  <SelectTrigger><SelectValue placeholder={form.modeloMontar ? 'Selecione o tamanho' : 'Escolha o modelo primeiro'} /></SelectTrigger>
                  <SelectContent>
                    {getTamanhosForModelo(form.modeloMontar).map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <DesmancharSolaFields form={form} onChange={campos => setForm(prev => ({ ...prev, ...campos }))} />
              <div>
                <Label>Troca de gáspea/taloneira *</Label>
                <Select value={form.trocaGaspea || 'Não'} onValueChange={v => set('trocaGaspea', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sim">Sim (+R$ 35)</SelectItem>
                    <SelectItem value="Não">Não</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {(productId === 'kit_canivete' || productId === 'kit_faca') && (
            <>
              <div>
                <Label>Tipo de couro *</Label>
                <Select value={form.tipoCouro || ''} onValueChange={v => { set('tipoCouro', v); if (form.corCouro && !getCoresCouroFiltradas(v).includes(form.corCouro)) set('corCouro', ''); }}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{TIPOS_COURO.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Cor do couro *</Label>
                <Select value={form.corCouro || ''} onValueChange={v => set('corCouro', v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{getCoresCouroFiltradas(form.tipoCouro || '').map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Vai o canivete?</Label>
                <Select value={form.vaiCanivete || 'Não'} onValueChange={v => set('vaiCanivete', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sim">Sim (+R$ {productId === 'kit_canivete' ? '30' : '35'})</SelectItem>
                    <SelectItem value="Não">Não</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {productId === 'carimbo_fogo' && (
            <>
              <div>
                <Label>Quantidade de carimbos *</Label>
                <Select value={form.qtdCarimbos || '1'} onValueChange={v => set('qtdCarimbos', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[1,2,3,4,5,6].map(n => (
                      <SelectItem key={n} value={String(n)}>{n} {n >= 4 ? '(+R$ 20)' : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Descrição dos carimbos *</Label>
                <Textarea value={form.descCarimbos || ''} onChange={e => set('descCarimbos', e.target.value)} placeholder="Descreva os carimbos" />
              </div>
              <div>
                <Label>Onde será aplicado *</Label>
                <Input value={form.ondeAplicado || ''} onChange={e => set('ondeAplicado', e.target.value)} placeholder="Ex: Cano direito" />
              </div>
              <div className="flex items-center gap-2 pt-2">
                <Checkbox
                  checked={!!form.vinculadoBota}
                  onCheckedChange={(c) => set('vinculadoBota', !!c)}
                  id="vinculadoBotaEdit"
                />
                <Label htmlFor="vinculadoBotaEdit" className="cursor-pointer text-sm">
                  Vai com bota por encomenda? (prazo conta a partir da bota chegar em Revisão)
                </Label>
              </div>
            </>
          )}

          {productId === 'revitalizador' && (
            <>
              <div>
                <Label>Tipo *</Label>
                <Select value={form.tipoRevitalizador || ''} onValueChange={v => set('tipoRevitalizador', v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Creme">Creme</SelectItem>
                    <SelectItem value="Spray">Spray</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Quantidade *</Label>
                <Input type="number" min="1" value={form.quantidade || '1'} onChange={e => set('quantidade', e.target.value)} />
              </div>
            </>
          )}

          {productId === 'kit_revitalizador' && (
            <>
              <div>
                <Label>Tipo *</Label>
                <Select value={form.tipoRevitalizador || ''} onValueChange={v => set('tipoRevitalizador', v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Creme">Creme</SelectItem>
                    <SelectItem value="Spray">Spray</SelectItem>
                    <SelectItem value="Um de cada">Um de cada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Quantidade de kits *</Label>
                <Input type="number" min="1" value={form.quantidade || '1'} onChange={e => set('quantidade', e.target.value)} />
              </div>
            </>
          )}

          {productId === 'palmilha' && (
            <>
              <div>
                <Label>Tamanho *</Label>
                <SearchableSelect options={TAMANHOS} value={form.tamanhoPalmilha || ''} onValueChange={v => set('tamanhoPalmilha', v)} placeholder="Selecione o tamanho" />
              </div>
              <div>
                <Label>Formato do bico *</Label>
                <SearchableSelect options={PALMILHA_FORMATO_BICO} value={form.formatoBicoPalmilha || ''} onValueChange={v => set('formatoBicoPalmilha', v)} placeholder="Selecione" />
              </div>
              <div>
                <Label>Quantidade *</Label>
                <Input type="number" min="1" value={form.quantidade || '1'} onChange={e => set('quantidade', e.target.value)} />
              </div>
            </>
          )}


          {productId === 'gravata_country' && (
            <>
              <div>
                <Label>Cor da tira *</Label>
                <Select value={form.corTira || ''} onValueChange={v => set('corTira', v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {['Preto', 'Marrom', 'Off White', 'Laranja'].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Tipo de metal *</Label>
                <Select value={form.tipoMetal || ''} onValueChange={v => { set('tipoMetal', v); if (!v.startsWith('Bridão')) set('corBridao', ''); }}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {['Bota', 'Chapéu', 'Mula', 'Touro', 'Bridão Estrela', 'Bridão Flor', 'Cruz'].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {form.tipoMetal?.startsWith('Bridão') && (
                <div>
                  <Label>Cor do bridão *</Label>
                  <Select value={form.corBridao || ''} onValueChange={v => set('corBridao', v)}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {['Cristal', 'Rosa', 'Azul', 'Preto'].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label>Quantidade *</Label>
                <Input type="number" min="1" value={form.quantidade || '1'} onChange={e => set('quantidade', e.target.value)} />
              </div>
            </>
          )}

          {productId === 'adicionar_metais' && (
            <>
              <div className="space-y-2">
                <Label>Tipo do metal (multi seleção) *</Label>
                {[{ label: 'Bola grande (R$ 0,60/un)', value: 'Bola grande' }, { label: 'Strass (R$ 0,60/un)', value: 'Strass' }].map(item => (
                  <div key={item.value} className="flex items-center gap-2">
                    <Checkbox
                      checked={((form.metaisSelecionados || []) as string[]).includes(item.value)}
                      onCheckedChange={(checked) => {
                        const sel = (form.metaisSelecionados || []) as string[];
                        set('metaisSelecionados', checked ? [...sel, item.value] : sel.filter(s => s !== item.value));
                      }}
                    />
                    <span className="text-sm">{item.label}</span>
                  </div>
                ))}
              </div>
              {((form.metaisSelecionados || []) as string[]).includes('Bola grande') && (
                <div>
                  <Label>Quantidade de bola grande *</Label>
                  <Input type="number" min="1" value={form.qtdBolaGrande || '1'} onChange={e => set('qtdBolaGrande', e.target.value)} />
                </div>
              )}
              {((form.metaisSelecionados || []) as string[]).includes('Strass') && (
                <div>
                  <Label>Quantidade de strass *</Label>
                  <Input type="number" min="1" value={form.qtdStrass || '1'} onChange={e => set('qtdStrass', e.target.value)} />
                </div>
              )}
            </>
          )}

          {(productId === 'chaveiro_carimbo' || productId === 'bainha_cartao' || productId === 'bainha_celular') && (
            <>
              <div>
                <Label>Tipo de couro *</Label>
                <Select value={form.tipoCouro || ''} onValueChange={v => { set('tipoCouro', v); if (form.corCouro && !getCoresCouroFiltradas(v).includes(form.corCouro)) set('corCouro', ''); }}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{TIPOS_COURO.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Cor do couro *</Label>
                <Select value={form.corCouro || ''} onValueChange={v => set('corCouro', v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{getCoresCouroFiltradas(form.tipoCouro || '').map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {productId === 'chaveiro_carimbo' && (
                <div>
                  <Label>Descrição dos carimbos (até 3) *</Label>
                  <Textarea value={form.descCarimbos || ''} onChange={e => set('descCarimbos', e.target.value)} placeholder="Descreva os carimbos" />
                </div>
              )}
            </>
          )}

          {productId === 'regata' && (
            <>
              <div>
                <Label>Cor *</Label>
                <Select value={form.corRegata || ''} onValueChange={v => set('corRegata', v)}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {['Preto', 'Marrom', 'Bege', 'Azul', 'Rosa', 'Verde'].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Descrição do bordado + cor *</Label>
                <Textarea value={form.descBordadoRegata || ''} onChange={e => set('descBordadoRegata', e.target.value)} placeholder="Descrição do bordado e cor" />
              </div>
            </>
          )}

          {productId === 'regata_pronta_entrega' && (
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
              <p className="font-semibold mb-1">Variação do estoque (não editável)</p>
              <p>Cor do tecido: <span className="font-medium">{form.corTecidoRegata || '—'}</span></p>
              <p>Cor do bordado: <span className="font-medium">{form.corBordadoRegata || '—'}</span></p>
              <p>Desenho do bordado: <span className="font-medium">{form.desenhoBordadoRegata || '—'}</span></p>
            </div>
          )}

          {productId === 'gravata_pronta_entrega' && (
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
              <p className="font-semibold mb-1">Variação do estoque (não editável)</p>
              {((form.gravatas || []) as any[]).length > 0 ? (
                ((form.gravatas || []) as any[]).map((g: any, i: number) => (
                  <p key={i}>
                    {[g?.corTira, g?.tipoMetal, g?.corBrilho].filter(Boolean).join(' + ')} — <span className="font-medium">{parseInt(g?.quantidade) || 1}x</span>
                  </p>
                ))
              ) : (
                <>
                  <p>Cor da tira: <span className="font-medium">{form.corTira || '—'}</span></p>
                  <p>Tipo de metal: <span className="font-medium">{form.tipoMetal || '—'}</span></p>
                  {form.corBrilho && <p>Cor do brilho: <span className="font-medium">{form.corBrilho}</span></p>}
                </>
              )}
            </div>
          )}

          {productId === 'bota_pronta_entrega' && (
            <>
              {botasPE.map((bota, idx) => {
                const bootTotal = calcBootTotal(bota);
                const updateExtraDadosFn = (eIdx: number, newDados: Record<string, any>, recalcPrice = false) => {
                  setBotasPE(prev => prev.map((b, i) => {
                    if (i !== idx) return b;
                    return { ...b, extras: b.extras.map((ex, ei) => {
                      if (ei !== eIdx) return ex;
                      return { ...ex, dados: newDados, preco: recalcPrice ? calcEmbeddedExtraPrice(ex.tipo, newDados) : ex.preco };
                    })};
                  }));
                };
                return (
                <div key={idx} className="space-y-3 p-3 border border-border rounded-lg relative">
                  {botasPE.length > 1 && (
                    <button type="button" onClick={() => setBotasPE(prev => prev.filter((_, i) => i !== idx))} className="absolute top-2 right-2 text-destructive hover:text-destructive/80 transition-colors"><X size={16} /></button>
                  )}
                  <div>
                    <Label>Descrição da bota{botasPE.length > 1 ? ` ${idx + 1}` : ''} *</Label>
                    <Textarea value={bota.descricao} onChange={e => { const val = e.target.value; setBotasPE(prev => prev.map((b, i) => i === idx ? { ...b, descricao: val } : b)); }} placeholder="Nome do produto + tamanho" />
                  </div>
                  <div>
                    <Label>Valor da bota{botasPE.length > 1 ? ` ${idx + 1}` : ''} (R$) *</Label>
                    <Input type="number" min="0" step="0.01" value={bota.valor} onChange={e => { const val = e.target.value; setBotasPE(prev => prev.map((b, i) => i === idx ? { ...b, valor: val } : b)); }} placeholder="Ex: 350,00" />
                  </div>
                  <div>
                    <Label>Quantidade</Label>
                    <Input type="number" value="1" disabled className="bg-muted" />
                  </div>

                  {/* Embedded extras */}
                  {(bota.extras || []).map((extra, eIdx) => (
                    <div key={eIdx} className="ml-4 p-3 border border-dashed border-border rounded-lg space-y-2 relative">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{BOTA_PE_EXTRA_LABEL[extra.tipo] || extra.tipo}</span>
                        <button type="button" onClick={() => setBotasPE(prev => prev.map((b, i) => i === idx ? { ...b, extras: b.extras.filter((_, ei) => ei !== eIdx) } : b))} className="text-destructive hover:text-destructive/80"><X size={14} /></button>
                      </div>
                      {extra.tipo === 'tiras_laterais' && (
                        <div><Label className="text-xs">Cor das tiras *</Label><Input value={extra.dados.corTiras || ''} onChange={e => updateExtraDadosFn(eIdx, { ...extra.dados, corTiras: e.target.value }, true)} placeholder="Ex: Marrom" /></div>
                      )}
                      {extra.tipo === 'carimbo_fogo' && (<>
                        <div><Label className="text-xs">Qtd. carimbos *</Label>
                          <Select value={extra.dados.qtdCarimbos || '1'} onValueChange={v => updateExtraDadosFn(eIdx, { ...extra.dados, qtdCarimbos: v }, true)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>{[1,2,3,4,5,6].map(n => <SelectItem key={n} value={String(n)}>{n} {n >= 4 ? '(+R$ 20)' : ''}</SelectItem>)}</SelectContent>
                          </Select></div>
                        <div><Label className="text-xs">Descrição *</Label><Textarea value={extra.dados.descCarimbos || ''} onChange={e => updateExtraDadosFn(eIdx, { ...extra.dados, descCarimbos: e.target.value })} placeholder="Descreva os carimbos" /></div>
                        <div><Label className="text-xs">Onde aplicado *</Label><Input value={extra.dados.ondeAplicado || ''} onChange={e => updateExtraDadosFn(eIdx, { ...extra.dados, ondeAplicado: e.target.value })} placeholder="Ex: Cano direito" /></div>
                      </>)}
                      {(extra.tipo === 'kit_canivete' || extra.tipo === 'kit_faca') && (<>
                        <div><Label className="text-xs">Tipo de couro *</Label><SearchableSelect options={TIPOS_COURO} value={extra.dados.tipoCouro || ''} onValueChange={v => updateExtraDadosFn(eIdx, { ...extra.dados, tipoCouro: v })} placeholder="Selecione" /></div>
                        <div><Label className="text-xs">Cor do couro *</Label><SearchableSelect options={getCoresCouroFiltradas(extra.dados.tipoCouro || '')} value={extra.dados.corCouro || ''} onValueChange={v => updateExtraDadosFn(eIdx, { ...extra.dados, corCouro: v })} placeholder="Selecione" /></div>
                        <div><Label className="text-xs">Vai o canivete?</Label>
                          <Select value={extra.dados.vaiCanivete || 'Não'} onValueChange={v => updateExtraDadosFn(eIdx, { ...extra.dados, vaiCanivete: v }, true)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Sim">Sim (+R$ {extra.tipo === 'kit_canivete' ? '30' : '35'})</SelectItem>
                              <SelectItem value="Não">Não</SelectItem>
                            </SelectContent>
                          </Select></div>
                      </>)}
                      {extra.tipo === 'adicionar_metais' && (<>
                        <div className="space-y-2"><Label className="text-xs">Tipo do metal *</Label>
                          {[{ label: 'Bola grande (R$ 0,60/un)', value: 'Bola grande' }, { label: 'Strass (R$ 0,60/un)', value: 'Strass' }].map(item => (
                            <div key={item.value} className="flex items-center gap-2">
                              <Checkbox checked={((extra.dados.metaisSelecionados || []) as string[]).includes(item.value)} onCheckedChange={(checked) => {
                                const sel = (extra.dados.metaisSelecionados || []) as string[];
                                updateExtraDadosFn(eIdx, { ...extra.dados, metaisSelecionados: checked ? [...sel, item.value] : sel.filter(s => s !== item.value) }, true);
                              }} /><span className="text-xs">{item.label}</span>
                            </div>
                          ))}
                        </div>
                        {((extra.dados.metaisSelecionados || []) as string[]).includes('Bola grande') && (
                          <div><Label className="text-xs">Qtd. bola grande *</Label><Input type="number" min="1" value={extra.dados.qtdBolaGrande || '1'} onChange={e => updateExtraDadosFn(eIdx, { ...extra.dados, qtdBolaGrande: e.target.value }, true)} /></div>
                        )}
                        {((extra.dados.metaisSelecionados || []) as string[]).includes('Strass') && (
                          <div><Label className="text-xs">Qtd. strass *</Label><Input type="number" min="1" value={extra.dados.qtdStrass || '1'} onChange={e => updateExtraDadosFn(eIdx, { ...extra.dados, qtdStrass: e.target.value }, true)} /></div>
                        )}
                      </>)}
                      <p className="text-xs text-muted-foreground text-right">Valor: R$ {extra.preco.toFixed(2).replace('.', ',')}</p>
                    </div>
                  ))}

                  {/* + Extra button */}
                  <Select value="" onValueChange={v => {
                    const newExtra: BotaPEExtra = { tipo: v, dados: {}, preco: calcEmbeddedExtraPrice(v, {}) };
                    setBotasPE(prev => prev.map((b, i) => i === idx ? { ...b, extras: [...(b.extras || []), newExtra] } : b));
                  }}>
                    <SelectTrigger className="border-dashed"><Plus size={14} className="mr-1" /><span className="text-sm">+ Extra</span></SelectTrigger>
                    <SelectContent>{BOTA_PE_EXTRA_TYPES.map(t => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}</SelectContent>
                  </Select>

                  {(bota.extras || []).length > 0 && (
                    <div className="flex justify-between items-center text-sm font-semibold pt-2 border-t border-border">
                      <span>Valor total da bota{botasPE.length > 1 ? ` ${idx + 1}` : ''}:</span>
                      <span className="text-primary">R$ {bootTotal.toFixed(2).replace('.', ',')}</span>
                    </div>
                  )}
                </div>
                );
              })}
              <Button type="button" variant="outline" className="w-full" onClick={() => setBotasPE(prev => [...prev, emptyBotaPE()])}>
                + 1 bota
              </Button>
            </>
          )}

          {/* Price summary */}
          <div className="pt-4 border-t border-border">
            <div className="flex justify-between items-center text-lg font-bold">
              <span>Valor total:</span>
              <span className="text-primary">R$ {price.toFixed(2).replace('.', ',')}</span>
            </div>
          </div>

          <Button className="w-full" onClick={handleSave} disabled={orderDuplicate}>
            <Save className="mr-2 h-4 w-4" />
            Salvar Alterações
          </Button>
        </div>
      </motion.div>
        {showFotoPanel && (
          <FotoPedidoSidePanel url={fotoUrlAtual} onClose={closeFotoPanel} />
        )}
      </div>
      <JustificativaDialog {...dialogProps} />
    </div>
  );
};

export default EditExtrasPage;
