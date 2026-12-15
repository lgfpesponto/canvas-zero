import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, lastAddOrderErrorMessage } from '@/contexts/AuthContext';
import { useAutoOrderNumero, garantirPrefixo } from '@/hooks/useAutoOrderNumero';
import { codigoExtra } from '@/lib/orderCodigos';
import { useCheckDuplicateOrder, DUPLICATE_MSG } from '@/hooks/useCheckDuplicateOrder';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import SearchableSelect from '@/components/SearchableSelect';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { TIPOS_COURO, CORES_COURO, getCoresCouroFiltradas, TAMANHOS, couroExtraAdicional, MODELOS, getTamanhosForModelo } from '@/lib/orderFieldsConfig';
import { EXTRA_PRODUCTS, GRAVATA_COR_TIRA, GRAVATA_TIPO_METAL, COR_BRILHO_GRAVATA, PALMILHA_FORMATO_BICO, PALMILHA_PRECO_UNITARIO } from '@/lib/extrasConfig';
import { getExtraLeadTime } from '@/lib/orderDeadline';
import { ShoppingCart, Package, Settings, Pencil, Trash2, Check, X, Search, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { maskPhoneBR } from '@/lib/whatsappSend';
import { BotaPEItem, BotaPEExtra, BOTA_PE_EXTRA_TYPES, BOTA_PE_EXTRA_LABEL, calcEmbeddedExtraPrice, calcBootTotal, emptyBotaPE, serializeBota } from '@/lib/botaExtraHelpers';
import { useExtraProdutos } from '@/hooks/useExtraProdutos';
import ExtraProdutoEditPopover from '@/components/extras/ExtraProdutoEditPopover';
import { getExtraOptionsFromDB, getExtraOptionPrice } from '@/lib/extraProductSchema';

interface StockItem {
  id: string;
  cor_tira: string;
  tipo_metal: string;
  quantidade: number;
  cor_brilho?: string;
}

interface RegataStockItem {
  id: string;
  cor_tecido: string;
  cor_bordado: string;
  desenho_bordado: string;
  quantidade: number;
}

const emptyForm = (): Record<string, any> => ({
  numeroPedidoBota: '',
  cliente: '',
  clienteWhatsapp: '',
  corTiras: '',
  qualSola: '',
  trocaGaspea: 'Não',
  modeloMontar: '',
  tamanhoMontar: '',
  tipoCouro: '',
  corCouro: '',
  vaiCanivete: 'Não',
  qtdCarimbos: '1',
  descCarimbos: '',
  ondeAplicado: '',
  tipoRevitalizador: '',
  quantidade: '1',
  corTira: '',
  tipoMetal: '',
  corBridao: '',
  metaisSelecionados: [] as string[],
  qtdStrass: '1',
  qtdBolaGrande: '1',
  corRegata: '',
  descBordadoRegata: '',
  descricaoProduto: '',
  valorManual: '',
  numeroPedidoBotaVinculo: '',
  vinculadoBota: false,
  tamanhoPalmilha: '',
  formatoBicoPalmilha: '',
});

const ExtrasPage = () => {
  const { isLoggedIn, user, addOrder, isAdmin, allProfiles } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data: extraProdutosDB } = useExtraProdutos();
  const isAdminMaster = user?.role === 'admin_master';
  const displayProducts = (extraProdutosDB && extraProdutosDB.length > 0)
    ? extraProdutosDB.map(p => ({ id: p.id, nome: p.nome, descricao: p.descricao ?? '', precoBase: p.preco_base, precoLabel: p.preco_label, _db: p }))
    : EXTRA_PRODUCTS.map(p => ({ ...p, _db: undefined as any }));
  const dbById = new Map((extraProdutosDB || []).map(p => [p.id, p]));
  const getOpts = (productId: string, group: string, fallback: string[]) =>
    getExtraOptionsFromDB(dbById.get(productId)?.variacoes as any, group, fallback);
  const getOptPrice = (productId: string, group: string, nome: string, fallback: number) =>
    getExtraOptionPrice(dbById.get(productId)?.variacoes as any, group, nome, fallback);
  const [openProduct, setOpenProduct] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<Record<string, any>>(emptyForm());
  const [botasPE, setBotasPE] = useState<BotaPEItem[]>([emptyBotaPE()]);
  const { isDuplicate: orderDuplicate } = useCheckDuplicateOrder(form.numeroPedidoBota || '');
  const vendorForAutoNum = isAdmin
    ? (allProfiles.find(p => p.nomeCompleto === (form.vendedorSelecionado || '')) || null)
    : (user ? { nomeUsuario: user.nomeUsuario, pedidoPrefixo: user.pedidoPrefixo, role: user.role } : null);
  // Vendedor comum (papel "vendedor") não preenche cliente/WhatsApp.
  const ocultarCliente = !user?.role || user.role === 'vendedor';
  const { autoNumero, isAuto: numeroIsAuto, prefixo: numeroPrefixo } = useAutoOrderNumero(vendorForAutoNum, codigoExtra(openProduct));
  useEffect(() => { if (numeroIsAuto && autoNumero) setForm(f => ({ ...f, numeroPedidoBota: autoNumero })); }, [numeroIsAuto, autoNumero]);

  // Gravata stock
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [selectedStockId, setSelectedStockId] = useState('');
  const [showStockManager, setShowStockManager] = useState(false);
  const [stockCorTira, setStockCorTira] = useState('');
  const [stockTipoMetal, setStockTipoMetal] = useState('');
  const [stockQtd, setStockQtd] = useState('');
  const [stockCorBrilho, setStockCorBrilho] = useState('');
  const [editingStockId, setEditingStockId] = useState<string | null>(null);
  const [editingStockQtd, setEditingStockQtd] = useState('');
  const [gravataSearch, setGravataSearch] = useState('');
  // Gravata Pronta Entrega: várias variações por pedido → { stockId: quantidade (string) }
  const [gravataQtds, setGravataQtds] = useState<Record<string, string>>({});
  const setGravataQtd = (id: string, v: string, max?: number) => {
    if (v === '') { setGravataQtds(prev => ({ ...prev, [id]: '' })); return; }
    let n = parseInt(v.replace(/\D/g, '')) || 0;
    if (n < 0) n = 0;
    if (typeof max === 'number' && n > max) n = max;
    setGravataQtds(prev => ({ ...prev, [id]: n > 0 ? String(n) : '' }));
  };
  const gravataSelecionadas = () =>
    Object.entries(gravataQtds)
      .map(([id, q]) => ({ item: stockItems.find(s => s.id === id), qtd: parseInt(q) || 0 }))
      .filter(x => x.item && x.qtd > 0) as { item: StockItem; qtd: number }[];

  // Regata stock
  const [regataStockItems, setRegataStockItems] = useState<RegataStockItem[]>([]);
  const [selectedRegataStockId, setSelectedRegataStockId] = useState('');
  const [showRegataStockManager, setShowRegataStockManager] = useState(false);
  const [regataStockCorTecido, setRegataStockCorTecido] = useState('');
  const [regataStockCorBordado, setRegataStockCorBordado] = useState('');
  const [regataStockDesenho, setRegataStockDesenho] = useState('');
  const [regataStockQtd, setRegataStockQtd] = useState('');
  const [editingRegataStockId, setEditingRegataStockId] = useState<string | null>(null);
  const [editingRegataStockQtd, setEditingRegataStockQtd] = useState('');
  const [regataSearch, setRegataSearch] = useState('');

  const fetchStock = useCallback(async () => {
    const { data } = await supabase.from('gravata_stock').select('*');
    if (data) setStockItems(data as StockItem[]);
  }, []);

  const fetchRegataStock = useCallback(async () => {
    const { data } = await (supabase as any).from('regata_stock').select('*');
    if (data) setRegataStockItems(data as RegataStockItem[]);
  }, []);

  useEffect(() => { fetchStock(); fetchRegataStock(); }, [fetchStock, fetchRegataStock]);

  const set = (key: string, value: any) => setForm(prev => ({ ...prev, [key]: value }));

  const openModal = (productId: string) => {
    if (!isLoggedIn) {
      toast({ title: 'Faça login para comprar extras', variant: 'destructive' });
      navigate('/login');
      return;
    }
    setForm(emptyForm());
    setSelectedStockId('');
    setGravataQtds({});
    setSelectedRegataStockId('');
    setBotasPE([emptyBotaPE()]);
    setOpenProduct(productId);
    if (productId === 'gravata_pronta_entrega') fetchStock();
    if (productId === 'regata_pronta_entrega') fetchRegataStock();
  };

  const calcPrice = (productId: string): number => {
    const db = dbById.get(productId);
    const base = db?.preco_base ?? undefined;
    switch (productId) {
      case 'tiras_laterais': return base ?? 15;
      case 'desmanchar': {
        let total = base ?? 65;
        // sola: usa preço da variação se admin cadastrou preço >0; senão fallback hardcoded.
        const solaPreco = getOptPrice(productId, 'qual_sola', form.qualSola, {
          'Preta borracha': 25,
          'De cor borracha': 40,
          'De couro': 60,
        }[form.qualSola] ?? 0);
        total += solaPreco;
        const trocaPreco = form.trocaGaspea === 'Sim'
          ? getOptPrice(productId, 'troca_gaspea', 'Sim', 35)
          : 0;
        total += trocaPreco;
        return total;
      }
      case 'kit_canivete': return (base ?? 30) + (form.vaiCanivete === 'Sim' ? getOptPrice(productId, 'vai_canivete', 'Sim', base ?? 30) : 0);
      case 'kit_faca': return (base ?? 35) + (form.vaiCanivete === 'Sim' ? getOptPrice(productId, 'vai_faca', 'Sim', base ?? 35) : 0);
      case 'carimbo_fogo': {
        const qty = parseInt(form.qtdCarimbos) || 1;
        // Se o admin cadastrou faixas em variacoes.faixas com nome contendo "4", usa aquele preço.
        const faixaNome = qty >= 4 ? '4 ou mais carimbos' : '1 a 3 carimbos';
        return getOptPrice(productId, 'faixas', faixaNome, qty >= 4 ? 40 : 20);
      }
      case 'revitalizador': return (base ?? 10) * (parseInt(form.quantidade) || 1);
      case 'kit_revitalizador': return (base ?? 26) * (parseInt(form.quantidade) || 1);
      case 'gravata_country': return (base ?? 30) * (parseInt(form.quantidade) || 1);
      case 'gravata_pronta_entrega': {
        const unit = base ?? 30;
        const totalQtd = gravataSelecionadas().reduce((s, g) => s + g.qtd, 0);
        return unit * (totalQtd || 1);
      }
      case 'adicionar_metais': {
        let total = 0;
        const sel = form.metaisSelecionados as string[];
        if (sel.includes('Bola grande')) total += getOptPrice(productId, 'itens', 'Bola grande', 0.60) * (parseInt(form.qtdBolaGrande) || 1);
        if (sel.includes('Strass')) total += getOptPrice(productId, 'itens', 'Strass', 0.60) * (parseInt(form.qtdStrass) || 1);
        return total;
      }
      case 'chaveiro_carimbo': return (base ?? 50) + couroExtraAdicional(form.tipoCouro);
      case 'bainha_cartao': return (base ?? 15) + couroExtraAdicional(form.tipoCouro);
      case 'bainha_celular': return (base ?? 50) + couroExtraAdicional(form.tipoCouro);
      case 'regata': return base ?? 50;
      case 'regata_pronta_entrega': return base ?? 50;
      case 'bota_pronta_entrega': return botasPE.reduce((sum, b) => sum + calcBootTotal(b), 0);
      case 'palmilha': return (base ?? PALMILHA_PRECO_UNITARIO) * (parseInt(form.quantidade) || 1);
      default: return 0;
    }
  };


  const handleSubmit = async (productId: string) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const product = EXTRA_PRODUCTS.find(p => p.id === productId)!;

      const isAdminProducao = user?.role === 'admin_producao';
      if (isAdminProducao && (!form.vendedorSelecionado || form.vendedorSelecionado === user?.nomeCompleto)) {
        toast({ title: 'Por favor, selecione um vendedor válido.', variant: 'destructive' });
        return;
      }
      if (!form.numeroPedidoBota.trim()) {
        toast({ title: 'Preencha o Nº do pedido', variant: 'destructive' });
        return;
      }

      if (productId === 'bota_pronta_entrega') {
        for (let i = 0; i < botasPE.length; i++) {
          if (!botasPE[i].descricao.trim()) {
            toast({ title: `Preencha a descrição da bota ${i + 1} (nome + tamanho)`, variant: 'destructive' });
            return;
          }
          if (!botasPE[i].valor || parseFloat(botasPE[i].valor) <= 0) {
            toast({ title: `Preencha o valor da bota ${i + 1}`, variant: 'destructive' });
            return;
          }
        }
      }

      if (productId === 'gravata_pronta_entrega') {
        const sel = gravataSelecionadas();
        if (sel.length === 0) {
          toast({ title: 'Selecione ao menos uma gravata e informe a quantidade', variant: 'destructive' });
          return;
        }
        const semEstoque = sel.find(g => g.qtd > g.item.quantidade);
        if (semEstoque) {
          toast({
            title: `Quantidade acima do disponível: ${semEstoque.item.cor_tira} + ${semEstoque.item.tipo_metal} (${semEstoque.item.quantidade} disponíve${semEstoque.item.quantidade === 1 ? 'l' : 'is'})`,
            variant: 'destructive',
          });
          return;
        }
      }

      if (productId === 'regata_pronta_entrega') {
        if (!selectedRegataStockId) {
          toast({ title: 'Selecione uma variação disponível', variant: 'destructive' });
          return;
        }
        const stockItem = regataStockItems.find(s => s.id === selectedRegataStockId);
        if (!stockItem || stockItem.quantidade <= 0) {
          toast({ title: 'Variação sem estoque disponível', variant: 'destructive' });
          return;
        }
      }

      if (productId === 'carimbo_fogo' && form.vinculadoBota && !(form.numeroPedidoBotaVinculo || '').trim()) {
        toast({ title: 'Informe o nº do pedido da bota vinculada', variant: 'destructive' });
        return;
      }

      if (productId === 'desmanchar') {
        if (!form.modeloMontar) {
          toast({ title: 'Selecione o modelo', variant: 'destructive' });
          return;
        }
        if (!form.tamanhoMontar) {
          toast({ title: 'Selecione qual tamanho vai montar', variant: 'destructive' });
          return;
        }
      }

      if (productId === 'palmilha') {
        if (!form.tamanhoPalmilha) {
          toast({ title: 'Selecione o tamanho', variant: 'destructive' });
          return;
        }
        if (!form.formatoBicoPalmilha) {
          toast({ title: 'Selecione o formato do bico', variant: 'destructive' });
          return;
        }
      }

      const price = calcPrice(productId);

      const PRODUCT_FIELDS: Record<string, string[]> = {
        tiras_laterais: ['corTiras', 'numeroPedidoBotaVinculo'],
        desmanchar: ['qualSola', 'trocaGaspea', 'numeroPedidoBotaVinculo', 'modeloMontar', 'tamanhoMontar'],
        kit_canivete: ['tipoCouro', 'corCouro', 'vaiCanivete', 'numeroPedidoBotaVinculo'],
        kit_faca: ['tipoCouro', 'corCouro', 'vaiCanivete', 'numeroPedidoBotaVinculo'],
        carimbo_fogo: ['qtdCarimbos', 'descCarimbos', 'ondeAplicado', 'numeroPedidoBotaVinculo', 'vinculadoBota'],
        revitalizador: ['tipoRevitalizador', 'quantidade'],
        kit_revitalizador: ['tipoRevitalizador', 'quantidade'],
        gravata_country: ['corTira', 'tipoMetal', 'corBridao', 'quantidade'],
        gravata_pronta_entrega: ['corTira', 'tipoMetal'],
        adicionar_metais: ['metaisSelecionados', 'qtdStrass', 'qtdBolaGrande', 'numeroPedidoBotaVinculo'],
        chaveiro_carimbo: ['tipoCouro', 'corCouro', 'descCarimbos'],
        bainha_cartao: ['tipoCouro', 'corCouro'],
        bainha_celular: ['tipoCouro', 'corCouro'],
        regata: ['corRegata', 'descBordadoRegata'],
        regata_pronta_entrega: [],
        bota_pronta_entrega: [],
        palmilha: ['tamanhoPalmilha', 'formatoBicoPalmilha', 'quantidade'],
      };

      let detalhes: Record<string, any> = {};

      if (productId === 'bota_pronta_entrega') {
        detalhes = {
          botas: botasPE.map(b => serializeBota(b)),
        };
        if (botasPE.length === 1) {
          detalhes.descricaoProduto = botasPE[0].descricao;
          detalhes.valorManual = botasPE[0].valor;
        }
      } else if (productId === 'gravata_pronta_entrega') {
        const sel = gravataSelecionadas();
        detalhes = {
          gravatas: sel.map(g => ({
            corTira: g.item.cor_tira,
            tipoMetal: g.item.tipo_metal,
            ...(g.item.cor_brilho ? { corBrilho: g.item.cor_brilho } : {}),
            quantidade: g.qtd,
          })),
        };
        if (sel.length === 1) {
          detalhes.corTira = sel[0].item.cor_tira;
          detalhes.tipoMetal = sel[0].item.tipo_metal;
          if (sel[0].item.cor_brilho) detalhes.corBrilho = sel[0].item.cor_brilho;
        }
      } else if (productId === 'regata_pronta_entrega') {
        const stockItem = regataStockItems.find(s => s.id === selectedRegataStockId)!;
        detalhes = {
          corTecidoRegata: stockItem.cor_tecido,
          corBordadoRegata: stockItem.cor_bordado,
          desenhoBordadoRegata: stockItem.desenho_bordado,
        };
      } else {
        const relevantKeys = PRODUCT_FIELDS[productId] || [];
        for (const key of relevantKeys) {
          const v = form[key];
          if (v !== undefined && v !== '' && v !== false) detalhes[key] = v;
        }
      }

      const success = await addOrder({
        vendedor: isAdmin ? (form.vendedorSelecionado || user?.nomeCompleto || '') : (user?.nomeCompleto || ''),
        cliente: (form.cliente || '').trim(),
        clienteWhatsapp: (form.clienteWhatsapp || '').trim() || undefined,
        tamanho: '-',
        modelo: `Extra — ${product.nome}`,
        solado: '-',
        formatoBico: '-',
        corVira: '-',
        couroGaspea: '-',
        couroCano: '-',
        couroTaloneira: '-',
        bordadoCano: '-',
        bordadoGaspea: '-',
        bordadoTaloneira: '-',
        personalizacaoNome: '-',
        personalizacaoBordado: '-',
        corLinha: '-',
        corBorrachinha: '-',
        trisce: '-',
        tiras: '-',
        metais: '-',
        acessorios: '-',
        desenvolvimento: '-',
        sobMedida: false,
        observacao: '',
        quantidade: productId === 'gravata_pronta_entrega'
          ? (gravataSelecionadas().reduce((s, g) => s + g.qtd, 0) || 1)
          : ['revitalizador', 'kit_revitalizador', 'palmilha', 'gravata_country'].includes(productId)
            ? (parseInt(form.quantidade) || 1)
            : 1,
        // Modelo v2: preco já é o TOTAL FINAL (calcPrice retorna total cheio incl. quantidade).
        preco: price,
        precoMigradoV2: true,
        temLaser: false,
        fotos: [],
        tipoExtra: productId,
        extraDetalhes: detalhes,
        numeroPedidoBota: form.numeroPedidoBota.trim(),
        numeroPedido: form.numeroPedidoBota.trim(),
      });

      if (success) {
        if (productId === 'gravata_pronta_entrega') {
          for (const g of gravataSelecionadas()) {
            await (supabase as any).rpc('decrement_stock_qty', { stock_id: g.item.id, qtd: g.qtd });
          }
          setGravataQtds({});
          fetchStock();
        }
        if (productId === 'regata_pronta_entrega') {
          await (supabase as any).rpc('decrement_regata_stock', { stock_id: selectedRegataStockId });
          fetchRegataStock();
        }
        const numeroSalvo = form.numeroPedidoBota.trim() || '(novo)';
        setOpenProduct(null);
        setForm(emptyForm());
        setBotasPE([emptyBotaPE()]);
        setSelectedStockId('');
        setSelectedRegataStockId('');
        toast({ title: `${product.nome} ${numeroSalvo} lançado em Meus Pedidos!` });
      } else {
        toast({ title: lastAddOrderErrorMessage(), variant: 'destructive' });
      }
    } catch (err) {
      console.error('handleSubmit error:', err);
      toast({ title: 'Erro inesperado ao salvar o pedido.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveStock = async () => {
    if (!stockCorTira || !stockTipoMetal || !stockQtd || parseInt(stockQtd) <= 0) {
      toast({ title: 'Preencha todos os campos do estoque', variant: 'destructive' });
      return;
    }
    const needsBrilho = stockTipoMetal === 'Bridão Flor' || stockTipoMetal === 'Bridão Estrela';
    if (needsBrilho && !stockCorBrilho) {
      toast({ title: 'Selecione a cor do brilho', variant: 'destructive' });
      return;
    }
    const qty = parseInt(stockQtd);
    const corBrilhoVal = needsBrilho ? stockCorBrilho : null;
    // Check if combination exists
    const existing = stockItems.find(s => s.cor_tira === stockCorTira && s.tipo_metal === stockTipoMetal && (s.cor_brilho || null) === corBrilhoVal);
    if (existing) {
      const { error } = await supabase.from('gravata_stock').update({ quantidade: existing.quantidade + qty }).eq('id', existing.id);
      if (error) {
        toast({ title: 'Erro ao atualizar estoque', description: error.message, variant: 'destructive' });
        return;
      }
    } else {
      const { error } = await supabase.from('gravata_stock').insert({ cor_tira: stockCorTira, tipo_metal: stockTipoMetal, quantidade: qty, cor_brilho: corBrilhoVal } as any);
      if (error) {
        toast({ title: 'Erro ao criar estoque', description: error.message, variant: 'destructive' });
        return;
      }
    }
    setStockCorTira('');
    setStockTipoMetal('');
    setStockQtd('');
    setStockCorBrilho('');
    await fetchStock();
    toast({ title: 'Estoque atualizado com sucesso!' });
  };

  const handleSaveRegataStock = async () => {
    const cap = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const corTecido = cap(regataStockCorTecido);
    const corBordado = cap(regataStockCorBordado);
    const desenho = cap(regataStockDesenho);
    const qty = parseInt(regataStockQtd) || 0;
    if (!corTecido || !corBordado || !desenho || qty <= 0) {
      toast({ title: 'Preencha todos os campos do estoque', variant: 'destructive' });
      return;
    }
    const existing = regataStockItems.find(s =>
      s.cor_tecido === corTecido && (s.cor_bordado || '') === corBordado && s.desenho_bordado === desenho
    );
    if (existing) {
      const { error } = await (supabase as any).from('regata_stock').update({ quantidade: existing.quantidade + qty }).eq('id', existing.id);
      if (error) { toast({ title: 'Erro ao atualizar estoque', description: error.message, variant: 'destructive' }); return; }
    } else {
      const { error } = await (supabase as any).from('regata_stock').insert({ cor_tecido: corTecido, cor_bordado: corBordado, desenho_bordado: desenho, quantidade: qty });
      if (error) { toast({ title: 'Erro ao criar estoque', description: error.message, variant: 'destructive' }); return; }
    }
    setRegataStockCorTecido('');
    setRegataStockCorBordado('');
    setRegataStockDesenho('');
    setRegataStockQtd('');
    await fetchRegataStock();
    toast({ title: 'Estoque atualizado com sucesso!' });
  };

  const renderForm = (productId: string) => {
    const price = calcPrice(productId);

    return (
      <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
        {/* Vendedor — ADM only */}
        {isAdmin && (
          <div>
            <Label>Vendedor</Label>
            <Select value={form.vendedorSelecionado || (user?.nomeUsuario?.toLowerCase() === 'fernanda' ? '' : (user?.nomeCompleto || ''))} onValueChange={v => set('vendedorSelecionado', v)}>
              <SelectTrigger><SelectValue placeholder="Selecione vendedor" /></SelectTrigger>
              <SelectContent>
                {allProfiles.filter(p => !(user?.nomeUsuario?.toLowerCase() === 'fernanda' && p.nomeUsuario?.toLowerCase() === 'fernanda')).map(p => <SelectItem key={p.id} value={p.nomeCompleto}>{p.nomeCompleto}</SelectItem>)}
                <SelectItem value="Estoque">Estoque</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        {/* Número do pedido — obrigatório em TODOS */}
        <div>
          <Label>{productId === 'bota_pronta_entrega' ? 'Nº do pedido (mesmo do site) *' : 'Nº do pedido *'}</Label>
          <Input value={form.numeroPedidoBota} onChange={e => set('numeroPedidoBota', numeroIsAuto ? garantirPrefixo(e.target.value, numeroPrefixo) : e.target.value)} placeholder="Ex: 7E-20240001" className={orderDuplicate ? 'border-destructive' : ''} />
          {orderDuplicate && <p className="text-xs text-destructive mt-1">{DUPLICATE_MSG}</p>}
        </div>
        {/* Número do pedido da bota — opcional, para produtos específicos */}
        {['tiras_laterais', 'desmanchar', 'kit_faca', 'kit_canivete', 'carimbo_fogo', 'adicionar_metais'].includes(productId) && (
          <div>
            <Label>Número do pedido da bota (opcional)</Label>
            <Input value={form.numeroPedidoBotaVinculo || ''} onChange={e => set('numeroPedidoBotaVinculo', e.target.value)} placeholder="Ex: 7E-20240010" />
          </div>
        )}
        {/* Cliente — opcional (oculto para vendedor comum) */}
        <div>
          <Label>Cliente</Label>
          <Input value={form.cliente || ''} onChange={e => set('cliente', e.target.value)} placeholder="Nome do cliente (opcional)" />
        </div>
        {!ocultarCliente && (
          <>
            <div>
              <Label>WhatsApp do Cliente <span className="text-xs font-normal text-muted-foreground">(opcional, para enviar link de rastreio)</span></Label>
              <Input
                type="tel"
                value={form.clienteWhatsapp || ''}
                onChange={e => set('clienteWhatsapp', maskPhoneBR(e.target.value))}
                placeholder="(XX) XXXXX-XXXX"
              />
            </div>
          </>
        )}

        {/* Product-specific fields */}
        {productId === 'tiras_laterais' && (
          <div>
            <Label>Cor das tiras *</Label>
            <Input value={form.corTiras} onChange={e => set('corTiras', e.target.value)} placeholder="Ex: Marrom" />
          </div>
        )}

        {productId === 'desmanchar' && (
          <>
            <div>
              <Label>Qual sola *</Label>
              <Select value={form.qualSola} onValueChange={v => set('qualSola', v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Preta borracha">Preta borracha (+R$ {getOptPrice(productId, 'qual_sola', 'Preta borracha', 25)})</SelectItem>
                  <SelectItem value="De cor borracha">De cor borracha (+R$ {getOptPrice(productId, 'qual_sola', 'De cor borracha', 40)})</SelectItem>
                  <SelectItem value="De couro">De couro (+R$ {getOptPrice(productId, 'qual_sola', 'De couro', 60)})</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Troca de gáspea/taloneira *</Label>
              <Select value={form.trocaGaspea} onValueChange={v => set('trocaGaspea', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Sim">Sim (+R$ {getOptPrice(productId, 'troca_gaspea', 'Sim', 35)})</SelectItem>
                  <SelectItem value="Não">Não</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Modelo *</Label>
              <Select value={form.modeloMontar || ''} onValueChange={v => { set('modeloMontar', v); if (form.tamanhoMontar && !getTamanhosForModelo(v).includes(form.tamanhoMontar)) set('tamanhoMontar', ''); }}>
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
          </>
        )}

        {(productId === 'kit_canivete' || productId === 'kit_faca') && (
          <>
            <div>
              <Label>Tipo de couro *</Label>
              <SearchableSelect options={TIPOS_COURO} value={form.tipoCouro} onValueChange={v => { set('tipoCouro', v); if (form.corCouro && !getCoresCouroFiltradas(v).includes(form.corCouro)) set('corCouro', ''); }} placeholder="Selecione" />
            </div>
            <div>
              <Label>Cor do couro *</Label>
              <SearchableSelect options={getCoresCouroFiltradas(form.tipoCouro)} value={form.corCouro} onValueChange={v => set('corCouro', v)} placeholder="Selecione" />
            </div>
            <div>
              <Label>Vai o canivete?</Label>
              <Select value={form.vaiCanivete} onValueChange={v => set('vaiCanivete', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Sim">Sim (+R$ {getOptPrice(productId, productId === 'kit_canivete' ? 'vai_canivete' : 'vai_faca', 'Sim', productId === 'kit_canivete' ? 30 : 35)})</SelectItem>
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
              <Select value={form.qtdCarimbos} onValueChange={v => set('qtdCarimbos', v)}>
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
              <Textarea value={form.descCarimbos} onChange={e => set('descCarimbos', e.target.value)} placeholder="Descreva os carimbos" />
            </div>
            <div>
              <Label>Onde será aplicado *</Label>
              <Input value={form.ondeAplicado} onChange={e => set('ondeAplicado', e.target.value)} placeholder="Ex: Cano direito" />
            </div>
            <div className="flex items-center gap-2 pt-2">
              <Checkbox
                checked={!!form.vinculadoBota}
                onCheckedChange={(c) => set('vinculadoBota', !!c)}
                id="vinculadoBotaCarimbo"
              />
              <Label htmlFor="vinculadoBotaCarimbo" className="cursor-pointer text-sm">
                Vai com bota por encomenda? (prazo conta a partir da bota chegar em Revisão)
              </Label>
            </div>
            {form.vinculadoBota && (
              <div>
                <Label>Nº do pedido da bota vinculada *</Label>
                <Input value={form.numeroPedidoBotaVinculo || ''} onChange={e => set('numeroPedidoBotaVinculo', e.target.value)} placeholder="Ex: 7E-20240010" />
              </div>
            )}
          </>
        )}

        {productId === 'revitalizador' && (
          <>
            <div>
              <Label>Tipo *</Label>
              <Select value={form.tipoRevitalizador} onValueChange={v => set('tipoRevitalizador', v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Creme">Creme</SelectItem>
                  <SelectItem value="Spray">Spray</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Quantidade *</Label>
              <Input type="number" min="1" value={form.quantidade} onChange={e => set('quantidade', e.target.value)} />
            </div>
          </>
        )}

        {productId === 'kit_revitalizador' && (
          <>
            <div>
              <Label>Tipo *</Label>
              <Select value={form.tipoRevitalizador} onValueChange={v => set('tipoRevitalizador', v)}>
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
              <Input type="number" min="1" value={form.quantidade} onChange={e => set('quantidade', e.target.value)} />
            </div>
          </>
        )}

        {productId === 'palmilha' && (
          <>
            <div>
              <Label>Tamanho *</Label>
              <SearchableSelect options={TAMANHOS} value={form.tamanhoPalmilha} onValueChange={v => set('tamanhoPalmilha', v)} placeholder="Selecione o tamanho" />
            </div>
            <div>
              <Label>Formato do bico *</Label>
              <SearchableSelect options={getOpts('palmilha','formato_bico',PALMILHA_FORMATO_BICO)} value={form.formatoBicoPalmilha} onValueChange={v => set('formatoBicoPalmilha', v)} placeholder="Selecione" />
            </div>
            <div>
              <Label>Quantidade *</Label>
              <Input type="number" min="1" value={form.quantidade} onChange={e => set('quantidade', e.target.value)} />
            </div>
          </>
        )}


        {productId === 'gravata_country' && (
          <>
            <div>
              <Label>Cor da tira *</Label>
              <SearchableSelect options={getOpts('gravata_country','cor_tira',GRAVATA_COR_TIRA)} value={form.corTira} onValueChange={v => set('corTira', v)} placeholder="Selecione" />
            </div>
            <div>
              <Label>Tipo de metal *</Label>
              <SearchableSelect options={getOpts('gravata_country','tipo_metal',GRAVATA_TIPO_METAL)} value={form.tipoMetal} onValueChange={v => { set('tipoMetal', v); if (!v.startsWith('Bridão')) set('corBridao', ''); }} placeholder="Selecione" />
            </div>
            {form.tipoMetal?.startsWith('Bridão') && (
              <div>
                <Label>Cor do bridão *</Label>
                <SearchableSelect options={['Cristal', 'Rosa', 'Azul', 'Preto']} value={form.corBridao} onValueChange={v => set('corBridao', v)} placeholder="Selecione" />
              </div>
            )}
            <div>
              <Label>Quantidade *</Label>
              <Input
                type="number"
                min="1"
                value={form.quantidade ?? '1'}
                onChange={e => set('quantidade', e.target.value)}
              />
            </div>
          </>
        )}

        {productId === 'gravata_pronta_entrega' && (
          <>
            {(() => {
              const available = stockItems.filter(s => s.quantidade > 0);
              const searchLower = gravataSearch.toLowerCase();
              const filtered = gravataSearch
                ? available.filter(s => `${s.cor_tira} ${s.tipo_metal} ${s.cor_brilho || ''}`.toLowerCase().includes(searchLower))
                : available;
              if (available.length === 0) {
                return <p className="text-sm text-muted-foreground">Nenhuma variação com estoque disponível.</p>;
              }
              const totalSel = gravataSelecionadas().reduce((s, g) => s + g.qtd, 0);
              return (
                <div>
                  <Label>Selecione as gravatas e a quantidade *</Label>
                  <div className="relative mt-1 mb-2">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={gravataSearch}
                      onChange={e => setGravataSearch(e.target.value)}
                      placeholder="Pesquisar gravata..."
                      className="pl-8 h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    {filtered.map(item => {
                      const qtdStr = gravataQtds[item.id] ?? '';
                      const qtd = parseInt(qtdStr) || 0;
                      const nome = `${item.cor_tira} + ${item.tipo_metal}${item.cor_brilho ? ` + ${item.cor_brilho}` : ''}`;
                      return (
                        <div key={item.id} className={`flex items-center gap-2 rounded-lg border p-3 ${qtd > 0 ? 'border-primary bg-primary/5' : 'border-border'}`}>
                          <span className="flex-1 text-sm">
                            {nome} <span className="text-muted-foreground">({item.quantidade} disponíve{item.quantidade === 1 ? 'l' : 'is'})</span>
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setGravataQtd(item.id, String(Math.max(0, qtd - 1)), item.quantidade)}
                              className="h-8 w-8 rounded-md border border-border text-sm disabled:opacity-40"
                              disabled={qtd <= 0}
                            >
                              −
                            </button>
                            <Input
                              type="number"
                              inputMode="numeric"
                              min="0"
                              max={item.quantidade}
                              value={qtdStr}
                              onChange={e => setGravataQtd(item.id, e.target.value, item.quantidade)}
                              onWheel={e => (e.target as HTMLInputElement).blur()}
                              placeholder="Qtd"
                              className="h-8 w-16 text-center"
                            />
                            <button
                              type="button"
                              onClick={() => setGravataQtd(item.id, String(qtd + 1), item.quantidade)}
                              className="h-8 w-8 rounded-md border border-border text-sm disabled:opacity-40"
                              disabled={qtd >= item.quantidade}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {filtered.length === 0 && <p className="text-sm text-muted-foreground">Nenhum resultado para "{gravataSearch}".</p>}
                  </div>
                  {totalSel > 0 && (
                    <div className="mt-3 rounded-lg border border-border bg-muted/30 p-3">
                      <p className="mb-2 text-sm font-semibold">Pedido montado</p>
                      <div className="space-y-1">
                        {gravataSelecionadas().map((g, i) => (
                          <div key={g.item.id} className="flex items-center gap-2 text-sm">
                            <span className="flex-1">
                              Gravata {i + 1} — {g.item.cor_tira} + {g.item.tipo_metal}{g.item.cor_brilho ? ` + ${g.item.cor_brilho}` : ''} — quantidade {g.qtd}
                            </span>
                            <button
                              type="button"
                              onClick={() => setGravataQtd(g.item.id, '')}
                              className="text-xs text-destructive hover:underline"
                            >
                              remover
                            </button>
                          </div>
                        ))}
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">Total: {totalSel} gravata{totalSel === 1 ? '' : 's'}</p>
                    </div>
                  )}
                </div>
              );
            })()}
          </>
        )}

        {productId === 'regata_pronta_entrega' && (
          <>
            {(() => {
              const available = regataStockItems.filter(s => s.quantidade > 0);
              const filtered = regataSearch
                ? available.filter(s => `${s.cor_tecido} ${s.cor_bordado || ''} ${s.desenho_bordado}`.toLowerCase().includes(regataSearch.toLowerCase()))
                : available;
              if (available.length === 0) {
                return <p className="text-sm text-muted-foreground">Nenhuma variação com estoque disponível.</p>;
              }
              return (
                <div>
                  <Label>Selecione a variação *</Label>
                  <div className="relative mt-1 mb-2">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input value={regataSearch} onChange={e => setRegataSearch(e.target.value)} placeholder="Pesquisar regata..." className="pl-8 h-8 text-xs" />
                  </div>
                  <RadioGroup value={selectedRegataStockId} onValueChange={setSelectedRegataStockId} className="space-y-2">
                    {filtered.map(item => (
                      <div key={item.id} className="flex items-center space-x-2 rounded-lg border border-border p-3">
                        <RadioGroupItem value={item.id} id={`regata-${item.id}`} />
                        <Label htmlFor={`regata-${item.id}`} className="flex-1 cursor-pointer font-normal">
                          {[item.cor_tecido, item.cor_bordado, item.desenho_bordado].filter(Boolean).join(' + ')} <span className="text-muted-foreground">({item.quantidade} disponíve{item.quantidade === 1 ? 'l' : 'is'})</span>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              );
            })()}
          </>
        )}

        {productId === 'adicionar_metais' && (
          <>
            <div className="space-y-2">
              <Label>Tipo do metal (multi seleção) *</Label>
              {(() => {
                const dbItems = dbById.get('adicionar_metais')?.variacoes?.itens as { nome: string; preco: number }[] | undefined;
                const items = (dbItems && dbItems.length > 0)
                  ? dbItems.map(it => ({ value: it.nome, label: `${it.nome} (R$ ${(Number(it.preco) || 0).toFixed(2).replace('.', ',')}/un)` }))
                  : [{ label: 'Bola grande (R$ 0,60/un)', value: 'Bola grande' }, { label: 'Strass (R$ 0,60/un)', value: 'Strass' }];
                return items.map(item => (
                  <div key={item.value} className="flex items-center gap-2">
                    <Checkbox
                      checked={(form.metaisSelecionados as string[]).includes(item.value)}
                      onCheckedChange={(checked) => {
                        const sel = form.metaisSelecionados as string[];
                        set('metaisSelecionados', checked ? [...sel, item.value] : sel.filter(s => s !== item.value));
                      }}
                    />
                    <span className="text-sm">{item.label}</span>
                  </div>
                ));
              })()}
            </div>
            {(form.metaisSelecionados as string[]).includes('Bola grande') && (
              <div>
                <Label>Quantidade de bola grande *</Label>
                <Input type="number" min="1" value={form.qtdBolaGrande} onChange={e => set('qtdBolaGrande', e.target.value)} />
              </div>
            )}
            {(form.metaisSelecionados as string[]).includes('Strass') && (
              <div>
                <Label>Quantidade de strass *</Label>
                <Input type="number" min="1" value={form.qtdStrass} onChange={e => set('qtdStrass', e.target.value)} />
              </div>
            )}
          </>
        )}

        {(productId === 'chaveiro_carimbo' || productId === 'bainha_cartao' || productId === 'bainha_celular') && (
          <>
            <div>
              <Label>Tipo de couro *</Label>
              <SearchableSelect options={TIPOS_COURO} value={form.tipoCouro} onValueChange={v => { set('tipoCouro', v); if (form.corCouro && !getCoresCouroFiltradas(v).includes(form.corCouro)) set('corCouro', ''); }} placeholder="Selecione" />
            </div>
            <div>
              <Label>Cor do couro *</Label>
              <SearchableSelect options={getCoresCouroFiltradas(form.tipoCouro)} value={form.corCouro} onValueChange={v => set('corCouro', v)} placeholder="Selecione" />
            </div>
            {productId === 'chaveiro_carimbo' && (
              <div>
                <Label>Descrição dos carimbos (até 3) *</Label>
                <Textarea value={form.descCarimbos} onChange={e => set('descCarimbos', e.target.value)} placeholder="Descreva os carimbos" />
              </div>
            )}
          </>
        )}

        {productId === 'regata' && (
          <>
            <div>
              <Label>Cor *</Label>
              <SearchableSelect options={['Preto', 'Marrom', 'Bege', 'Azul', 'Rosa', 'Verde']} value={form.corRegata} onValueChange={v => set('corRegata', v)} placeholder="Selecione" />
            </div>
            <div>
              <Label>Descrição do bordado + cor *</Label>
              <Textarea value={form.descBordadoRegata} onChange={e => set('descBordadoRegata', e.target.value)} placeholder="Descrição do bordado e cor" />
            </div>
          </>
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
                            <SelectItem value="Sim">Sim (+R$ {getOptPrice(extra.tipo, extra.tipo === 'kit_canivete' ? 'vai_canivete' : 'vai_faca', 'Sim', extra.tipo === 'kit_canivete' ? 30 : 35)})</SelectItem>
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
            <Button type="button" variant="outline" className="w-full" onClick={() => setBotasPE(prev => [...prev, emptyBotaPE()])}
            >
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
          {productId === 'bota_pronta_entrega' && (
            <div className="flex justify-between items-center text-sm text-muted-foreground mt-1">
              <span>Quantidade total:</span>
              <span>{botasPE.length}</span>
            </div>
          )}
        </div>

        <Button className="w-full" onClick={() => handleSubmit(productId)} disabled={orderDuplicate || submitting}>
          <ShoppingCart className="mr-2 h-4 w-4" />
          {submitting ? 'Salvando...' : 'Finalizar Pedido'}
        </Button>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-display font-bold text-foreground">EXTRAS</h1>
          <p className="text-muted-foreground mt-2">Produtos e serviços adicionais</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {displayProducts.map(product => (
            <Card key={product.id} className="flex flex-col justify-between hover:shadow-lg transition-shadow">
              <CardContent className="pt-6 flex flex-col h-full">
                <div className="flex items-center gap-3 mb-3">
                  <div className="bg-primary/10 p-2 rounded-lg">
                    <Package className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="font-semibold text-foreground flex-1">{product.nome}</h3>
                  {isAdminMaster && product._db && (
                    <ExtraProdutoEditPopover produto={product._db} />
                  )}
                </div>
                {(() => {
                  const lt = getExtraLeadTime(product.id);
                  const txt = lt <= 1 ? 'Pronta entrega (1 dia útil)' : `Prazo: ${lt} dias úteis`;
                  return <p className="text-sm text-muted-foreground mb-2 flex-1">{txt}</p>;
                })()}
                <p className="text-sm font-bold text-primary mb-4">{product.precoLabel}</p>
                <div className="space-y-2">
                  <Button onClick={() => openModal(product.id)} className="w-full">
                    <ShoppingCart className="mr-2 h-4 w-4" />
                    Comprar
                  </Button>
                  {product.id === 'gravata_pronta_entrega' && isAdmin && (
                    <Button variant="outline" className="w-full" onClick={() => { fetchStock(); setShowStockManager(true); }}>
                      <Settings className="mr-2 h-4 w-4" />
                      Organizar estoque
                    </Button>
                  )}
                  {product.id === 'regata_pronta_entrega' && isAdmin && (
                    <Button variant="outline" className="w-full" onClick={() => { fetchRegataStock(); setShowRegataStockManager(true); }}>
                      <Settings className="mr-2 h-4 w-4" />
                      Organizar estoque
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Product modals */}
      {displayProducts.map(product => (
        <Dialog key={product.id} open={openProduct === product.id} onOpenChange={open => !open && setOpenProduct(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{product.nome}</DialogTitle>
            </DialogHeader>
            {openProduct === product.id && renderForm(product.id)}
          </DialogContent>
        </Dialog>
      ))}

      {/* Stock Manager Dialog */}
      <Dialog open={showStockManager} onOpenChange={setShowStockManager}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Organizar Estoque — Gravata Pronta Entrega</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
            {/* Current stock */}
            {stockItems.length > 0 && (
              <div>
                <Label className="text-base font-semibold">Estoque atual</Label>
                <div className="mt-2 space-y-1">
                  {stockItems.map(item => {
                    const isEditing = editingStockId === item.id;
                    return (
                      <div key={item.id} className="flex justify-between items-center rounded-lg border border-border p-2 text-sm gap-2">
                        <span className="flex-1">{item.cor_tira} + {item.tipo_metal}{item.cor_brilho ? ` + ${item.cor_brilho}` : ''}</span>
                        {isEditing ? (
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              min="0"
                              className="w-20 h-8"
                              value={editingStockQtd}
                              onChange={e => setEditingStockQtd(e.target.value)}
                            />
                            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={async () => {
                              await supabase.from('gravata_stock').update({ quantidade: parseInt(editingStockQtd) || 0 }).eq('id', item.id);
                              setEditingStockId(null);
                              fetchStock();
                            }}>
                              <Check className="h-4 w-4 text-green-600" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => setEditingStockId(null)}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span className="font-bold">{item.quantidade} un</span>
                            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => { setEditingStockId(item.id); setEditingStockQtd(String(item.quantidade)); }}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive" onClick={async () => {
                              await supabase.from('gravata_stock').delete().eq('id', item.id);
                              fetchStock();
                            }}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {stockItems.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma variação cadastrada.</p>
            )}

            {/* Add stock form */}
            <div className="pt-4 border-t border-border space-y-3">
              <Label className="text-base font-semibold">Adicionar ao estoque</Label>
              <div>
                <Label>Cor da tira *</Label>
                <select value={stockCorTira} onChange={e => setStockCorTira(e.target.value)} className="w-full bg-muted rounded-lg px-3 py-2.5 text-sm border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none">
                  <option value="">Selecione</option>
                  {GRAVATA_COR_TIRA.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <Label>Tipo de metal *</Label>
                <select value={stockTipoMetal} onChange={e => { const v = e.target.value; setStockTipoMetal(v); if (v !== 'Bridão Flor' && v !== 'Bridão Estrela') setStockCorBrilho(''); }} className="w-full bg-muted rounded-lg px-3 py-2.5 text-sm border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none">
                  <option value="">Selecione</option>
                  {GRAVATA_TIPO_METAL.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              {(stockTipoMetal === 'Bridão Flor' || stockTipoMetal === 'Bridão Estrela') && (
                <div>
                  <Label>Cor do brilho *</Label>
                  <select value={stockCorBrilho} onChange={e => setStockCorBrilho(e.target.value)} className="w-full bg-muted rounded-lg px-3 py-2.5 text-sm border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none">
                    <option value="">Selecione</option>
                    {COR_BRILHO_GRAVATA.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              )}
              <div>
                <Label>Quantidade *</Label>
                <Input type="number" min="1" value={stockQtd} onChange={e => setStockQtd(e.target.value)} placeholder="Ex: 5" />
              </div>
              <Button className="w-full" onClick={handleSaveStock}>
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Regata Stock Manager Dialog */}
      <Dialog open={showRegataStockManager} onOpenChange={setShowRegataStockManager}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Organizar Estoque — Regata Pronta Entrega</DialogTitle>
          </DialogHeader>
          {(() => {
            const distinct = (key: 'cor_tecido' | 'cor_bordado' | 'desenho_bordado') =>
              Array.from(new Set(regataStockItems.map(s => (s as any)[key]).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b, 'pt-BR'));
            const corTecidoOpts = distinct('cor_tecido');
            const corBordadoOpts = distinct('cor_bordado');
            const desenhoOpts = distinct('desenho_bordado');
            return (
              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                {regataStockItems.length > 0 && (
                  <div>
                    <Label className="text-base font-semibold">Estoque atual</Label>
                    <div className="mt-2 space-y-1">
                      {regataStockItems.map(item => {
                        const isEditing = editingRegataStockId === item.id;
                        const labelStr = [item.cor_tecido, item.cor_bordado, item.desenho_bordado].filter(Boolean).join(' + ');
                        return (
                          <div key={item.id} className="flex justify-between items-center rounded-lg border border-border p-2 text-sm gap-2">
                            <span className="flex-1">{labelStr}</span>
                            {isEditing ? (
                              <div className="flex items-center gap-1">
                                <Input type="number" min="0" className="w-20 h-8" value={editingRegataStockQtd} onChange={e => setEditingRegataStockQtd(e.target.value)} />
                                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={async () => {
                                  await (supabase as any).from('regata_stock').update({ quantidade: parseInt(editingRegataStockQtd) || 0 }).eq('id', item.id);
                                  setEditingRegataStockId(null);
                                  fetchRegataStock();
                                }}><Check className="h-4 w-4 text-green-600" /></Button>
                                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => setEditingRegataStockId(null)}><X className="h-4 w-4" /></Button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1">
                                <span className="font-bold">{item.quantidade} un</span>
                                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => { setEditingRegataStockId(item.id); setEditingRegataStockQtd(String(item.quantidade)); }}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive" onClick={async () => {
                                  await (supabase as any).from('regata_stock').delete().eq('id', item.id);
                                  fetchRegataStock();
                                }}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {regataStockItems.length === 0 && (
                  <p className="text-sm text-muted-foreground">Nenhuma variação cadastrada.</p>
                )}

                <div className="pt-4 border-t border-border space-y-3">
                  <Label className="text-base font-semibold">Adicionar ao estoque</Label>
                  <p className="text-xs text-muted-foreground">Selecione uma variação existente ou clique em "+ Adicionar nova" para cadastrar uma nova. Novas variações ficam disponíveis para os próximos cadastros.</p>
                  {([
                    { label: 'Cor do tecido', value: regataStockCorTecido, set: setRegataStockCorTecido, opts: corTecidoOpts, ph: 'Ex: Marrom' },
                    { label: 'Cor do bordado', value: regataStockCorBordado, set: setRegataStockCorBordado, opts: corBordadoOpts, ph: 'Ex: Branco' },
                    { label: 'Desenho do bordado', value: regataStockDesenho, set: setRegataStockDesenho, opts: desenhoOpts, ph: 'Ex: Cruz' },
                  ] as const).map(({ label, value, set: setter, opts, ph }) => {
                    const isNew = value === '__new__' || (value !== '' && !opts.includes(value));
                    return (
                      <div key={label}>
                        <Label>{label} *</Label>
                        {isNew ? (
                          <div className="flex gap-2">
                            <Input value={value === '__new__' ? '' : value} onChange={e => setter(e.target.value)} placeholder={ph} autoFocus />
                            <Button type="button" variant="ghost" size="sm" onClick={() => setter('')}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <select value={value} onChange={e => setter(e.target.value === '__new__' ? '__new__' : e.target.value)} className="w-full bg-muted rounded-lg px-3 py-2.5 text-sm border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none">
                            <option value="">Selecione</option>
                            {opts.map(o => <option key={o} value={o}>{o}</option>)}
                            <option value="__new__">+ Adicionar nova</option>
                          </select>
                        )}
                      </div>
                    );
                  })}
                  <div>
                    <Label>Quantidade *</Label>
                    <Input type="number" min="1" value={regataStockQtd} onChange={e => setRegataStockQtd(e.target.value)} placeholder="Ex: 5" />
                  </div>
                  <Button className="w-full" onClick={handleSaveRegataStock}>Salvar</Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ExtrasPage;
