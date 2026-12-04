import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { TrocaDevolucaoBanner } from '@/components/fiscal/TrocaDevolucaoBanner';
import { useAuth, formatBrasiliaDate, formatBrasiliaTime, lastAddOrderErrorMessage } from '@/contexts/AuthContext';
import { useAutoOrderNumero, garantirPrefixo } from '@/hooks/useAutoOrderNumero';
import { PrazoProducaoBox } from '@/components/ficha-edit/PrazoProducaoBox';
import { useCheckDuplicateOrder, DUPLICATE_MSG } from '@/hooks/useCheckDuplicateOrder';
import { useNavigate, useLocation } from 'react-router-dom';
import CalcEmitter, { type CalcData } from '@/components/calculadora/CalcEmitter';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { saveDraft, deleteDraft, Draft } from '@/lib/drafts';
import { supabase } from '@/integrations/supabase/client';
import { fichaEstoqueParaFormulario, normalizarNomeEstoque, raizSkuEstoque, skuReposicao, type ProdutoReposicao } from '@/lib/estoqueGrade';
import { buscarReposicaoEstoque } from '@/lib/estoqueReposicao';
import { Link2, X, Eye, Image as ImageIcon, Plus, List, Trash2, Grid3X3, Search, Pencil, Check, Send, Inbox, Eraser, Keyboard } from 'lucide-react';
import { FotoPedidoSidePanel } from '@/components/FotoPedidoSidePanel';
import { TemplateHeaderFields } from '@/components/template/TemplateHeaderFields';
import { isHttpUrl } from '@/lib/driveUrl';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { useTemplateManagement } from '@/hooks/useTemplateManagement';
import { TemplatesDialog } from '@/components/template/TemplatesDialog';
import { useTemplatesValidity } from '@/hooks/useTemplateValidity';
import { focusNextFrom, abrirSelectNativo } from '@/lib/fichaNav';
import { useFichaKeyboardNav } from '@/hooks/useFichaKeyboardNav';
import { sugerirCorLinha, sugerirCorBorrachinha, sugerirCorVivo, ordenarComSugestao, ehSugerida, SEGUNDA_SUGESTAO_VIVO, sugerirViesPontaCano } from '@/lib/corSugestoes';
import FichaAtalhosLista from '@/components/ficha/FichaAtalhosPanel';
import FichaCategoriaMenu from '@/components/ficha/FichaCategoriaMenu';

function TemplatesDialogWithValidity(props: React.ComponentProps<typeof TemplatesDialog> & { tipo: 'bota' | 'cinto' }) {
  const validityById = useTemplatesValidity(props.templates as any, props.tipo);
  return <TemplatesDialog {...props} validityById={validityById} />;
}
import GradeEstoque, { GradeItem } from '@/components/GradeEstoque';
import SearchableSelect from '@/components/SearchableSelect';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCustomOptions } from '@/hooks/useCustomOptions';
import { maskPhoneBR } from '@/lib/whatsappSend';
import { useFichaVariacoesLookup } from '@/hooks/useFichaVariacoesLookup';
import { useDynamicFieldFilter } from '@/hooks/useDynamicFieldFilter';

import { FichaEditProvider } from '@/contexts/FichaEditContext';
import FichaEditToggle from '@/components/ficha-edit/FichaEditToggle';
import FichaEditBar from '@/components/ficha-edit/FichaEditBar';
import FichaFieldControls from '@/components/ficha-edit/FichaFieldControls';
import VariacaoFotoIcon from '@/components/ficha/VariacaoFotoIcon';
import { InlineVariacaoOlhos } from '@/components/ficha/InlineVariacaoOlhos';
import { extractVariationName } from '@/lib/variationLabels';
import VariacaoExpandirDialog from '@/components/ficha/VariacaoExpandirDialog';

import {
  MODELOS, TAMANHOS, GENEROS, ACESSORIOS, TIPOS_COURO, CORES_COURO, COURO_PRECOS, getCoresCouroFiltradas,
  BORDADOS_CANO, BORDADOS_GASPEA, BORDADOS_TALONEIRA, LASER_OPTIONS, LASER_CANO_PRECO, LASER_GASPEA_PRECO, LASER_TALONEIRA_PRECO,
  GLITTER_CANO_PRECO, GLITTER_GASPEA_PRECO, GLITTER_TALONEIRA_PRECO,
  COR_GLITTER, COR_LINHA, COR_BORRACHINHA,
  COR_VIVO, DESENVOLVIMENTO, AREA_METAL, TIPO_METAL, COR_METAL,
  STRASS_PRECO, BOLA_GRANDE_PRECO, CRUZ_METAL_PRECO, BRIDAO_METAL_PRECO, CAVALO_METAL_PRECO,
  FRANJA_PRECO, CORRENTE_PRECO, SOLADO, COR_SOLA, COR_VIRA,
  CARIMBO, SOB_MEDIDA_PRECO, NOME_BORDADO_PRECO, ESTAMPA_PRECO,
  PINTURA_PRECO, TRICE_PRECO, TIRAS_PRECO, COSTURA_ATRAS_PRECO, FORMATO_BICO,
  getModelosForTamanho,
  getSoladosForModelo, getBicosForModeloSolado, getCorSolaOptions, getCorViraOptions, getForma,
  HIDE_PESPONTO_EXTRAS, getCorSolaPrecoContextual,
} from '@/lib/orderFieldsConfig';
import { getDynamicUnitPrice } from '@/lib/dynamicUnitPrice';

/* ───── helpers ───── */
const cls = {
  label: 'block text-sm font-semibold mb-1',
  select: 'w-full bg-muted rounded-lg px-4 py-2.5 text-sm border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none appearance-none',
  input: 'w-full bg-muted rounded-lg px-4 py-2.5 text-sm border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none',
  inputSmall: 'bg-muted rounded-lg px-3 py-2 text-sm border border-border focus:border-primary outline-none',
  checkItem: 'flex items-center gap-2 text-sm',
};

const Section = ({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) => (
  <div className="space-y-3 scroll-mt-24" id={id}>
    <h3 className="bg-primary text-primary-foreground text-center font-display font-bold text-lg uppercase tracking-wide py-2 rounded-sm">{title}</h3>
    {children}
  </div>
);

/** Lookup de fotos das variações — preenchido pela página a cada render. */
const fotoLookupHolder: { fn?: (label: string) => string | null | undefined } = {};

/** Campo de seleção da ficha (componente estável para não perder o foco). */
const SelectField = ({ label, value, onChange, options, required: req, suggested, sugerida, navSkip }: {
  label: string; value: string; onChange: (v: string) => void;
  options: string[] | { label: string; preco: number }[];
  required?: boolean; suggested?: boolean; sugerida?: string | null; navSkip?: boolean;
}) => (
  <div>
    <label className={cls.label + ' inline-flex items-center flex-wrap gap-1'}>
      <span>{label}{req && <span className="text-destructive ml-0.5">*</span>}</span>
      <FichaFieldControls labelText={label} defaultTipo="selecao" />
      {(suggested || (sugerida && ehSugerida(value, sugerida))) && (
        <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px] font-normal">Sugerido</Badge>
      )}
    </label>
    <SearchableSelect
      options={options}
      value={value}
      onValueChange={onChange}
      placeholder="Selecione..."
      fotoLookup={fotoLookupHolder.fn}
      autoOpenOnFocus
      advanceOnSelect
      sugerida={sugerida}
      navSkip={navSkip}
    />
  </div>
);

/** Campo de cor texto obrigatório que espelha o valor entre as partes da mesma categoria. */
const CorEspelhadaInput = ({ label, value, onChange, sugerido }: {
  label: string; value: string; onChange: (v: string) => void; sugerido?: boolean;
}) => (
  <div>
    <label className={cls.label + ' inline-flex items-center flex-wrap gap-1'}>
      <span>{label}<span className="text-destructive ml-0.5">*</span></span>
      {sugerido && value && (
        <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px] font-normal">Sugerido</Badge>
      )}
    </label>
    <input type="text" value={value} onChange={e => onChange(e.target.value)} className={cls.input} placeholder="Cor..." />
  </div>
);




const ToggleField = ({
  label, value, onChange, textValue, onTextChange, textPlaceholder, required: req,
}: {
  label: string; value: boolean; onChange: (v: boolean) => void;
  textValue?: string; onTextChange?: (v: string) => void; textPlaceholder?: string;
  required?: boolean;
}) => {
  const selectRef = useRef<HTMLSelectElement | null>(null);
  const abertoRef = useRef(false);

  const onKeyDown = (e: React.KeyboardEvent<HTMLSelectElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    // Seta para o lado: com "Tem" selecionado, vai direto para a descrição.
    if (e.key === 'ArrowRight') {
      const desc = selectRef.current?.parentElement?.querySelector<HTMLInputElement>('input[data-toggle-desc="true"]');
      if (value && desc) {
        e.preventDefault();
        e.stopPropagation();
        abertoRef.current = false;
        desc.focus();
        desc.select();
      }
      return;
    }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    const el = selectRef.current;
    if (!abertoRef.current) {
      // Primeiro Enter: abre as opções.
      abertoRef.current = true;
      abrirSelectNativo(el);
      return;
    }
    abertoRef.current = false;
    // Segundo Enter: confirma. "Tem" com descrição → vai para a descrição.
    const desc = el?.parentElement?.querySelector<HTMLInputElement>('input[data-toggle-desc="true"]');
    if (value && desc) { desc.focus(); desc.select(); return; }
    if (el) focusNextFrom(el);
  };

  return (
    <div className="flex flex-wrap items-center gap-3" data-ficha-toggle="true">
      <span className="text-sm font-semibold min-w-[120px] inline-flex items-center">
        {label}:
        <FichaFieldControls labelText={label} defaultTipo="checkbox" />
      </span>
      <select
        ref={selectRef}
        value={value ? 'tem' : 'nao'}
        data-ficha-filled="false"
        onChange={e => onChange(e.target.value === 'tem')}
        onBlur={() => { abertoRef.current = false; }}
        onKeyDown={onKeyDown}
        className={cls.inputSmall + ' w-28'}
      >
        <option value="nao">Não tem</option>
        <option value="tem">Tem</option>
      </select>
      {value && textValue !== undefined && onTextChange && (
        <input type="text" data-toggle-desc="true" value={textValue} onChange={e => onTextChange(e.target.value)} placeholder={(textPlaceholder || 'Descreva...') + (req ? ' (obrigatório)' : '')} className={cls.inputSmall + ' flex-1 min-w-[180px]' + (req && !textValue.trim() ? ' border-destructive' : '')} />
      )}
    </div>
  );
};


const MultiSelect = ({
  label, items, selected, onChange,
}: {
  label: string;
  items: { label: string; preco: number; foto_url?: string | null }[];
  selected: string[];
  onChange: (v: string[]) => void;
}) => {
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(false);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const hasSearch = label.toLowerCase().includes('bordado') || label.toLowerCase().includes('laser');
  const filtered = search
    ? items.filter(i => i.label.toLowerCase().includes(search.toLowerCase()))
    : items;
  const firstVariadoIdx = filtered.findIndex(i => i.label.startsWith('Bordado Variado'));

  const toggle = (l: string, checked: boolean) => {
    if (checked) onChange([...selected, l]);
    else onChange(selected.filter(s => s !== l));
  };

  /** Foco "roving" nas opções: Enter marca, setas movem, Tab/clique fora segue. */
  const opcoesEls = () => Array.from(gridRef.current?.querySelectorAll<HTMLElement>('[data-ms-opt="true"]') || []);
  const focarOpcao = (idx: number) => {
    const els = opcoesEls();
    if (els.length === 0) return false;
    const i = Math.max(0, Math.min(els.length - 1, idx));
    els[i].focus();
    return true;
  };
  const onOptionKeyDown = (e: React.KeyboardEvent<HTMLElement>, idx: number, itemLabel: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      toggle(itemLabel, !selected.includes(itemLabel));
      return;
    }
    if (['ArrowRight', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      const els = opcoesEls();
      if (idx >= els.length - 1) focusNextFrom(gridRef.current);
      else focarOpcao(idx + 1);
      return;
    }
    if (['ArrowLeft', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      if (idx === 0 && hasSearch) searchRef.current?.focus();
      else focarOpcao(idx - 1);
    }
  };


  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <label className={cls.label + ' mb-0 flex items-center gap-2'}>
          {label}
          {selected.length > 0 && (
            <span className="inline-flex items-center justify-center rounded-full bg-primary/15 text-primary text-[10px] font-bold px-2 py-0.5">
              {selected.length} selecionado{selected.length > 1 ? 's' : ''}
            </span>
          )}
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[11px] text-destructive hover:underline"
              title="Desmarcar todos"
            >
              limpar
            </button>
          )}
          <FichaFieldControls labelText={label} defaultTipo="multipla" />
        </label>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="ml-auto text-[11px] text-primary hover:underline"
          title="expandir visualização com fotos"
        >
          expandir
        </button>
      </div>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-1.5">
          {selected.map(name => (
            <button
              key={name}
              type="button"
              onClick={() => toggle(name, false)}
              className="inline-flex items-center gap-1 bg-background border border-border rounded-full px-2 py-0.5 text-[11px] hover:bg-destructive/10 hover:border-destructive/40 transition-colors"
              title="Remover"
            >
              <span className="truncate max-w-[160px]">{name}</span>
              <X className="h-3 w-3 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}
      {hasSearch && (
        <div className="relative mb-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={searchRef}
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            data-ficha-enter-manual="true"
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === 'ArrowDown') {
                e.preventDefault();
                e.stopPropagation();
                focarOpcao(0);
              } else if (e.key.toLowerCase() === 'x' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                e.stopPropagation();
                setExpanded(true);
              }
            }}
            placeholder={label.toLowerCase().includes('bordado') ? 'Pesquisar bordado...' : 'Pesquisar...'}
            className={cls.input + ' pl-8 !py-1.5 text-xs'}
          />
        </div>
      )}

      <div
        ref={gridRef}
        data-ficha-nav-skip="true"
        data-ficha-nav={hasSearch ? undefined : 'true'}
        tabIndex={hasSearch ? -1 : 0}
        onFocus={e => { if (!hasSearch && e.target === gridRef.current) focarOpcao(0); }}
        className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-52 overflow-y-auto border border-border rounded-lg p-3 bg-muted/50 outline-none"
      >
        {filtered.map((item, idx) => (
          <React.Fragment key={item.label}>
            {hasSearch && idx === firstVariadoIdx && firstVariadoIdx > 0 && (
              <div className="col-span-full text-xs font-bold text-muted-foreground uppercase tracking-wider border-t border-border pt-2 mt-1 mb-1">Bordados Variados</div>
            )}
            <label
              data-ms-opt="true"
              tabIndex={-1}
              onKeyDown={e => onOptionKeyDown(e, idx, item.label)}
              className={cls.checkItem + ' rounded px-1 outline-none focus:ring-2 focus:ring-primary/60'}
            >
              <input type="checkbox" tabIndex={-1} checked={selected.includes(item.label)} onChange={e => toggle(item.label, e.target.checked)} className="accent-primary w-4 h-4" />
              <span>
                {item.label} {item.preco > 0 && <span className="text-muted-foreground text-xs">(R${item.preco})</span>}
              </span>
              <VariacaoFotoIcon fotoUrl={item.foto_url} nome={item.label} />
            </label>
          </React.Fragment>
        ))}
      </div>

      <VariacaoExpandirDialog
        open={expanded}
        onOpenChange={setExpanded}
        title={label}
        items={items}
        selected={selected}
        onToggle={toggle}
        onClearAll={() => onChange([])}
        onConfirm={() => {
          setTimeout(() => focusNextFrom(searchRef.current ?? gridRef.current), 0);
        }}
      />
    </div>
  );
};


/* ───── main component ───── */
export interface OrderPageProps {
  /** Modo embarcado (dentro de Dialog do fluxo Bagy). Pula tela de login/seleção de produto e omite chrome. */
  embedded?: boolean;
  /** Override do route state — usado pelo BagyFichaDialog. */
  bagyPrefillOverride?: {
    templateId: string; numero: string; cliente?: string; whatsapp?: string;
    tamanho?: string; fotoUrl?: string | null; bagyPedidoId: string; bagyItemId: string;
    bagyOrderId: string; quantidade?: number;
  } | null;
  /** Quando true, abre o espelho automaticamente assim que o prefill é aplicado. */
  autoShowMirror?: boolean;
  /** Callback após salvar com sucesso (substitui resetForm + toast no modo embarcado). */
  onBagySaved?: () => void;
  /** Callback ao cancelar (clicar X). */
  onBagyCancel?: () => void;
  /** Texto extra mostrado no botão "OK — Finalizar" (ex: "(3/5)"). */
  finalizeBadge?: string;
  /** Override do comprarModelo (usado ao embarcar a página em /modelos). */
  comprarModeloOverride?: {
    templateId: string;
    overrides?: {
      numeroPedido?: string;
      cliente?: string; clienteWhatsapp?: string; tamanho?: string;
      vendedor?: string; observacao?: string;
      sobMedida?: boolean; sobMedidaDesc?: string;
      gradeItems?: { tamanho: string; quantidade: number; sku?: string }[];
    };
  } | null;
  /** Callback após salvar com sucesso o pedido do fluxo Comprar embarcado. */
  onComprarSaved?: () => void;
  /** Callback quando o usuário clica EDITAR no espelho durante o fluxo Comprar embarcado. */
  onComprarEditar?: () => void;
  /** Modo calculadora de precificação: sem salvar, só emite preço/seleções. */
  calcMode?: boolean;
  onCalcChange?: (d: CalcData) => void;
}

const OrderPage = ({ embedded, bagyPrefillOverride, autoShowMirror, onBagySaved, onBagyCancel, finalizeBadge, comprarModeloOverride, onComprarSaved, onComprarEditar, calcMode, onCalcChange }: OrderPageProps = {}) => {
  const { isLoggedIn, user, addOrder, addOrderBatch, isAdmin, allProfiles, loading: authLoading } = useAuth();
  const { getByCategoria } = useCustomOptions();
  const { items: fichaItems, findFichaPrice, findFichaPriceContextual, getByCustomCategory, findFotoByName, loading: fichaLoading } = useFichaVariacoesLookup();
  const { getFilteredOptions } = useDynamicFieldFilter();

  /** Normaliza texto (sem acento, minúsculo, trim). */
  const _norm = (s: string) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

  /** Mescla lista base (string[] ou {label,preco}[]) com variações vindas de
   * `ficha_variacoes` cujo `ficha_campos.slug` == fieldSlug. Variações do banco
   * que tenham `relacionamento` são filtradas conforme `selections`; sem
   * relacionamento aparecem sempre. Novas variações criadas pelo editor de
   * ficha ficam imediatamente disponíveis nos selects. */
  const mergeFieldOptions = useCallback(<T extends string | { label: string; preco: number }>(
    fieldSlug: string,
    base: T[],
    selections: Record<string, string> = {},
  ): T[] => {
    const baseIsObj = base.length > 0 && typeof (base as any)[0] === 'object';
    const baseLabels = new Set((base as any[]).map(b => _norm(typeof b === 'string' ? b : b.label)));
    const extras = fichaItems.filter(v => {
      if (v.categoria_slug !== fieldSlug) return false;
      if (baseLabels.has(_norm(v.nome))) return false;
      const rel = v.relacionamento || {};
      const relEntries = Object.entries(rel).filter(([, arr]) => Array.isArray(arr) && arr.length > 0);
      if (relEntries.length === 0) return true;
      return relEntries.every(([slug, allowed]) => {
        const sel = selections[slug];
        return !!sel && (allowed as string[]).some(a => _norm(a) === _norm(sel));
      });
    });
    const mapped = extras.map(v => (baseIsObj ? { label: v.nome, preco: v.preco_adicional } : v.nome)) as T[];
    return [...base, ...mapped];
  }, [fichaItems]);

  /** Cores de couro para uma parte: mescla a lista hardcoded (com regras de
   * exclusividade) com variações cadastradas em `cor_couro_<parte>`,
   * respeitando `relacionamento` (ex.: só aparece com determinado tipo de couro). */
  const getDynCoresCouro = useCallback((tipoCouro: string, campoCouroSlug: string, campoCorSlug: string): string[] => {
    const base = getCoresCouroFiltradas(tipoCouro);
    const selections: Record<string, string> = tipoCouro ? { [campoCouroSlug]: tipoCouro } : {};
    return mergeFieldOptions(campoCorSlug, base, selections);
  }, [mergeFieldOptions]);
  const [showGrade, setShowGrade] = useState(false);
  const [gradeItems, setGradeItems] = useState<GradeItem[]>([]);
  const navigate = useNavigate();
  const location = useLocation();
  const locState = location.state as {
    draft?: Draft;
    templateData?: Record<string, string>;
    productChoice?: string;
    bagyPrefill?: { templateId: string; numero: string; cliente?: string; whatsapp?: string; tamanho?: string; fotoUrl?: string | null; bagyPedidoId: string; bagyItemId: string; bagyOrderId: string; quantidade?: number };
    comprarModelo?: {
      templateId: string;
      overrides?: {
        numeroPedido?: string;
        cliente?: string; clienteWhatsapp?: string; tamanho?: string;
        vendedor?: string; observacao?: string;
        sobMedida?: boolean; sobMedidaDesc?: string;
        gradeItems?: { tamanho: string; quantidade: number; sku?: string }[];
      };
    };
  } | null;
  const bagyPrefill = bagyPrefillOverride ?? locState?.bagyPrefill ?? null;
  const bagyPrefillRef = useRef(bagyPrefill);
  const comprarModelo = comprarModeloOverride ?? locState?.comprarModelo ?? null;
  const [comprarMode] = useState<boolean>(!!comprarModelo);
  const draftState = locState?.draft;
  const templateInit = locState?.templateData;
  const draftId_init = draftState?.id || '';
  const [draftId, setDraftId] = useState(draftId_init);
  const [productChoice, setProductChoice] = useState<'bota' | null>(() => {
    if (calcMode || draftState || comprarModelo || templateInit) return 'bota';
    if (locState?.productChoice === 'bota') return 'bota';
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search);
      if (q.get('tipo') === 'bota') return 'bota';
    }
    return null;
  });
  const [mode, setMode] = useState<'order' | 'template'>('order');
  const tmpl = useTemplateManagement();
  // Modelo rascunho aplicado (nome + sku base + grade) — gravado no pedido ao salvar.
  const appliedTemplateRef = useRef<{ nome: string; sku?: string | null; tamanhosSkus?: { tamanho: string; sku: string }[] } | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  // Abre painel automaticamente ao entrar em template com foto preenchida (edição de modelo)
  useEffect(() => {
    if (mode === 'template' && isHttpUrl(tmpl.templateFotoUrl)) setMostrarFotoPainel(true);
  }, [mode, tmpl.templateFotoUrl]);
  // Restore draft or template form data
  const df = templateInit || draftState?.form || {};

  /* form state */
  const isAdminProducao = user?.role === 'admin_producao';
  const isVendedorComum = !isAdmin && user?.role !== 'bordado' && user?.role !== 'montagem';
  const [vendedorSelecionado, setVendedorSelecionado] = useState(isAdminProducao ? '' : (user?.nomeCompleto || ''));
  const [numeroPedido, setNumeroPedido] = useState(draftState?.numeroPedido || '');
  const { isDuplicate: orderDuplicate } = useCheckDuplicateOrder(numeroPedido);
  // Vendedor comum (papel "vendedor") não preenche cliente/WhatsApp.
  const ocultarCliente = !user?.role || user.role === 'vendedor';

  // Auto-preenchimento do número (vendedor com prefixo, exceto estoque/juliana/site)
  const vendorForAutoNum = isAdmin
    ? (allProfiles.find(p => p.nomeCompleto === vendedorSelecionado) || null)
    : (user ? { nomeUsuario: user.nomeUsuario, pedidoPrefixo: user.pedidoPrefixo, role: user.role } : null);
  const { autoNumero, isAuto: numeroIsAuto, prefixo: numeroPrefixo } = useAutoOrderNumero(vendorForAutoNum);
  useEffect(() => {
    if (numeroIsAuto && autoNumero) setNumeroPedido(autoNumero);
  }, [numeroIsAuto, autoNumero]);
  const [cliente, setCliente] = useState(draftState?.cliente || df.cliente || '');
  const [clienteWhatsapp, setClienteWhatsapp] = useState<string>(df.clienteWhatsapp || '');
  const [nomeProdutoEstoque, setNomeProdutoEstoque] = useState<string>(df.nomeProdutoEstoque || '');
  // Match contra estoque existente (mesmo nome → SKU sugerido reutilizado)
  const [matchedExistingSku, setMatchedExistingSku] = useState<{ sku: string; nome: string } | null>(null);
  const [reposicaoProdutos, setReposicaoProdutos] = useState<ProdutoReposicao[]>([]);
  const [reposicaoConfirmada, setReposicaoConfirmada] = useState(false);
  const [reposicaoPopup, setReposicaoPopup] = useState(false);
  const [reposicaoLoading, setReposicaoLoading] = useState(false);
  const [reposicaoErro, setReposicaoErro] = useState(false);
  const nomeEstoqueRef = useRef<HTMLInputElement | null>(null);
  const reposicaoAtiva = vendedorSelecionado === 'Estoque' && mode === 'order' && reposicaoConfirmada;
  const [tamanho, setTamanho] = useState(df.tamanho || '');
  const [genero, setGenero] = useState(df.genero || '');
  const [modelo, setModelo] = useState(df.modelo || '');
  const [sobMedida, setSobMedida] = useState(draftState?.sobMedida || false);
  const [sobMedidaDesc, setSobMedidaDesc] = useState(df.sobMedidaDesc || '');
  const [acessorios, setAcessorios] = useState<string[]>(df.acessorios ? df.acessorios.split('||') : []);

  // couros
  const [tipoCouroCano, setTipoCouroCano] = useState(df.tipoCouroCano || '');
  const [corCouroCano, setCorCouroCano] = useState(df.corCouroCano || '');
  const [tipoCouroGaspea, setTipoCouroGaspea] = useState(df.tipoCouroGaspea || '');
  const [corCouroGaspea, setCorCouroGaspea] = useState(df.corCouroGaspea || '');
  const [tipoCouroTaloneira, setTipoCouroTaloneira] = useState(df.tipoCouroTaloneira || '');
  const [corCouroTaloneira, setCorCouroTaloneira] = useState(df.corCouroTaloneira || '');
  // Flags visuais "Sugerido" quando o campo foi auto-preenchido por propagação.
  type CouroSug = { tipoCano?: boolean; tipoGaspea?: boolean; tipoTaloneira?: boolean; corCano?: boolean; corGaspea?: boolean; corTaloneira?: boolean };
  const [couroSug, setCouroSug] = useState<CouroSug>({});
  /** Flags "sugestão" das cores espelhadas dentro de bordado/laser/recorte. */
  const [corSug, setCorSug] = useState<Record<string, boolean>>({});
  /** Última cor informada em cada categoria (bordado/laser/recorte) para sugerir nas próximas partes. */
  const [ultimaCorGrupo, setUltimaCorGrupo] = useState<Record<string, string>>({});

  // desenvolvimento LEGACY (pedidos antigos com Bordado/Laser/Estampa como valor único)
  const [desenvolvimento, setDesenvolvimento] = useState(df.desenvolvimento || '');
  // desenvolvimento NOVO: 3 categorias independentes com descrição opcional
  const [desenvBordado, setDesenvBordado] = useState(df.desenvBordado === 'true');
  const [desenvBordadoDesc, setDesenvBordadoDesc] = useState(df.desenvBordadoDesc || '');
  const [desenvLaser, setDesenvLaser] = useState(df.desenvLaser === 'true');
  const [desenvLaserDesc, setDesenvLaserDesc] = useState(df.desenvLaserDesc || '');
  const [desenvEstampa, setDesenvEstampa] = useState(df.desenvEstampa === 'true');
  const [desenvEstampaDesc, setDesenvEstampaDesc] = useState(df.desenvEstampaDesc || '');

  // bordados
  const [bordadoCano, setBordadoCano] = useState<string[]>(df.bordadoCano ? df.bordadoCano.split('||') : []);
  const [corBordadoCano, setCorBordadoCano] = useState(df.corBordadoCano || '');
  const [bordadoGaspea, setBordadoGaspea] = useState<string[]>(df.bordadoGaspea ? df.bordadoGaspea.split('||') : []);
  const [corBordadoGaspea, setCorBordadoGaspea] = useState(df.corBordadoGaspea || '');
  const [bordadoTaloneira, setBordadoTaloneira] = useState<string[]>(df.bordadoTaloneira ? df.bordadoTaloneira.split('||') : []);
  const [corBordadoTaloneira, setCorBordadoTaloneira] = useState(df.corBordadoTaloneira || '');

  // bordado variado descriptions
  const [bordadoVariadoDescCano, setBordadoVariadoDescCano] = useState(df.bordadoVariadoDescCano || '');
  const [bordadoVariadoDescGaspea, setBordadoVariadoDescGaspea] = useState(df.bordadoVariadoDescGaspea || '');
  const [bordadoVariadoDescTaloneira, setBordadoVariadoDescTaloneira] = useState(df.bordadoVariadoDescTaloneira || '');

  // nome bordado
  const [nomeBordado, setNomeBordado] = useState(df.nomeBordado === 'true');
  const [nomeBordadoDesc, setNomeBordadoDesc] = useState(df.nomeBordadoDesc || '');

  // laser split by part
  const [laserCano, setLaserCano] = useState<string[]>(df.laserCano ? df.laserCano.split('||') : []);
  const [corGlitterCano, setCorGlitterCano] = useState(df.corGlitterCano || '');
  const [laserGaspea, setLaserGaspea] = useState<string[]>(df.laserGaspea ? df.laserGaspea.split('||') : []);
  const [corGlitterGaspea, setCorGlitterGaspea] = useState(df.corGlitterGaspea || '');
  const [laserTaloneira, setLaserTaloneira] = useState<string[]>(df.laserTaloneira ? df.laserTaloneira.split('||') : []);
  const [corGlitterTaloneira, setCorGlitterTaloneira] = useState(df.corGlitterTaloneira || '');
  const [corBordadoLaserCano, setCorBordadoLaserCano] = useState(df.corBordadoLaserCano || '');
  const [corBordadoLaserGaspea, setCorBordadoLaserGaspea] = useState(df.corBordadoLaserGaspea || '');
  const [corBordadoLaserTaloneira, setCorBordadoLaserTaloneira] = useState(df.corBordadoLaserTaloneira || '');

  // pintura (inside laser section)
  const [pintura, setPintura] = useState(df.pintura === 'true');
  const [pinturaDesc, setPinturaDesc] = useState(df.pinturaDesc || '');

  // estampa (repositioned before pesponto)
  const [estampa, setEstampa] = useState(df.estampa === 'true');
  const [estampaDesc, setEstampaDesc] = useState(df.estampaDesc || '');

  // pesponto
  const [corLinha, setCorLinha] = useState(df.corLinha || '');
  const [corBorrachinha, setCorBorrachinha] = useState(df.corBorrachinha || '');
  const [corVivo, setCorVivo] = useState(df.corVivo || '');
  const [viesPontaCano, setViesPontaCano] = useState(df.viesPontaCano || '');
  const viesOptions = useMemo(() => fichaItems.filter(v => v.categoria_slug === 'vies_ponta_cano').map(v => v.nome), [fichaItems]);
  const vivoOptions = useMemo(() => fichaLoading ? COR_VIVO : fichaItems.filter(v => v.categoria_slug === 'cor_vivo').map(v => v.nome), [fichaItems, fichaLoading]);

  // metais
  const [areaMetal, setAreaMetal] = useState(df.areaMetal || '');
  const [tipoMetal, setTipoMetal] = useState<string[]>(df.tipoMetal ? df.tipoMetal.split('||').filter((x: string) => !x.startsWith('Bola Grande')) : []);
  const [corMetal, setCorMetal] = useState(df.corMetal || '');
  const [strass, setStrass] = useState(df.strass === 'true');
  const [strassQtd, setStrassQtd] = useState(Number(df.strassQtd) || 0);
  const [bolaGrande, setBolaGrande] = useState(df.bolaGrande === 'true' || (df.tipoMetal || '').includes('Bola Grande'));
  const [bolaGrandeQtd, setBolaGrandeQtd] = useState(() => {
    if (df.bolaGrandeQtd) return Number(df.bolaGrandeQtd) || 0;
    const m = (df.tipoMetal || '').match(/Bola Grande:(\d+)/);
    return m ? Number(m[1]) : 0;
  });
  const [cruzMetal, setCruzMetal] = useState(df.cruzMetal === 'true');
  const [cruzMetalQtd, setCruzMetalQtd] = useState(Number(df.cruzMetalQtd) || 0);
  const [bridaoMetal, setBridaoMetal] = useState(df.bridaoMetal === 'true');
  const [bridaoMetalQtd, setBridaoMetalQtd] = useState(Number(df.bridaoMetalQtd) || 0);
  const [cavaloMetal, setCavaloMetal] = useState(df.cavaloMetal === 'true');
  const [cavaloMetalQtd, setCavaloMetalQtd] = useState(Number(df.cavaloMetalQtd) || 0);

  // Área do Metal comanda Tipo/Cor: "Não tem" limpa; Metade/Inteira já marca Rebite.
  useEffect(() => {
    if (!areaMetal || areaMetal === 'Não tem') {
      setTipoMetal(prev => (prev.length ? [] : prev));
      setCorMetal(prev => (prev ? '' : prev));
      return;
    }
    setTipoMetal(prev => (prev.length ? prev : ['Rebite']));
  }, [areaMetal]);

  // extras (tiras + tricê)
  const [trice, setTrice] = useState(df.trice === 'true');
  const [triceDesc, setTriceDesc] = useState(df.triceDesc || '');
  const [tiras, setTiras] = useState(df.tiras === 'true');
  const [tirasDesc, setTirasDesc] = useState(df.tirasDesc || '');
  const [franja, setFranja] = useState(df.franja === 'true');
  const [franjaCouro, setFranjaCouro] = useState(df.franjaCouro || '');
  const [franjaCor, setFranjaCor] = useState(df.franjaCor || '');
  const [corrente, setCorrente] = useState(df.corrente === 'true');
  const [correnteCor, setCorrenteCor] = useState(df.correnteCor || '');

  // solados
  const [solado, setSolado] = useState(df.solado || '');
  const [formatoBico, setFormatoBico] = useState(df.formatoBico || '');
  const [corSola, setCorSola] = useState(df.corSola || '');
  const [corVira, setCorVira] = useState(df.corVira || '');
  const [costuraAtras, setCosturaAtras] = useState(df.costuraAtras === 'true');

  // carimbo
  const [carimbo, setCarimbo] = useState(df.carimbo || '');
  const [carimboDesc, setCarimboDesc] = useState(df.carimboDesc || '');

  // adicional
  const [adicionalDesc, setAdicionalDesc] = useState(df.adicionalDesc || '');
  const [adicionalValor, setAdicionalValor] = useState(Number(df.adicionalValor) || 0);

  const [observacao, setObservacao] = useState(df.observacao || '');
  const [fotoUrl, setFotoUrl] = useState(draftState?.fotos?.[0] || '');
  // Nem a aplicação de um modelo rascunho pode substituir a foto oficial de uma reposição.
  useEffect(() => {
    if (reposicaoAtiva && reposicaoProdutos[0]) setFotoUrl(reposicaoProdutos[0].foto_url || '');
  }, [reposicaoAtiva, reposicaoProdutos, fotoUrl]);
  const [mostrarFotoPainel, setMostrarFotoPainel] = useState(false);
  const [showMirror, setShowMirror] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [estoquePronto, setEstoquePronto] = useState(false);
  const [estoqueJaCriado, setEstoqueJaCriado] = useState(false);

  const [laserOutroCanoText, setLaserOutroCanoText] = useState(df.laserOutroCanoText || '');
  const [laserOutroGaspeaText, setLaserOutroGaspeaText] = useState(df.laserOutroGaspeaText || '');
  const [laserOutroTaloneiraText, setLaserOutroTaloneiraText] = useState(df.laserOutroTaloneiraText || '');

  // recortes (na seção Laser e Recortes — preço configurável via admin)
  const [recorteCano, setRecorteCano] = useState(df.recorteCano || '');
  const [corRecorteCano, setCorRecorteCano] = useState(df.corRecorteCano || '');
  const [recorteGaspea, setRecorteGaspea] = useState(df.recorteGaspea || '');
  const [corRecorteGaspea, setCorRecorteGaspea] = useState(df.corRecorteGaspea || '');
  const [recorteTaloneira, setRecorteTaloneira] = useState(df.recorteTaloneira || '');
  const [corRecorteTaloneira, setCorRecorteTaloneira] = useState(df.corRecorteTaloneira || '');

  // Nome do produto NÃO é preenchido pela variação Modelo; vem do nome do Modelo Salvo (template).

  // Reutilização do cadastro exige confirmação antes de aplicar qualquer informação.
  useEffect(() => {
    if (vendedorSelecionado !== 'Estoque' || mode !== 'order') {
      setMatchedExistingSku(null); setReposicaoProdutos([]); setReposicaoConfirmada(false);
      setReposicaoPopup(false); setReposicaoLoading(false); setReposicaoErro(false); return;
    }
    const nome = nomeProdutoEstoque.trim();
    if (!nome) { setMatchedExistingSku(null); setReposicaoProdutos([]); setReposicaoLoading(false); setReposicaoErro(false); return; }
    if (reposicaoConfirmada && reposicaoProdutos[0] && normalizarNomeEstoque(reposicaoProdutos[0].nome) === normalizarNomeEstoque(nome)) return;
    let cancelled = false;
    setReposicaoLoading(true); setReposicaoErro(false); setReposicaoConfirmada(false);
    const handle = setTimeout(async () => {
      try {
        const produtos = await buscarReposicaoEstoque(nome);
        if (cancelled) return;
        setReposicaoProdutos(produtos); setMatchedExistingSku(null);
        if (produtos.length) setReposicaoPopup(true);
      } catch {
        if (!cancelled) { setReposicaoErro(true); toast.error('Não foi possível conferir o nome no estoque. Altere o nome para tentar novamente.'); }
      } finally { if (!cancelled) setReposicaoLoading(false); }
    }, 300);
    return () => { cancelled = true; clearTimeout(handle); };
  }, [vendedorSelecionado, nomeProdutoEstoque, mode, reposicaoConfirmada]);

  /* ───── cascading field handlers ───── */
  const handleModeloChange = (newModelo: string) => {
    setModelo(newModelo);

    const sols = getSoladosForModelo(newModelo);
    const newSolado = sols.length === 1 ? sols[0].label : (sols.find(s => s.label === solado) ? solado : '');
    setSolado(newSolado);
    const bicos = getBicosForModeloSolado(newModelo, newSolado, tamanho);
    const newBico = bicos.length === 1 ? bicos[0] : (bicos.includes(formatoBico) ? formatoBico : '');
    setFormatoBico(newBico);
    const cso = getCorSolaOptions(newModelo, newSolado, newBico);
    setCorSola(cso === null ? '' : cso.length === 1 ? cso[0].label : (cso.find(c => c.label === corSola) ? corSola : ''));
    const cv = getCorViraOptions(newModelo, newSolado);
    setCorVira(cv.length === 1 ? cv[0].label : (cv.find(c => c.label === corVira) ? corVira : ''));
    if (HIDE_PESPONTO_EXTRAS.includes(newModelo)) {
      setCorBorrachinha('');
      setCorVivo('');
    }
  };

  const handleSoladoChange = (newSolado: string) => {
    setSolado(newSolado);
    const bicos = getBicosForModeloSolado(modelo, newSolado, tamanho);
    const newBico = bicos.length === 1 ? bicos[0] : (bicos.includes(formatoBico) ? formatoBico : '');
    setFormatoBico(newBico);
    const cso = getCorSolaOptions(modelo, newSolado, newBico);
    setCorSola(cso === null ? '' : cso.length === 1 ? cso[0].label : (cso.find(c => c.label === corSola) ? corSola : ''));
    const cv = getCorViraOptions(modelo, newSolado);
    setCorVira(cv.length === 1 ? cv[0].label : (cv.find(c => c.label === corVira) ? corVira : ''));
  };

  const handleBicoChange = (newBico: string) => {
    setFormatoBico(newBico);
    const sols = getSoladosForModelo(modelo, newBico);
    const newSolado = sols.find(s => s.label === solado) ? solado : (sols.length === 1 ? sols[0].label : '');
    if (newSolado !== solado) setSolado(newSolado);
    const cso = getCorSolaOptions(modelo, newSolado, newBico);
    setCorSola(cso === null ? '' : cso.length === 1 ? cso[0].label : (cso.find(c => c.label === corSola) ? corSola : ''));
  };

  // Build form data object from current state
  const buildFormData = useCallback((): Record<string, string> => ({
    modelo, sobMedidaDesc,
    acessorios: acessorios.join('||'),
    tipoCouroCano, corCouroCano, tipoCouroGaspea, corCouroGaspea, tipoCouroTaloneira, corCouroTaloneira,
    desenvolvimento,
    desenvBordado: String(desenvBordado), desenvBordadoDesc,
    desenvLaser: String(desenvLaser), desenvLaserDesc,
    desenvEstampa: String(desenvEstampa), desenvEstampaDesc,
    bordadoCano: bordadoCano.join('||'), corBordadoCano,
    bordadoGaspea: bordadoGaspea.join('||'), corBordadoGaspea,
    bordadoTaloneira: bordadoTaloneira.join('||'), corBordadoTaloneira,
    bordadoVariadoDescCano, bordadoVariadoDescGaspea, bordadoVariadoDescTaloneira,
    nomeBordado: String(nomeBordado), nomeBordadoDesc,
    laserCano: laserCano.join('||'), corGlitterCano,
    laserGaspea: laserGaspea.join('||'), corGlitterGaspea,
    laserTaloneira: laserTaloneira.join('||'), corGlitterTaloneira,
    laserOutroCanoText, laserOutroGaspeaText, laserOutroTaloneiraText,
    pintura: String(pintura), pinturaDesc,
    estampa: String(estampa), estampaDesc,
    corLinha, corBorrachinha, corVivo, viesPontaCano,
    areaMetal, tipoMetal: tipoMetal.join('||'), corMetal,
    strass: String(strass), strassQtd: String(strassQtd),
    bolaGrande: String(bolaGrande), bolaGrandeQtd: String(bolaGrandeQtd),
    cruzMetal: String(cruzMetal), cruzMetalQtd: String(cruzMetalQtd),
    bridaoMetal: String(bridaoMetal), bridaoMetalQtd: String(bridaoMetalQtd),
    cavaloMetal: String(cavaloMetal), cavaloMetalQtd: String(cavaloMetalQtd),
    trice: String(trice), triceDesc,
    tiras: String(tiras), tirasDesc,
    franja: String(franja), franjaCouro, franjaCor,
    corrente: String(corrente), correnteCor,
    corBordadoLaserCano, corBordadoLaserGaspea, corBordadoLaserTaloneira,
    solado, formatoBico, corSola, corVira, costuraAtras: String(costuraAtras),
    carimbo, carimboDesc,
    adicionalDesc, adicionalValor: String(adicionalValor),
    observacao, sobMedida: String(sobMedida),
    recorteCano, corRecorteCano,
    recorteGaspea, corRecorteGaspea,
    recorteTaloneira, corRecorteTaloneira,
  }), [modelo, sobMedidaDesc, acessorios, tipoCouroCano, corCouroCano, tipoCouroGaspea, corCouroGaspea, tipoCouroTaloneira, corCouroTaloneira, desenvolvimento, desenvBordado, desenvBordadoDesc, desenvLaser, desenvLaserDesc, desenvEstampa, desenvEstampaDesc, bordadoCano, corBordadoCano, bordadoGaspea, corBordadoGaspea, bordadoTaloneira, corBordadoTaloneira, bordadoVariadoDescCano, bordadoVariadoDescGaspea, bordadoVariadoDescTaloneira, nomeBordado, nomeBordadoDesc, laserCano, corGlitterCano, laserGaspea, corGlitterGaspea, laserTaloneira, corGlitterTaloneira, laserOutroCanoText, laserOutroGaspeaText, laserOutroTaloneiraText, pintura, pinturaDesc, estampa, estampaDesc, corLinha, corBorrachinha, corVivo, viesPontaCano, areaMetal, tipoMetal, corMetal, strass, strassQtd, bolaGrande, bolaGrandeQtd, cruzMetal, cruzMetalQtd, bridaoMetal, bridaoMetalQtd, cavaloMetal, cavaloMetalQtd, trice, triceDesc, tiras, tirasDesc, franja, franjaCouro, franjaCor, corrente, correnteCor, corBordadoLaserCano, corBordadoLaserGaspea, corBordadoLaserTaloneira, solado, formatoBico, corSola, corVira, costuraAtras, carimbo, carimboDesc, adicionalDesc, adicionalValor, observacao, sobMedida, recorteCano, corRecorteCano, recorteGaspea, corRecorteGaspea, recorteTaloneira, corRecorteTaloneira]);

  // Populate all form fields from template data
  const populateFormFromTemplate = useCallback((fd: Record<string, string>) => {
    setModelo(fd.modelo || '');
    setSobMedida(fd.sobMedida === 'true');
    setSobMedidaDesc(fd.sobMedidaDesc || '');
    setAcessorios(fd.acessorios ? fd.acessorios.split('||') : []);
    setTipoCouroCano(fd.tipoCouroCano || '');
    setCorCouroCano(fd.corCouroCano || '');
    setTipoCouroGaspea(fd.tipoCouroGaspea || '');
    setCorCouroGaspea(fd.corCouroGaspea || '');
    setTipoCouroTaloneira(fd.tipoCouroTaloneira || '');
    setCorCouroTaloneira(fd.corCouroTaloneira || '');
    setDesenvolvimento(fd.desenvolvimento || '');
    setDesenvBordado(fd.desenvBordado === 'true');
    setDesenvBordadoDesc(fd.desenvBordadoDesc || '');
    setDesenvLaser(fd.desenvLaser === 'true');
    setDesenvLaserDesc(fd.desenvLaserDesc || '');
    setDesenvEstampa(fd.desenvEstampa === 'true');
    setDesenvEstampaDesc(fd.desenvEstampaDesc || '');
    setBordadoCano(fd.bordadoCano ? fd.bordadoCano.split('||') : []);
    setCorBordadoCano(fd.corBordadoCano || '');
    setBordadoGaspea(fd.bordadoGaspea ? fd.bordadoGaspea.split('||') : []);
    setCorBordadoGaspea(fd.corBordadoGaspea || '');
    setBordadoTaloneira(fd.bordadoTaloneira ? fd.bordadoTaloneira.split('||') : []);
    setCorBordadoTaloneira(fd.corBordadoTaloneira || '');
    setBordadoVariadoDescCano(fd.bordadoVariadoDescCano || '');
    setBordadoVariadoDescGaspea(fd.bordadoVariadoDescGaspea || '');
    setBordadoVariadoDescTaloneira(fd.bordadoVariadoDescTaloneira || '');
    setNomeBordado(fd.nomeBordado === 'true');
    setNomeBordadoDesc(fd.nomeBordadoDesc || '');
    setLaserCano(fd.laserCano ? fd.laserCano.split('||') : []);
    setCorGlitterCano(fd.corGlitterCano || '');
    setLaserGaspea(fd.laserGaspea ? fd.laserGaspea.split('||') : []);
    setCorGlitterGaspea(fd.corGlitterGaspea || '');
    setLaserTaloneira(fd.laserTaloneira ? fd.laserTaloneira.split('||') : []);
    setCorGlitterTaloneira(fd.corGlitterTaloneira || '');
    setCorBordadoLaserCano(fd.corBordadoLaserCano || '');
    setCorBordadoLaserGaspea(fd.corBordadoLaserGaspea || '');
    setCorBordadoLaserTaloneira(fd.corBordadoLaserTaloneira || '');
    setLaserOutroCanoText(fd.laserOutroCanoText || '');
    setLaserOutroGaspeaText(fd.laserOutroGaspeaText || '');
    setLaserOutroTaloneiraText(fd.laserOutroTaloneiraText || '');
    setPintura(fd.pintura === 'true');
    setPinturaDesc(fd.pinturaDesc || '');
    setEstampa(fd.estampa === 'true');
    setEstampaDesc(fd.estampaDesc || '');
    setCorLinha(fd.corLinha || '');
    setCorBorrachinha(fd.corBorrachinha || '');
    setCorVivo(fd.corVivo || '');
    setViesPontaCano(fd.viesPontaCano || '');
    setAreaMetal(fd.areaMetal || '');
    setTipoMetal(fd.tipoMetal ? fd.tipoMetal.split('||').filter((x: string) => !x.startsWith('Bola Grande')) : []);
    setCorMetal(fd.corMetal || '');
    setStrass(fd.strass === 'true');
    setStrassQtd(Number(fd.strassQtd) || 0);
    setBolaGrande(fd.bolaGrande === 'true' || (fd.tipoMetal || '').includes('Bola Grande'));
    const bgMatch = (fd.tipoMetal || '').match(/Bola Grande:(\d+)/);
    setBolaGrandeQtd(fd.bolaGrandeQtd ? Number(fd.bolaGrandeQtd) || 0 : (bgMatch ? Number(bgMatch[1]) : 0));
    setCruzMetal(fd.cruzMetal === 'true');
    setCruzMetalQtd(Number(fd.cruzMetalQtd) || 0);
    setBridaoMetal(fd.bridaoMetal === 'true');
    setBridaoMetalQtd(Number(fd.bridaoMetalQtd) || 0);
    setCavaloMetal(fd.cavaloMetal === 'true');
    setCavaloMetalQtd(Number(fd.cavaloMetalQtd) || 0);
    setTrice(fd.trice === 'true');
    setTriceDesc(fd.triceDesc || '');
    setTiras(fd.tiras === 'true');
    setTirasDesc(fd.tirasDesc || '');
    setFranja(fd.franja === 'true');
    setFranjaCouro(fd.franjaCouro || '');
    setFranjaCor(fd.franjaCor || '');
    setCorrente(fd.corrente === 'true');
    setCorrenteCor(fd.correnteCor || '');
    setSolado(fd.solado || '');
    setFormatoBico(fd.formatoBico || '');
    setCorSola(fd.corSola || '');
    setCorVira(fd.corVira || '');
    setCosturaAtras(fd.costuraAtras === 'true');
    setCarimbo(fd.carimbo || '');
    setCarimboDesc(fd.carimboDesc || '');
    setAdicionalDesc(fd.adicionalDesc || '');
    setAdicionalValor(Number(fd.adicionalValor) || 0);
    setObservacao(fd.observacao || '');
    setRecorteCano(fd.recorteCano || '');
    setCorRecorteCano(fd.corRecorteCano || '');
    setRecorteGaspea(fd.recorteGaspea || '');
    setCorRecorteGaspea(fd.corRecorteGaspea || '');
    setRecorteTaloneira(fd.recorteTaloneira || '');
    setCorRecorteTaloneira(fd.corRecorteTaloneira || '');
  }, []);

  const confirmarReposicao = () => {
    const produto = reposicaoProdutos.find(p => p.tamanho === tamanho) || reposicaoProdutos[0];
    if (!produto) return;
    populateFormFromTemplate(fichaEstoqueParaFormulario(produto.ficha_snapshot));
    setGenero(String(produto.ficha_snapshot.genero || ''));
    setNomeProdutoEstoque(produto.nome); setFotoUrl(produto.foto_url || '');
    setMatchedExistingSku({ sku: produto.sku_base, nome: produto.nome });
    setGradeItems(items => items.map(i => ({ ...i, sku: skuReposicao(reposicaoProdutos, i.tamanho) })));
    appliedTemplateRef.current = null;
    setReposicaoConfirmada(true); setReposicaoPopup(false);
    if (isHttpUrl(produto.foto_url || '')) setMostrarFotoPainel(true);
  };

  const recusarReposicao = () => {
    setReposicaoPopup(false); setReposicaoConfirmada(false); setReposicaoProdutos([]);
    setMatchedExistingSku(null); setNomeProdutoEstoque('');
    toast.info('Informe outro nome para cadastrar um produto diferente.');
    setTimeout(() => nomeEstoqueRef.current?.focus(), 0);
  };

  // Template handlers using hook
  const handleSaveTemplate = async () => {
    if (!user) return;
    if (!viesOptions.includes(viesPontaCano)) { toast.error('Selecione o Viés ponta cano antes de salvar o modelo.'); return; }
    const success = await tmpl.saveTemplate(user.id, buildFormData(), 'bota');
    if (success) {
      setMode('order');
      resetForm();
    }
  };

  const handleUpdateTemplate = async () => {
    if (!user) return;
    if (!viesOptions.includes(viesPontaCano)) { toast.error('Selecione o Viés ponta cano antes de salvar o modelo.'); return; }
    const success = await tmpl.updateTemplate(buildFormData());
    if (success) {
      setMode('order');
      resetForm();
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!user) return;
    await tmpl.deleteTemplate(id, user.id);
  };

  /* ───── envio de modelos ───── */
  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [sendingTemplates, setSendingTemplates] = useState<typeof tmpl.templates>([]);
  const [usersList, setUsersList] = useState<{ id: string; nome_completo: string; nome_usuario: string }[]>([]);
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [sendingInProgress, setSendingInProgress] = useState(false);
  // Seleção múltipla na lista de modelos salvos
  const [bulkSelectedTemplateIds, setBulkSelectedTemplateIds] = useState<string[]>([]);

  const openSendDialog = async (templates: typeof tmpl.templates) => {
    if (!user || templates.length === 0) return;
    setSendingTemplates(templates);
    setSelectedRecipients([]);
    setRecipientSearch('');
    setSendDialogOpen(true);
    const { data } = await supabase.rpc('list_profiles_minimal');
    setUsersList((data as any) || []);
  };

  const toggleRecipient = (id: string) => {
    setSelectedRecipients(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleBulkTemplate = (id: string) => {
    setBulkSelectedTemplateIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const confirmSendTemplate = async () => {
    if (!user || sendingTemplates.length === 0 || selectedRecipients.length === 0) return;
    setSendingInProgress(true);
    const ok = await tmpl.sendTemplateToUsers(
      sendingTemplates,
      selectedRecipients,
      user.id,
      user.nomeCompleto || user.nomeUsuario || 'Usuário',
    );
    setSendingInProgress(false);
    if (ok) {
      setSendDialogOpen(false);
      setSendingTemplates([]);
      setSelectedRecipients([]);
      setBulkSelectedTemplateIds([]);
    }
  };


  /* ───── items from DB (with static fallback) ───── */
  const sortAlpha = <T extends { label: string }>(arr: T[]): T[] => {
    const normal = arr.filter(i => !i.label.toLowerCase().startsWith('bordado variado'));
    const variado = arr.filter(i => i.label.toLowerCase().startsWith('bordado variado'));
    normal.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
    variado.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
    return [...normal, ...variado];
  };

  const getDbItems = (cat: string, fallback: {label:string;preco:number}[]) => {
    const ficha = getByCustomCategory(cat);
    if (ficha.length > 0) return sortAlpha(ficha);
    const db = getByCategoria(cat);
    if (db.length > 0) return sortAlpha(db.map(o => ({ label: o.label, preco: o.preco })));
    return sortAlpha(fallback);
  };
  const mergedBordadoCano = getDbItems('bordado_cano', BORDADOS_CANO);
  const mergedBordadoGaspea = getDbItems('bordado_gaspea', BORDADOS_GASPEA);
  const mergedBordadoTaloneira = getDbItems('bordado_taloneira', BORDADOS_TALONEIRA);
  const getLaserItems = (cat: string) => {
    const db = getByCategoria(cat);
    if (db.length === 0) return sortAlpha(LASER_OPTIONS.map(l => ({ label: l, preco: 0 })));
    return sortAlpha(db.map(o => ({ label: o.label, preco: o.preco })));
  };
  const mergedLaserCano = getLaserItems('laser_cano');
  const mergedLaserGaspea = getLaserItems('laser_gaspea');
  const mergedLaserTaloneira = getLaserItems('laser_taloneira');

  /* ───── form data validation (shared by templates & drafts) ───── */
  const validateFormData = useCallback((fd: Record<string, string>): { cleanedData: Record<string, string>; warnings: string[] } => {
    const warnings: string[] = [];
    const cleaned = { ...fd };

    const checkSingle = (key: string, label: string, options: string[]) => {
      if (cleaned[key] && !options.includes(cleaned[key])) {
        warnings.push(`${label}: "${cleaned[key]}" não existe mais`);
        cleaned[key] = '';
      }
    };

    const checkMulti = (key: string, label: string, options: string[]) => {
      if (!cleaned[key]) return;
      const saved = cleaned[key].split('||').filter(Boolean);
      const removed = saved.filter(v => !options.includes(v));
      if (removed.length > 0) {
        warnings.push(`${label}: ${removed.map(r => `"${r}"`).join(', ')} removido(s)`);
        cleaned[key] = saved.filter(v => options.includes(v)).join('||');
      }
    };

    checkSingle('modelo', 'Modelo', MODELOS.map(m => m.label));
    checkSingle('tipoCouroCano', 'Couro Cano', TIPOS_COURO as string[]);
    checkSingle('tipoCouroGaspea', 'Couro Gáspea', TIPOS_COURO as string[]);
    checkSingle('tipoCouroTaloneira', 'Couro Taloneira', TIPOS_COURO as string[]);
    checkSingle('corLinha', 'Cor da Linha', COR_LINHA as string[]);
    checkSingle('corBorrachinha', 'Cor da Borrachinha', COR_BORRACHINHA as string[]);
    checkSingle('corVivo', 'Vivo lateral', vivoOptions as string[]);
    checkSingle('viesPontaCano', 'Viés ponta cano', viesOptions);
    checkSingle('desenvolvimento', 'Desenvolvimento', DESENVOLVIMENTO.map(d => d.label));
    checkSingle('areaMetal', 'Área do Metal', AREA_METAL.map(a => a.label));
    checkSingle('corMetal', 'Cor do Metal', COR_METAL);
    checkSingle('solado', 'Solado', SOLADO.map(s => s.label));
    checkSingle('formatoBico', 'Formato do Bico', FORMATO_BICO);
    checkSingle('corVira', 'Cor da Vira', COR_VIRA.map(c => c.label));
    checkSingle('carimbo', 'Carimbo', CARIMBO.map(c => c.label));

    const labels = (items: { label: string }[]) => items.map(i => i.label);
    checkMulti('bordadoCano', 'Bordado Cano', labels(mergedBordadoCano));
    checkMulti('bordadoGaspea', 'Bordado Gáspea', labels(mergedBordadoGaspea));
    checkMulti('bordadoTaloneira', 'Bordado Taloneira', labels(mergedBordadoTaloneira));
    checkMulti('laserCano', 'Laser Cano', labels(mergedLaserCano));
    checkMulti('laserGaspea', 'Laser Gáspea', labels(mergedLaserGaspea));
    checkMulti('laserTaloneira', 'Laser Taloneira', labels(mergedLaserTaloneira));
    checkMulti('tipoMetal', 'Tipo de Metal', TIPO_METAL);
    checkMulti('acessorios', 'Acessórios', ACESSORIOS.map(a => a.label));

    return { cleanedData: cleaned, warnings };
  }, [mergedBordadoCano, mergedBordadoGaspea, mergedBordadoTaloneira, mergedLaserCano, mergedLaserGaspea, mergedLaserTaloneira, vivoOptions, viesOptions]);

  const validateAndPopulateTemplate = (fd: Record<string, string>) => {
    const { cleanedData, warnings } = validateFormData(fd);
    if (warnings.length > 0) {
      toast.warning('Variações removidas ou renomeadas', {
        description: warnings.join('\n'),
        duration: 8000,
      });
    }
    populateFormFromTemplate(cleanedData);
  };

  /* ───── draft validation on load ───── */
  const draftValidatedRef = useRef(false);
  useEffect(() => {
    if (draftValidatedRef.current || !draftState || fichaLoading) return;
    draftValidatedRef.current = true;
    const { cleanedData, warnings } = validateFormData(draftState.form);
    if (warnings.length > 0) {
      toast.warning('Rascunho: variações removidas ou renomeadas', {
        description: warnings.join('\n'),
        duration: 8000,
      });
      populateFormFromTemplate(cleanedData);
    }
  }, [draftState, fichaLoading, validateFormData, populateFormFromTemplate]);

  /* ───── carregar templates no mount para mostrar contador de não vistos ───── */
  const templatesLoadedRef = useRef(false);
  useEffect(() => {
    if (templatesLoadedRef.current || !user) return;
    templatesLoadedRef.current = true;
    (async () => {
      await tmpl.loadTemplates(user.id);
      // Consulta direta para contar e descrever recebidos (não depende do state)
      const { data } = await supabase
        .from('order_templates')
        .select('sent_by_name, form_data')
        .eq('user_id', user.id)
        .eq('seen', false);
      const recebidos = ((data as any[]) || []).filter(t => (t.form_data as any)?.__tipo !== 'cinto');
      if (recebidos.length > 0) {
        const counts = new Map<string, number>();
        recebidos.forEach(t => {
          const nome = t.sent_by_name || 'Usuário';
          counts.set(nome, (counts.get(nome) || 0) + 1);
        });
        const breakdown = Array.from(counts.entries()).map(([n, c]) => `${c} de ${n}`).join(', ');
        toast.success(`Você recebeu ${recebidos.length} novo${recebidos.length > 1 ? 's' : ''} modelo${recebidos.length > 1 ? 's' : ''} de bota transferido${recebidos.length > 1 ? 's' : ''}: ${breakdown}`, { duration: 8000 });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  /* ───── Bagy prefill: vem de /rancho-chique/pedidos → "Gerar ficha" ───── */
  const bagyPrefillAppliedRef = useRef(false);
  useEffect(() => {
    if (bagyPrefillAppliedRef.current || !bagyPrefill || fichaLoading) return;
    bagyPrefillAppliedRef.current = true;
    (async () => {
      if (!bagyPrefill.templateId) {
        // Sem SKU mapeado: ficha em branco só com os dados do pedido
        setProductChoice('bota');
        setMode('order');
        if (bagyPrefill.numero) setNumeroPedido(bagyPrefill.numero);
        if (bagyPrefill.cliente) setCliente(bagyPrefill.cliente);
        if (bagyPrefill.whatsapp) setClienteWhatsapp(bagyPrefill.whatsapp);
        if (bagyPrefill.tamanho) setTamanho(bagyPrefill.tamanho);
        if (bagyPrefill.fotoUrl) { setFotoUrl(bagyPrefill.fotoUrl); if (isHttpUrl(bagyPrefill.fotoUrl)) setMostrarFotoPainel(true); }
        const { data: prof0 } = await supabase.from('profiles').select('nome_completo').eq('nome_usuario', 'site').maybeSingle();
        if (prof0?.nome_completo) setVendedorSelecionado(prof0.nome_completo);
        toast.info(`Pedido ${bagyPrefill.numero} sem modelo rascunho: preencha a ficha e salve.`);
        return;
      }
      const { data: tmplRow } = await supabase
        .from('order_templates')
        .select('id, nome, form_data, genero, sku, tamanhos_skus')
        .eq('id', bagyPrefill.templateId)
        .maybeSingle();
      if (!tmplRow) {
        toast.error('Modelo de ficha não encontrado para esse SKU.');
        return;
      }
      setProductChoice('bota');
      setMode('order');
      appliedTemplateRef.current = {
        nome: (tmplRow as any).nome,
        sku: (tmplRow as any).sku,
        tamanhosSkus: Array.isArray((tmplRow as any).tamanhos_skus) ? (tmplRow as any).tamanhos_skus : [],
      };
      if (!viesOptions.includes(String((tmplRow.form_data as any)?.viesPontaCano || ''))) {
        toast.error('Edite o modelo rascunho e selecione o Viés ponta cano antes de gerar a ficha.'); return;
      }
      validateAndPopulateTemplate({ ...(tmplRow.form_data as any) });
      // Override com dados do pedido Bagy
      if (bagyPrefill.numero) setNumeroPedido(bagyPrefill.numero);
      if (bagyPrefill.cliente) setCliente(bagyPrefill.cliente);
      if (bagyPrefill.whatsapp) setClienteWhatsapp(bagyPrefill.whatsapp);
      if (bagyPrefill.tamanho) setTamanho(bagyPrefill.tamanho);
      if (bagyPrefill.fotoUrl) { setFotoUrl(bagyPrefill.fotoUrl); if (isHttpUrl(bagyPrefill.fotoUrl)) setMostrarFotoPainel(true); }
      // Vendedor = Rancho Chique (resolve pelo user 'site')
      const { data: prof } = await supabase
        .from('profiles')
        .select('nome_completo')
        .eq('nome_usuario', 'site')
        .maybeSingle();
      if (prof?.nome_completo) setVendedorSelecionado(prof.nome_completo);
      if (autoShowMirror) {
        // Aguarda 1 tick pra estados aplicarem antes de abrir o espelho
        setTimeout(() => setShowMirror(true), 50);
      } else {
        toast.info(`Ficha pré-preenchida do pedido Bagy ${bagyPrefill.numero}. Revise e salve.`);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bagyPrefill, fichaLoading]);

  /* ───── Orçamento da calculadora → vendedor Rancho Chique ───── */
  useEffect(() => {
    if (!(locState as any)?.fromOrcamento) return;
    (async () => {
      const { data: prof } = await supabase.from('profiles').select('nome_completo').eq('nome_usuario', 'site').maybeSingle();
      if (prof?.nome_completo) setVendedorSelecionado(prof.nome_completo);
      toast.info('Ficha pré-preenchida pelo orçamento. Informe o número do pedido Bagy e complete os campos obrigatórios.');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ───── Comprar Modelo prefill: vem de /modelos → "Comprar" ───── */
  const comprarAppliedRef = useRef(false);
  useEffect(() => {
    if (comprarAppliedRef.current || !comprarModelo || fichaLoading) return;
    comprarAppliedRef.current = true;
    (async () => {
      const { data: tmplRow } = await supabase
        .from('order_templates')
        .select('id, nome, form_data, genero, sku, tamanhos_skus, foto_url')
        .eq('id', comprarModelo.templateId)
        .maybeSingle();
      if (!tmplRow) {
        toast.error('Modelo não encontrado.');
        navigate('/modelos', { replace: true });
        return;
      }
      setProductChoice('bota');
      setMode('order');
      appliedTemplateRef.current = {
        nome: (tmplRow as any).nome,
        sku: (tmplRow as any).sku,
        tamanhosSkus: Array.isArray((tmplRow as any).tamanhos_skus) ? (tmplRow as any).tamanhos_skus : [],
      };
      if (!viesOptions.includes(String((tmplRow.form_data as any)?.viesPontaCano || ''))) {
        toast.error('Edite o modelo rascunho e selecione o Viés ponta cano antes de comprar.'); return;
      }
      validateAndPopulateTemplate({ ...((tmplRow as any).form_data || {}) });
      if ((tmplRow as any).genero) setGenero((tmplRow as any).genero);
      if ((tmplRow as any).foto_url) setFotoUrl((tmplRow as any).foto_url);
      const ov = comprarModelo.overrides || {};
      if (ov.numeroPedido !== undefined) setNumeroPedido(ov.numeroPedido);
      if (ov.cliente !== undefined) setCliente(ov.cliente);
      if (ov.clienteWhatsapp !== undefined) setClienteWhatsapp(ov.clienteWhatsapp);
      if (ov.tamanho !== undefined) setTamanho(ov.tamanho);
      if (ov.vendedor !== undefined && ov.vendedor) setVendedorSelecionado(ov.vendedor);
      if (ov.observacao !== undefined) setObservacao(ov.observacao);
      if (ov.sobMedida !== undefined) setSobMedida(!!ov.sobMedida);
      if (ov.sobMedidaDesc !== undefined) setSobMedidaDesc(ov.sobMedidaDesc);
      if (Array.isArray(ov.gradeItems) && ov.gradeItems.length > 0) {
        setGradeItems(ov.gradeItems.map(g => ({ tamanho: g.tamanho, quantidade: g.quantidade, sku: g.sku || '' })));
      }
      setTimeout(() => setShowMirror(true), 60);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comprarModelo, fichaLoading]);





  const handleUseTemplate = (
    template: { nome: string; form_data: Record<string, string>; sku?: string | null; genero?: string | null; foto_url?: string | null; tamanhos_skus?: { tamanho: string; sku: string }[] | null },
  ) => {
    if (!viesOptions.includes(template.form_data.viesPontaCano)) {
      toast.error('Edite o modelo e selecione o Viés ponta cano antes de preencher.'); return;
    }
    tmpl.setShowTemplates(false);
    appliedTemplateRef.current = {
      nome: template.nome,
      sku: template.sku || null,
      tamanhosSkus: Array.isArray(template.tamanhos_skus) ? template.tamanhos_skus : [],
    };
    validateAndPopulateTemplate({ ...template.form_data });
    setProductChoice('bota');
    if (template.genero) setGenero(template.genero);
    if (template.foto_url) {
      setFotoUrl(template.foto_url);
      if (isHttpUrl(template.foto_url)) setMostrarFotoPainel(true);
    }
    if (vendedorSelecionado === 'Estoque' && template.nome && !nomeProdutoEstoque.trim()) {
      setNomeProdutoEstoque(template.nome);
    }
  };

  const handleEditTemplate = (template: { id: string; nome: string; form_data: Record<string, string> }) => {
    // Edição de modelo NÃO cria pedido — limpa o template aplicado para não vazar identificação.
    appliedTemplateRef.current = null;
    tmpl.startEditing(template);
    validateAndPopulateTemplate({ ...template.form_data });
    setMode('template');
    setProductChoice('bota');
    if (vendedorSelecionado === 'Estoque' && template.nome && !nomeProdutoEstoque.trim()) {
      setNomeProdutoEstoque(template.nome);
    }
  };

  /* ───── Navegação por Enter + atalhos de teclado ───── */
  const menuRef = useRef<HTMLDivElement>(null);
  const [atalhosAberto, setAtalhosAberto] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  useFichaKeyboardNav(formRef, { enabled: mode === 'order', autoFocusFirst: mode === 'order' && !embedded });

  /* Quando uma parte passa a ter bordado/laser/recorte DEPOIS da cor já
     informada na categoria, o campo de cor nasce com a sugestão.
     (hook no topo: o mapa de grupos é preenchido na ref mais abaixo) */
  const gruposCorRef = useRef<Record<string, { key: string; valor: string; set: (v: string) => void; ativo: boolean }[]>>({});
  useEffect(() => {
    const novos: Record<string, boolean> = {};
    Object.keys(gruposCorRef.current).forEach(grupo => {
      const cor = (ultimaCorGrupo[grupo] || '').trim();
      if (!cor) return;
      gruposCorRef.current[grupo].forEach(p => {
        if (!p.ativo || p.valor.trim()) return;
        p.set(cor);
        novos[p.key] = true;
      });
    });
    if (Object.keys(novos).length) setCorSug(prev => ({ ...prev, ...novos }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimaCorGrupo, bordadoCano.length, bordadoGaspea.length, bordadoTaloneira.length,
      laserCano.length, laserGaspea.length, laserTaloneira.length,
      recorteCano, recorteGaspea, recorteTaloneira]);




  const podeEstoqueDireto = user?.role === 'admin_master' || user?.role === 'admin_producao';
  // Refs para evitar TDZ (as funções são declaradas mais abaixo no componente).
  const saveDraftRef = useRef<(() => void) | null>(null);
  const resetFormRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (mode !== 'order') return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 's') { e.preventDefault(); formRef.current?.requestSubmit(); }
      else if (k === 'r') { e.preventDefault(); saveDraftRef.current?.(); }
      else if (k === 'l') {
        e.preventDefault();
        resetFormRef.current?.(); toast.success('Ficha limpa.');
      } else if (k === 'e') {
        if (!podeEstoqueDireto) return;
        e.preventDefault();
        setEstoquePronto(true);
        formRef.current?.requestSubmit();
      } else if (k === 'm') {
        e.preventDefault();
        const primeiro = menuRef.current?.querySelector<HTMLElement>('[data-ficha-menu-item="true"]');
        menuRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        primeiro?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, podeEstoqueDireto]);


  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-muted-foreground">
        Carregando...
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-display font-bold mb-2">Faça login para criar pedidos</h2>
          <button onClick={() => navigate('/login')} className="orange-gradient text-primary-foreground px-6 py-2 rounded-lg font-bold">LOGIN</button>
        </div>
      </div>
    );
  }

  // Product selection screen
  if (!productChoice) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-3xl font-display font-bold mb-6 text-center">Faça seu Pedido</h1>
          <p className="text-center text-muted-foreground mb-8">Selecione o tipo de produto:</p>
          <div className="grid sm:grid-cols-2 gap-6">
            <button
              onClick={() => setProductChoice('bota')}
              className="bg-card rounded-xl p-8 western-shadow hover:shadow-xl transition-shadow text-center group"
            >
              <div className="text-5xl mb-4">👢</div>
              <h2 className="text-xl font-display font-bold mb-2 group-hover:text-primary transition-colors">Bota</h2>
              <p className="text-sm text-muted-foreground">Ficha de produção completa para botas</p>
            </button>
            <button
              onClick={() => navigate('/pedido-cinto')}
              className="bg-card rounded-xl p-8 western-shadow hover:shadow-xl transition-shadow text-center group"
            >
              <div className="text-5xl mb-4">🪢</div>
              <h2 className="text-xl font-display font-bold mb-2 group-hover:text-primary transition-colors">Cinto</h2>
              <p className="text-sm text-muted-foreground">Ficha de produção para cintos</p>
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  /* ───── price calculation ───── */
  const modeloPreco = MODELOS.find(m => m.label === modelo)?.preco || 0;
  const acessoriosPreco = acessorios.reduce((sum, a) => sum + (findFichaPrice(a, 'acessorios') ?? ACESSORIOS.find(x => x.label === a)?.preco ?? 0), 0);
  const couroPreco = [
    [tipoCouroCano, 'couro_cano'],
    [tipoCouroGaspea, 'couro_gaspea'],
    [tipoCouroTaloneira, 'couro_taloneira'],
  ].reduce((sum, [t, cat]) => sum + (findFichaPrice(t, cat) ?? COURO_PRECOS[t] ?? 0), 0);
  const findPrice = (b: string, cat: string, fallback: {label:string;preco:number}[]) =>
    findFichaPrice(b, cat) ?? getByCategoria(cat).find(x => x.label === b)?.preco ?? fallback.find(x => x.label === b)?.preco ?? 0;
  const bordadoPreco =
    bordadoCano.reduce((sum, b) => sum + findPrice(b, 'bordado_cano', BORDADOS_CANO), 0) +
    bordadoGaspea.reduce((sum, b) => sum + findPrice(b, 'bordado_gaspea', BORDADOS_GASPEA), 0) +
    bordadoTaloneira.reduce((sum, b) => sum + findPrice(b, 'bordado_taloneira', BORDADOS_TALONEIRA), 0);

  const laserCanoPreco = laserCano.length > 0 ? (findPrice(laserCano[0], 'laser_cano', []) || LASER_CANO_PRECO) : 0;
  const glitterCanoPreco = corGlitterCano ? GLITTER_CANO_PRECO : 0;
  const laserGaspeaPreco = laserGaspea.length > 0 ? (findPrice(laserGaspea[0], 'laser_gaspea', []) || LASER_GASPEA_PRECO) : 0;
  const glitterGaspeaPreco = corGlitterGaspea ? GLITTER_GASPEA_PRECO : 0;
  // Laser da Taloneira não é cobrado (R$ 0) — não usa preço de ficha.
  const laserTaloneiraPreco = laserTaloneira.length > 0 ? LASER_TALONEIRA_PRECO : 0;
  const glitterTaloneiraPreco = corGlitterTaloneira ? GLITTER_TALONEIRA_PRECO : 0;
  const totalLaserPreco = laserCanoPreco + glitterCanoPreco + laserGaspeaPreco + glitterGaspeaPreco + laserTaloneiraPreco + glitterTaloneiraPreco;

  // Desenvolvimento: legacy (campo único) + novos 3 booleans
  const desenvLegacyPreco = DESENVOLVIMENTO.find(d => d.label === desenvolvimento)?.preco || 0;
  const desenvBordadoPreco = desenvBordado ? 50 : 0;
  const desenvLaserPreco = desenvLaser ? 100 : 0;
  const desenvEstampaPreco = desenvEstampa ? 150 : 0;
  const desenvPreco = desenvLegacyPreco + desenvBordadoPreco + desenvLaserPreco + desenvEstampaPreco;
  const areaMetalPreco = AREA_METAL.find(a => a.label === areaMetal)?.preco || 0;
  const strassPreco = strass ? strassQtd * getDynamicUnitPrice('strass', STRASS_PRECO) : 0;
  const bolaGrandePreco = bolaGrande ? bolaGrandeQtd * getDynamicUnitPrice('bola_grande', BOLA_GRANDE_PRECO) : 0;
  const cruzMetalPrecoTotal = cruzMetal ? cruzMetalQtd * getDynamicUnitPrice('cruz_metal', CRUZ_METAL_PRECO) : 0;
  const bridaoMetalPrecoTotal = bridaoMetal ? bridaoMetalQtd * getDynamicUnitPrice('bridao_metal', BRIDAO_METAL_PRECO) : 0;
  const cavaloMetalPrecoTotal = cavaloMetal ? cavaloMetalQtd * getDynamicUnitPrice('cavalo_metal', CAVALO_METAL_PRECO) : 0;
  const soladoPreco = findFichaPrice(solado, 'solado') ?? SOLADO.find(s => s.label === solado)?.preco ?? 0;
  const corSolaOptsForPrice = getCorSolaOptions(modelo, solado, formatoBico);
  const corSolaSelections = { solado, formato_bico: formatoBico, modelo };
  const corSolaPreco = findFichaPriceContextual(corSola, 'cor_sola', corSolaSelections) ?? findFichaPrice(corSola, 'cor_sola') ?? corSolaOptsForPrice?.find(c => c.label === corSola)?.preco ?? 0;
  const corViraPreco = findFichaPriceContextual(corVira, 'cor_vira', corSolaSelections) ?? findFichaPrice(corVira, 'cor_vira') ?? COR_VIRA.find(c => c.label === corVira)?.preco ?? 0;
  const carimboPreco = CARIMBO.find(c => c.label === carimbo)?.preco || 0;

  // Recortes (preço configurável via admin; fallback 0)
  const recortePreco =
    (recorteCano ? findPrice(recorteCano, 'recorte_cano', []) : 0) +
    (recorteGaspea ? findPrice(recorteGaspea, 'recorte_gaspea', []) : 0) +
    (recorteTaloneira ? findPrice(recorteTaloneira, 'recorte_taloneira', []) : 0);

  const hasAnyLaser = laserCano.length > 0 || laserGaspea.length > 0 || laserTaloneira.length > 0;

  const viesPreco = viesPontaCano ? findPrice(viesPontaCano, 'vies_ponta_cano', []) : 0;
  const total = modeloPreco + viesPreco
    + (sobMedida ? SOB_MEDIDA_PRECO : 0)
    + acessoriosPreco + couroPreco + bordadoPreco
    + (nomeBordado ? NOME_BORDADO_PRECO : 0)
    + totalLaserPreco
    + recortePreco
    + (pintura ? getDynamicUnitPrice('pintura', PINTURA_PRECO) : 0)
    + (estampa ? getDynamicUnitPrice('estampa', ESTAMPA_PRECO) : 0)
    + desenvPreco + areaMetalPreco + strassPreco + bolaGrandePreco + cruzMetalPrecoTotal + bridaoMetalPrecoTotal + cavaloMetalPrecoTotal
    + (trice ? getDynamicUnitPrice('trice', TRICE_PRECO) : 0)
    + (tiras ? getDynamicUnitPrice('tiras', TIRAS_PRECO) : 0)
    + (franja ? getDynamicUnitPrice('franja', FRANJA_PRECO) : 0)
    + (corrente ? getDynamicUnitPrice('corrente', CORRENTE_PRECO) : 0)
    + soladoPreco + corSolaPreco + corViraPreco
    + (costuraAtras ? getDynamicUnitPrice('costura_atras', COSTURA_ATRAS_PRECO) : 0)
    + carimboPreco
    + (adicionalValor > 0 ? adicionalValor : 0);

  const formatCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const fotos = fotoUrl.trim() ? [fotoUrl.trim()] : [];

  /* ───── submit ───── */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (calcMode) return;
    if (vendedorSelecionado === 'Estoque') {
      if (reposicaoLoading || reposicaoErro) { toast.error('Aguarde a conferência do nome no estoque antes de continuar.'); return; }
      if (reposicaoProdutos.length && !reposicaoConfirmada) { setReposicaoPopup(true); return; }
    }
    const isGradeVendedor = (isAdmin && (vendedorSelecionado === 'Estoque' || vendedorSelecionado === 'Juliana Cristina Ribeiro')) || isVendedorComum;
    const isEstoqueGrade = isGradeVendedor && gradeItems.length > 0;
    if (isAdminProducao && (!vendedorSelecionado || vendedorSelecionado === user?.nomeCompleto)) {
      toast.error('Por favor, selecione um vendedor válido.');
      return;
    }
    const required: [string, string][] = [
      ...(isAdmin ? [[vendedorSelecionado, 'Vendedor'] as [string, string]] : []),
      ...(!(estoqueJaCriado && vendedorSelecionado === 'Estoque') ? [[numeroPedido.trim(), 'Número do Pedido'] as [string, string]] : []),
      ...(!isEstoqueGrade ? [[tamanho, 'Tamanho'] as [string, string]] : []),
      ...(vendedorSelecionado === 'Juliana Cristina Ribeiro' ? [[cliente.trim(), 'Cliente'] as [string, string]] : []),
      ...(vendedorSelecionado === 'Estoque' ? [[nomeProdutoEstoque.trim(), 'Nome do Produto'] as [string, string]] : []),
      [genero, 'Gênero'],
      [modelo, 'Modelo'],
      [tipoCouroCano, 'Tipo do Couro do Cano'],
      [corCouroCano, 'Cor do Couro do Cano'],
      [tipoCouroGaspea, 'Tipo do Couro da Gáspea'],
      [corCouroGaspea, 'Cor do Couro da Gáspea'],
      [tipoCouroTaloneira, 'Tipo do Couro da Taloneira'],
      [corCouroTaloneira, 'Cor do Couro da Taloneira'],
      [corLinha, 'Cor da Linha'],
      [viesPontaCano, 'Viés ponta cano'],
      ...(!HIDE_PESPONTO_EXTRAS.includes(modelo) ? [
        [corBorrachinha, 'Cor da Borrachinha'] as [string, string],
        [corVivo, 'Vivo lateral'] as [string, string],
      ] : []),
      [solado, 'Tipo do Solado'],
      [formatoBico, 'Formato do Bico'],
      ...(getCorSolaOptions(modelo, solado, formatoBico) !== null ? [[corSola, 'Cor da Sola'] as [string, string]] : []),
      ...(getCorViraOptions(modelo, solado).length > 0 ? [[corVira, 'Cor da Vira'] as [string, string]] : []),
    ];
    const missing = required.filter(([val]) => !val);
    if (missing.length > 0) {
      toast.error(`Preencha os campos obrigatórios: ${missing.map(([, l]) => l).join(', ')}`);
      return;
    }
    // Validate bordado variado descriptions
    const variadoChecks: [string[], string, string][] = [
      [bordadoCano, bordadoVariadoDescCano, 'Descrição do Bordado Variado (Cano)'],
      [bordadoGaspea, bordadoVariadoDescGaspea, 'Descrição do Bordado Variado (Gáspea)'],
      [bordadoTaloneira, bordadoVariadoDescTaloneira, 'Descrição do Bordado Variado (Taloneira)'],
    ];
    const missingVariado = variadoChecks.filter(([sel, desc]) => sel.some(s => s.includes('Bordado Variado')) && !desc.trim());
    if (missingVariado.length > 0) {
      toast.error(`Preencha: ${missingVariado.map(([,, l]) => l).join(', ')}`);
      return;
    }
    // Cores obrigatórias quando a parte tem bordado / laser / recorte preenchido
    const corChecks: [boolean, string, string][] = [
      [bordadoCano.length > 0, corBordadoCano, 'Cor do Bordado do Cano'],
      [bordadoGaspea.length > 0, corBordadoGaspea, 'Cor do Bordado da Gáspea'],
      [bordadoTaloneira.length > 0, corBordadoTaloneira, 'Cor do Bordado da Taloneira'],
      [laserCano.length > 0, corBordadoLaserCano, 'Cor do Bordado (Cano)'],
      [laserGaspea.length > 0, corBordadoLaserGaspea, 'Cor do Bordado (Gáspea)'],
      [laserTaloneira.length > 0, corBordadoLaserTaloneira, 'Cor do Bordado (Taloneira)'],
      [!!recorteCano, corRecorteCano, 'Cor do Recorte (Cano)'],
      [!!recorteGaspea, corRecorteGaspea, 'Cor do Recorte (Gáspea)'],
      [!!recorteTaloneira, corRecorteTaloneira, 'Cor do Recorte (Taloneira)'],
    ];
    const missingCor = corChecks.filter(([ativo, val]) => ativo && !val.trim());
    if (missingCor.length > 0) {
      toast.error(`Preencha: ${missingCor.map(([,, l]) => l).join(', ')}`);
      return;
    }
    // Validate toggle descriptions (TEM requires description)
    const toggleChecks: [boolean, string, string][] = [
      [sobMedida, sobMedidaDesc, 'Sob Medida'],
      [nomeBordado, nomeBordadoDesc, 'Nome Bordado'],
      [pintura, pinturaDesc, 'Pintura'],
      [estampa, estampaDesc, 'Estampa'],
      [trice, triceDesc, 'Tricê'],
      [tiras, tirasDesc, 'Tiras'],
    ];
    const missingDesc = toggleChecks.filter(([active, desc]) => active && !desc.trim());
    if (missingDesc.length > 0) {
      toast.error(`Preencha a descrição de: ${missingDesc.map(([,, l]) => l).join(', ')}`);
      return;
    }
    if (!fotoUrl.trim()) {
      toast.error(reposicaoAtiva ? 'Produto existente sem foto. Cadastre a foto na página Estoque antes de criar a reposição.' : 'Cole o link da foto de referência!');
      return;
    }
    setShowMirror(true);
  };

  const buildOrderData = () => {
    const tpl = appliedTemplateRef.current;
    let templateSku: string | null = null;
    if (tpl && vendedorSelecionado !== 'Estoque') {
      const grade = (tpl.tamanhosSkus || []).find(
        t => (t.tamanho || '').trim().toLowerCase() === (tamanho || '').trim().toLowerCase(),
      );
      templateSku = (grade?.sku || tpl.sku || '').trim() || null;
    }
    return {
    cliente: vendedorSelecionado === 'Estoque' ? '' : cliente.trim(),
    clienteWhatsapp: vendedorSelecionado === 'Estoque' ? undefined : (clienteWhatsapp.trim() || undefined),
    vendedor: isAdmin ? vendedorSelecionado : (user?.nomeCompleto || ''),
    nomeProdutoEstoque: vendedorSelecionado === 'Estoque' ? nomeProdutoEstoque.trim() : undefined,
    skuEstoque: reposicaoAtiva ? skuReposicao(reposicaoProdutos, tamanho) : undefined,
    templateNome: tpl && vendedorSelecionado !== 'Estoque' ? tpl.nome : undefined,
    templateSku: templateSku || undefined,
    genero, modelo, sobMedida, sobMedidaDesc,
    solado, formatoBico, quantidade: 1,
    // Modelo v2: preco gravado é o TOTAL FINAL (sem desconto na criação — desconto vem depois pelo detalhe).
    preco: total, precoMigradoV2: true,
    temLaser: hasAnyLaser, fotos: reposicaoAtiva ? (reposicaoProdutos[0]?.foto_url ? [reposicaoProdutos[0].foto_url] : []) : fotos,
    couroGaspea: tipoCouroGaspea, couroCano: tipoCouroCano, couroTaloneira: tipoCouroTaloneira,
    corCouroGaspea, corCouroCano, corCouroTaloneira,
    bordadoCano: bordadoCano.join(', '), bordadoGaspea: bordadoGaspea.join(', '),
    bordadoTaloneira: bordadoTaloneira.join(', '),
    corBordadoCano, corBordadoGaspea, corBordadoTaloneira,
    bordadoVariadoDescCano, bordadoVariadoDescGaspea, bordadoVariadoDescTaloneira,
    nomeBordadoDesc: nomeBordado ? nomeBordadoDesc : '',
    laserCano: laserCano.map(l => l === 'Outro' && laserOutroCanoText ? laserOutroCanoText : l).join(', '), corGlitterCano,
    laserGaspea: laserGaspea.map(l => l === 'Outro' && laserOutroGaspeaText ? laserOutroGaspeaText : l).join(', '), corGlitterGaspea,
    laserTaloneira: laserTaloneira.map(l => l === 'Outro' && laserOutroTaloneiraText ? laserOutroTaloneiraText : l).join(', '), corGlitterTaloneira,
    pintura: pintura ? 'Sim' : '', pinturaDesc,
    estampa: estampa ? 'Sim' : '', estampaDesc,
    corLinha, corBorrachinha,
    trisce: trice ? 'Sim' : 'Não', triceDesc,
    tiras: tiras ? 'Sim' : 'Não', tirasDesc,
    metais: areaMetal, tipoMetal: [...tipoMetal, ...(bolaGrande ? [`Bola Grande:${bolaGrandeQtd}`] : [])].join(', '), corMetal,
    strassQtd: strass ? strassQtd : 0,
    cruzMetalQtd: cruzMetal ? cruzMetalQtd : 0,
    bridaoMetalQtd: bridaoMetal ? bridaoMetalQtd : 0,
    acessorios: acessorios.join(', '),
    desenvolvimento, observacao,
    corVira, corVivo, viesPontaCano, corSola,
    forma: getForma(modelo, formatoBico),
    costuraAtras: costuraAtras ? 'Sim' : '',
    carimbo, carimboDesc,
    adicionalDesc, adicionalValor: adicionalValor > 0 ? adicionalValor : 0,
    personalizacaoNome: nomeBordado ? nomeBordadoDesc : '',
    personalizacaoBordado: '',
    recorteCano: recorteCano || null,
    recorteGaspea: recorteGaspea || null,
    recorteTaloneira: recorteTaloneira || null,
    corRecorteCano: recorteCano && corRecorteCano ? corRecorteCano : null,
    corRecorteGaspea: recorteGaspea && corRecorteGaspea ? corRecorteGaspea : null,
    corRecorteTaloneira: recorteTaloneira && corRecorteTaloneira ? corRecorteTaloneira : null,
    extraDetalhes: {
      ...(reposicaoAtiva && reposicaoProdutos[0] ? { estoque_reposicao_id: reposicaoProdutos[0].id } : {}),
      cavaloMetal, cavaloMetalQtd: cavaloMetal ? cavaloMetalQtd : 0,
      bolaGrandeQtd: bolaGrande ? bolaGrandeQtd : 0,
      franja, franjaCouro, franjaCor,
      corrente, correnteCor,
      corBordadoLaserCano, corBordadoLaserGaspea, corBordadoLaserTaloneira,
      desenvBordado, desenvBordadoDesc: desenvBordado ? desenvBordadoDesc : '',
      desenvLaser, desenvLaserDesc: desenvLaser ? desenvLaserDesc : '',
      desenvEstampa, desenvEstampaDesc: desenvEstampa ? desenvEstampaDesc : '',
    },
    };
  };



  const resetForm = () => {
    setReposicaoConfirmada(false); setReposicaoProdutos([]); setMatchedExistingSku(null); setNomeProdutoEstoque(''); setReposicaoPopup(false);
    setVendedorSelecionado(isAdminProducao ? '' : (user?.nomeCompleto || ''));
    setNumeroPedido('');
    setCliente('');
    setTamanho(''); setGenero(''); setModelo('');
    setSobMedida(false); setSobMedidaDesc('');
    setAcessorios([]);
    setTipoCouroCano(''); setCorCouroCano('');
    setTipoCouroGaspea(''); setCorCouroGaspea('');
    setTipoCouroTaloneira(''); setCorCouroTaloneira('');
    setDesenvolvimento('');
    setDesenvBordado(false); setDesenvBordadoDesc('');
    setDesenvLaser(false); setDesenvLaserDesc('');
    setDesenvEstampa(false); setDesenvEstampaDesc('');
    setBordadoCano([]); setCorBordadoCano('');
    setBordadoGaspea([]); setCorBordadoGaspea('');
    setBordadoTaloneira([]); setCorBordadoTaloneira('');
    setBordadoVariadoDescCano(''); setBordadoVariadoDescGaspea(''); setBordadoVariadoDescTaloneira('');
    setNomeBordado(false); setNomeBordadoDesc('');
    setLaserCano([]); setCorGlitterCano('');
    setLaserGaspea([]); setCorGlitterGaspea('');
    setLaserTaloneira([]); setCorGlitterTaloneira('');
    setCorBordadoLaserCano(''); setCorBordadoLaserGaspea(''); setCorBordadoLaserTaloneira('');
    setLaserOutroCanoText(''); setLaserOutroGaspeaText(''); setLaserOutroTaloneiraText('');
    setPintura(false); setPinturaDesc('');
    setEstampa(false); setEstampaDesc('');
    setCorLinha(''); setCorBorrachinha(''); setCorVivo(''); setViesPontaCano('');
    setAreaMetal(''); setTipoMetal([]); setCorMetal('');
    setStrass(false); setStrassQtd(0);
    setBolaGrande(false); setBolaGrandeQtd(0);
    setCruzMetal(false); setCruzMetalQtd(0);
    setBridaoMetal(false); setBridaoMetalQtd(0);
    setCavaloMetal(false); setCavaloMetalQtd(0);
    setTrice(false); setTriceDesc('');
    setTiras(false); setTirasDesc('');
    setFranja(false); setFranjaCouro(''); setFranjaCor('');
    setCorrente(false); setCorrenteCor('');
    setSolado(''); setFormatoBico(''); setCorSola(''); setCorVira('');
    setCosturaAtras(false);
    setCarimbo(''); setCarimboDesc('');
    setAdicionalDesc(''); setAdicionalValor(0);
    setObservacao('');
    setFotoUrl('');
    setRecorteCano(''); setCorRecorteCano('');
    setRecorteGaspea(''); setCorRecorteGaspea('');
    setRecorteTaloneira(''); setCorRecorteTaloneira('');
    setGradeItems([]);
    setShowMirror(false);
    setDraftId('');
    appliedTemplateRef.current = null;
  };

  const confirmOrder = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (vendedorSelecionado === 'Estoque') {
        const produtos = await buscarReposicaoEstoque(nomeProdutoEstoque);
        if (produtos.length && !reposicaoAtiva) {
          setReposicaoProdutos(produtos); setReposicaoPopup(true); setShowMirror(false); return;
        }
        if (reposicaoAtiva && !produtos.length) { toast.error('O cadastro de origem não foi encontrado no estoque. Confira o produto antes de salvar.'); return; }
      }
      // "Estoque já criado" força fluxo de criação direta no estoque
      const forceEstoquePronto = estoqueJaCriado && vendedorSelecionado === 'Estoque';
      const effectiveEstoquePronto = estoquePronto || forceEstoquePronto;
      const isGradeVendedor = (isAdmin && (vendedorSelecionado === 'Estoque' || vendedorSelecionado === 'Juliana Cristina Ribeiro')) || isVendedorComum;
      const isEstoqueGrade = isGradeVendedor && gradeItems.length > 0;

      // Helper: aplica flag estoque_pronto + status Baixa Estoque e cria estoque diretamente
      const finalizeEstoquePronto = async (numeros: string[]) => {
        if (numeros.length === 0) return;
        // slugify helper para SKU derivado quando não informado
        const slug = (s: string) => (s || '')
          .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
          .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const { data: rows } = await supabase.from('orders').select('id, numero, sku_estoque, tamanho, modelo, nome_produto_estoque').in('numero', numeros);
        if (!rows || rows.length === 0) return;
        // Backfill SKU derivado quando faltar
        for (const r of rows) {
          if (!r.sku_estoque || !r.sku_estoque.trim()) {
            const base = slug(r.nome_produto_estoque || r.modelo || 'produto');
            const sku = `${base}-${r.tamanho || ''}`.replace(/-$/,'');
            await supabase.from('orders').update({ sku_estoque: sku }).eq('id', r.id);
          }
        }
        // Marca como estoque_pronto + Baixa Estoque
        await supabase.from('orders')
          .update({ estoque_pronto: true, status: 'Baixa Estoque' } as any)
          .in('id', rows.map(r => r.id));
        // Cria estoque para cada
        for (const r of rows) {
          const { error: rpcErr } = await (supabase.rpc as any)('criar_estoque_produto', { _order_id: r.id });
          if (rpcErr) console.error('criar_estoque_produto err', r.id, rpcErr);
        }
      };

      if (isEstoqueGrade) {
        const orderData = buildOrderData() as any;
        // Separa itens com quantidade > 0 (fluxo normal via pedidos) dos itens qty = 0 (pré-cadastro direto no estoque)
        const itemsComQtd = gradeItems.filter(i => i.quantidade > 0);
        const itemsZerados = gradeItems.filter(i => i.quantidade === 0);
        let numeroSalvo = numeroPedido.trim();
        let numsCriados: string[] = [];

        if (itemsComQtd.length > 0) {
          // Fluxo padrão precisa de um número base
          if (!numeroSalvo) { toast.error('Preencha o número base do pedido para tamanhos com quantidade > 0.'); setSubmitting(false); return; }
          const ok = await addOrderBatch(orderData, itemsComQtd, numeroSalvo);
          if (!ok) { setSubmitting(false); return; }
          const sorted = [...itemsComQtd].sort((a, b) => Number(a.tamanho) - Number(b.tamanho));
          for (const item of sorted) {
            for (let i = 0; i < item.quantidade; i++) {
              numsCriados.push(`${numeroSalvo}${item.tamanho}${String(i + 1).padStart(2, '0')}`);
            }
          }
        }

        // Pré-cadastro direto no estoque para tamanhos com quantidade 0
        if (itemsZerados.length > 0 && forceEstoquePronto) {
          const slug = (s: string) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
          const baseName = nomeProdutoEstoque.trim() || modelo || 'produto';
          const produtoOrigem = reposicaoProdutos[0];
          const skuBase = produtoOrigem && reposicaoAtiva ? raizSkuEstoque(produtoOrigem.sku_base, produtoOrigem.tamanho) : slug(baseName);
          const rowsToInsert = itemsZerados.map(it => ({
            nome: baseName,
            sku_base: (it.sku?.trim() || `${skuBase}-${it.tamanho}`),
            tamanho: it.tamanho,
            quantidade: 0,
            preco: Number((orderData as any).preco) || 0,
            foto_url: (orderData as any).fotos?.[0] || null,
            ficha_snapshot: {
              // Identificação básica
              modelo: orderData.modelo || null,
              genero: orderData.genero || null,
              // Solado / bico / cores externas
              solado: orderData.solado || null,
              formato_bico: orderData.formatoBico || null,
              cor_sola: orderData.corSola || null,
              cor_vira: orderData.corVira || null,
              // Couros
              tipo_couro_cano: orderData.tipoCouroCano || null,
              cor_couro_cano: orderData.corCouroCano || null,
              tipo_couro_gaspea: orderData.tipoCouroGaspea || null,
              cor_couro_gaspea: orderData.corCouroGaspea || null,
              tipo_couro_taloneira: orderData.tipoCouroTaloneira || null,
              cor_couro_taloneira: orderData.corCouroTaloneira || null,
              // Bordados (+ cores e desc variado)
              bordado_cano: (orderData as any).bordadoCano || null,
              bordado_gaspea: (orderData as any).bordadoGaspea || null,
              bordado_taloneira: (orderData as any).bordadoTaloneira || null,
              cor_bordado_cano: (orderData as any).corBordadoCano || null,
              cor_bordado_gaspea: (orderData as any).corBordadoGaspea || null,
              cor_bordado_taloneira: (orderData as any).corBordadoTaloneira || null,
              bordado_variado_desc_cano: (orderData as any).bordadoVariadoDescCano || null,
              bordado_variado_desc_gaspea: (orderData as any).bordadoVariadoDescGaspea || null,
              bordado_variado_desc_taloneira: (orderData as any).bordadoVariadoDescTaloneira || null,
              // Recortes
              recorte_cano: (orderData as any).recorteCano || null,
              recorte_gaspea: (orderData as any).recorteGaspea || null,
              recorte_taloneira: (orderData as any).recorteTaloneira || null,
              cor_recorte_cano: (orderData as any).corRecorteCano || null,
              cor_recorte_gaspea: (orderData as any).corRecorteGaspea || null,
              cor_recorte_taloneira: (orderData as any).corRecorteTaloneira || null,
              // Personalização / nome
              personalizacao_nome: (orderData as any).personalizacaoNome || null,
              personalizacao_bordado: (orderData as any).personalizacaoBordado || null,
              nome_bordado_desc: (orderData as any).nomeBordadoDesc || null,
              // Laser + Glitter
              tem_laser: (orderData as any).temLaser || false,
              laser_cano: (orderData as any).laserCano || null,
              laser_gaspea: (orderData as any).laserGaspea || null,
              laser_taloneira: (orderData as any).laserTaloneira || null,
              cor_glitter_cano: (orderData as any).corGlitterCano || null,
              cor_glitter_gaspea: (orderData as any).corGlitterGaspea || null,
              cor_glitter_taloneira: (orderData as any).corGlitterTaloneira || null,
              // Pintura / estampa
              pintura: (orderData as any).pintura || null,
              pintura_desc: (orderData as any).pinturaDesc || null,
              estampa: (orderData as any).estampa || null,
              estampa_desc: (orderData as any).estampaDesc || null,
              // Extras diversos
              trisce: (orderData as any).trisce || null,
              trice_desc: (orderData as any).triceDesc || null,
              tiras: (orderData as any).tiras || null,
              tiras_desc: (orderData as any).tirasDesc || null,
              costura_atras: (orderData as any).costuraAtras || null,
              // Metais
              metais: (orderData as any).metais || null,
              tipo_metal: (orderData as any).tipoMetal || null,
              cor_metal: (orderData as any).corMetal || null,
              strass_qtd: (orderData as any).strassQtd || 0,
              cruz_metal_qtd: (orderData as any).cruzMetalQtd || 0,
              bridao_metal_qtd: (orderData as any).bridaoMetalQtd || 0,
              // Acessórios / Desenvolvimento / Sob Medida
              acessorios: (orderData as any).acessorios || null,
              desenvolvimento: (orderData as any).desenvolvimento || null,
              sob_medida: (orderData as any).sobMedida || false,
              sob_medida_desc: (orderData as any).sobMedidaDesc || null,
              // Pesponto / Carimbo / Vivo / Forma
              cor_linha: (orderData as any).corLinha || null,
              cor_borrachinha: (orderData as any).corBorrachinha || null,
              cor_vivo: (orderData as any).corVivo || null,
              vies_ponta_cano: orderData.viesPontaCano || null,
              forma: (orderData as any).forma || null,
              carimbo: (orderData as any).carimbo || null,
              carimbo_desc: (orderData as any).carimboDesc || null,
              // Adicional
              adicional_valor: (orderData as any).adicionalValor || 0,
              adicional_desc: (orderData as any).adicionalDesc || null,
              // Bloco extra (franja/corrente/cavalo/desenv*)
              extra_detalhes: (orderData as any).extraDetalhes || {},
            },
            ativo: true,
            ...(reposicaoAtiva && produtoOrigem ? { ficha_snapshot: produtoOrigem.ficha_snapshot } : {}),
          }));
          const novos = rowsToInsert.filter(r => !reposicaoAtiva || !reposicaoProdutos.some(p => p.sku_base === r.sku_base && p.tamanho === r.tamanho));
          if (novos.length) {
            const { error: insErr } = await supabase.from('estoque_produtos').insert(novos);
            if (insErr) throw insErr;
          }
        }

        const totalPedidos = itemsComQtd.reduce((s, i) => s + i.quantidade, 0);
        if (draftId) deleteDraft(draftId);
        if (effectiveEstoquePronto) {
          if (numsCriados.length > 0) await finalizeEstoquePronto(numsCriados);
          toast.success(`Estoque atualizado: ${totalPedidos} pedido(s) + ${itemsZerados.length} tamanho(s) sem quantidade.`, { position: 'bottom-right' });
          resetForm();
          navigate('/estoque');
          return;
        }
        toast.success(`Grade ${numeroSalvo} criada! ${totalPedidos} pedidos lançados em Meus Pedidos.`, { position: 'bottom-right' });
        if (comprarMode && onComprarSaved) onComprarSaved();
        else resetForm();
      } else {
        const success = await addOrder({
          ...buildOrderData(),
          numeroPedido: numeroPedido.trim(),
          tamanho,
        } as any);
        if (success) {
          if (draftId) deleteDraft(draftId);
          const numeroSalvo = numeroPedido.trim() || '(novo)';
          if (effectiveEstoquePronto && numeroSalvo !== '(novo)') {
            await finalizeEstoquePronto([numeroSalvo]);
            toast.success(`Estoque criado a partir do pedido ${numeroSalvo}.`, { position: 'bottom-right' });
            resetForm();
            navigate('/estoque');
            return;
          }
          // === Pós-save Bagy: liga pedido criado ao item Bagy + enfileira "production" ===
          const bp = bagyPrefillRef.current;
          if (bp && numeroSalvo && numeroSalvo !== '(novo)') {
            try {
              const { data: ord, error: ordErr } = await supabase
                .from('orders').select('id').eq('numero', numeroSalvo).maybeSingle();
              if (ordErr) throw ordErr;
              if (ord?.id) {
                const { error: e1 } = await supabase
                  .from('orders').update({ bagy_order_id: bp.bagyOrderId } as any).eq('id', ord.id);
                if (e1) throw e1;
                toast.success('Ficha criada e Bagy será atualizada para "Em Produção".');
              }
            } catch (e: any) {
              console.error('bagy post-save err', e);
              toast.error('Pedido salvo, mas falhou ao vincular com Bagy: ' + (e?.message || 'erro desconhecido'));
            }
            bagyPrefillRef.current = null;
          }
          toast.success(`Pedido ${numeroSalvo} lançado em Meus Pedidos!`, { position: 'bottom-right' });
          if (embedded && onBagySaved) {
            onBagySaved();
          } else if (comprarMode && onComprarSaved) {
            onComprarSaved();
          } else {
            resetForm();
          }

        } else {
          toast.error(lastAddOrderErrorMessage());
        }
      }
    } catch (err) {
      console.error('confirmOrder error:', err);
      toast.error('Erro inesperado ao salvar o pedido.');
    } finally {
      setSubmitting(false);
      setEstoquePronto(false); setEstoqueJaCriado(false);
    }
  };


  saveDraftRef.current = () => handleSaveDraft();
  resetFormRef.current = () => resetForm();

  const handleSaveDraft = () => {
    if (!user) return;
    if (!numeroPedido.trim() && !cliente.trim()) {
      toast.error('Preencha o Número do Pedido ou o Cliente para salvar o rascunho.');
      return;
    }
    const id = draftId || `draft-${Date.now()}`;
    const form: Record<string, string> = {
      tamanho, genero, modelo, sobMedidaDesc,
      acessorios: acessorios.join('||'),
      tipoCouroCano, corCouroCano, tipoCouroGaspea, corCouroGaspea, tipoCouroTaloneira, corCouroTaloneira,
      desenvolvimento,
      desenvBordado: String(desenvBordado), desenvBordadoDesc,
      desenvLaser: String(desenvLaser), desenvLaserDesc,
      desenvEstampa: String(desenvEstampa), desenvEstampaDesc,
      bordadoCano: bordadoCano.join('||'), corBordadoCano,
      bordadoGaspea: bordadoGaspea.join('||'), corBordadoGaspea,
      bordadoTaloneira: bordadoTaloneira.join('||'), corBordadoTaloneira,
      bordadoVariadoDescCano, bordadoVariadoDescGaspea, bordadoVariadoDescTaloneira,
      nomeBordado: String(nomeBordado), nomeBordadoDesc,
      laserCano: laserCano.join('||'), corGlitterCano,
      laserGaspea: laserGaspea.join('||'), corGlitterGaspea,
      laserTaloneira: laserTaloneira.join('||'), corGlitterTaloneira,
      laserOutroCanoText, laserOutroGaspeaText, laserOutroTaloneiraText,
      pintura: String(pintura), pinturaDesc,
      estampa: String(estampa), estampaDesc,
      corLinha, corBorrachinha, corVivo, viesPontaCano,
      areaMetal, tipoMetal: [...tipoMetal, ...(bolaGrande ? [`Bola Grande:${bolaGrandeQtd}`] : [])].join('||'), corMetal,
      strass: String(strass), strassQtd: String(strassQtd),
      bolaGrande: String(bolaGrande), bolaGrandeQtd: String(bolaGrandeQtd),
      cruzMetal: String(cruzMetal), cruzMetalQtd: String(cruzMetalQtd),
      bridaoMetal: String(bridaoMetal), bridaoMetalQtd: String(bridaoMetalQtd),
      cavaloMetal: String(cavaloMetal), cavaloMetalQtd: String(cavaloMetalQtd),
      trice: String(trice), triceDesc,
      tiras: String(tiras), tirasDesc,
      franja: String(franja), franjaCouro, franjaCor,
      corrente: String(corrente), correnteCor,
      corBordadoLaserCano, corBordadoLaserGaspea, corBordadoLaserTaloneira,
      solado, formatoBico, corSola, corVira, costuraAtras: String(costuraAtras),
      carimbo, carimboDesc,
      adicionalDesc, adicionalValor: String(adicionalValor),
      observacao,
      cliente,
    };
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
    saveDraft({ id, userId: user.id, savedAt: now.toISOString(), form, sobMedida, quantidade: 1, numeroPedido, cliente, fotos });
    setDraftId(id);
    toast.success('Rascunho salvo!');
  };



  /* ───── price breakdown para o espelho (espelha OrderDetailPage) ───── */
  const mirrorPriceItems: [string, number][] = (() => {
    const items: [string, number][] = [];
    if (modeloPreco) items.push(['Modelo: ' + modelo, modeloPreco]);
    if (sobMedida) items.push(['Sob Medida', SOB_MEDIDA_PRECO]);
    acessorios.forEach(a => {
      const p = findFichaPrice(a, 'acessorios') ?? ACESSORIOS.find(x => x.label === a)?.preco;
      if (p) items.push([a, p]);
    });
    [
      [tipoCouroCano, 'couro_cano'] as const,
      [tipoCouroGaspea, 'couro_gaspea'] as const,
      [tipoCouroTaloneira, 'couro_taloneira'] as const,
    ].forEach(([t, cat]) => {
      if (!t) return;
      const p = findFichaPrice(t, cat) ?? COURO_PRECOS[t] ?? 0;
      if (p) items.push(['Couro: ' + t, p]);
    });
    if (desenvLegacyPreco) items.push(['Desenvolvimento: ' + desenvolvimento, desenvLegacyPreco]);
    const bordadoTriples: [string[], string, { label: string; preco: number }[]][] = [
      [bordadoCano, 'bordado_cano', BORDADOS_CANO],
      [bordadoGaspea, 'bordado_gaspea', BORDADOS_GASPEA],
      [bordadoTaloneira, 'bordado_taloneira', BORDADOS_TALONEIRA],
    ];
    bordadoTriples.forEach(([arr, cat, fallback]) => {
      arr.forEach(b => {
        const p = findPrice(b, cat, fallback);
        if (p) items.push([b, p]);
      });
    });
    if (nomeBordado) items.push(['Nome Bordado', NOME_BORDADO_PRECO]);
    if (desenvBordado) items.push([`Desenvolvimento Bordado${desenvBordadoDesc ? ': ' + desenvBordadoDesc : ''}`, 50]);
    if (laserCano.length) items.push(['Laser Cano', laserCanoPreco || LASER_CANO_PRECO]);
    if (corGlitterCano) items.push(['Glitter/Tecido Cano', GLITTER_CANO_PRECO]);
    if (laserGaspea.length) items.push(['Laser Gáspea', laserGaspeaPreco || LASER_GASPEA_PRECO]);
    if (corGlitterGaspea) items.push(['Glitter/Tecido Gáspea', GLITTER_GASPEA_PRECO]);
    if (laserTaloneira.length) items.push(['Laser Taloneira', LASER_TALONEIRA_PRECO]);
    if (corGlitterTaloneira) items.push(['Glitter/Tecido Taloneira', GLITTER_TALONEIRA_PRECO]);
    // Recortes (preço configurável via admin — ficha_variacoes)
    if (recorteCano) {
      const p = findPrice(recorteCano, 'recorte_cano', []);
      if (p) items.push(['Recorte Cano: ' + recorteCano, p]);
    }
    if (recorteGaspea) {
      const p = findPrice(recorteGaspea, 'recorte_gaspea', []);
      if (p) items.push(['Recorte Gáspea: ' + recorteGaspea, p]);
    }
    if (recorteTaloneira) {
      const p = findPrice(recorteTaloneira, 'recorte_taloneira', []);
      if (p) items.push(['Recorte Taloneira: ' + recorteTaloneira, p]);
    }
    if (viesPreco) items.push(['Viés ponta cano: ' + viesPontaCano, viesPreco]);
    if (pintura) items.push(['Pintura', getDynamicUnitPrice('pintura', PINTURA_PRECO)]);
    if (desenvLaser) items.push([`Desenvolvimento Laser${desenvLaserDesc ? ': ' + desenvLaserDesc : ''}`, 100]);
    if (estampa) items.push(['Estampa', getDynamicUnitPrice('estampa', ESTAMPA_PRECO)]);
    if (desenvEstampa) items.push([`Desenvolvimento Estampa${desenvEstampaDesc ? ': ' + desenvEstampaDesc : ''}`, 150]);
    if (areaMetalPreco) items.push(['Área Metal: ' + areaMetal, areaMetalPreco]);
    if (strass && strassQtd) items.push([`Strass (${strassQtd} un.)`, strassQtd * getDynamicUnitPrice('strass', STRASS_PRECO)]);
    if (bolaGrande && bolaGrandeQtd) items.push([`Bola Grande (${bolaGrandeQtd} un.)`, bolaGrandeQtd * getDynamicUnitPrice('bola_grande', BOLA_GRANDE_PRECO)]);
    if (cruzMetal && cruzMetalQtd) items.push([`Cruz metal (${cruzMetalQtd} un.)`, cruzMetalQtd * getDynamicUnitPrice('cruz_metal', CRUZ_METAL_PRECO)]);
    if (bridaoMetal && bridaoMetalQtd) items.push([`Bridão metal (${bridaoMetalQtd} un.)`, bridaoMetalQtd * getDynamicUnitPrice('bridao_metal', BRIDAO_METAL_PRECO)]);
    if (cavaloMetal && cavaloMetalQtd) items.push([`Cavalo metal (${cavaloMetalQtd} un.)`, cavaloMetalQtd * getDynamicUnitPrice('cavalo_metal', CAVALO_METAL_PRECO)]);
    if (trice) items.push(['Tricê', getDynamicUnitPrice('trice', TRICE_PRECO)]);
    if (tiras) items.push(['Tiras', getDynamicUnitPrice('tiras', TIRAS_PRECO)]);
    if (franja) items.push(['Franja', getDynamicUnitPrice('franja', FRANJA_PRECO)]);
    if (corrente) items.push(['Corrente', getDynamicUnitPrice('corrente', CORRENTE_PRECO)]);
    if (soladoPreco) items.push(['Solado: ' + solado, soladoPreco]);
    if (corSolaPreco) items.push(['Cor Sola: ' + corSola, corSolaPreco]);
    if (corViraPreco) items.push(['Cor Vira: ' + corVira, corViraPreco]);
    if (costuraAtras) items.push(['Costura Atrás', getDynamicUnitPrice('costura_atras', COSTURA_ATRAS_PRECO)]);
    if (carimboPreco && carimbo) items.push([carimbo, carimboPreco]);
    if (adicionalValor && adicionalValor > 0) items.push(['Adicional: ' + (adicionalDesc || ''), adicionalValor]);
    return items;
  })();
  const mirrorSubtotal = mirrorPriceItems.reduce((s, [, v]) => s + v, 0);

  /* ───── mirror data agrupado por categoria (espelho da ficha) ───── */
  const filterRows = (arr: [string, string][]): [string, string][] => arr.filter(([, v]) => v && String(v).trim() !== '');
  const mirrorGrouped: { categoria: string; itens: [string, string][] }[] = [
    {
      categoria: 'Identificação',
      itens: filterRows([
        ['Vendedor', isAdmin ? vendedorSelecionado : (user?.nomeCompleto || '')],
        ['Número do Pedido', numeroPedido],
        ['Cliente', cliente],
        ['Tamanho', tamanho ? `${tamanho}${genero ? ' — ' + genero : ''}` : ''],
        ['Modelo', modelo],
        ['Sob Medida', sobMedida ? `Sim${sobMedidaDesc ? ' — ' + sobMedidaDesc : ''}` : ''],
        ['Desenvolvimento', desenvolvimento],
        ['Observação', observacao],
        ['Acessórios', acessorios.join(', ')],
      ]),
    },
    {
      categoria: 'Couros',
      itens: filterRows([
        ['Tipo Couro Cano', tipoCouroCano],
        ['Cor Couro Cano', corCouroCano],
        ['Tipo Couro Gáspea', tipoCouroGaspea],
        ['Cor Couro Gáspea', corCouroGaspea],
        ['Tipo Couro Taloneira', tipoCouroTaloneira],
        ['Cor Couro Taloneira', corCouroTaloneira],
      ]),
    },
    {
      categoria: 'Bordados',
      itens: filterRows([
        ['Bordado Cano', bordadoCano.join(', ')],
        ['Cor Bordado Cano', corBordadoCano],
        ['Bordado Gáspea', bordadoGaspea.join(', ')],
        ['Cor Bordado Gáspea', corBordadoGaspea],
        ['Bordado Taloneira', bordadoTaloneira.join(', ')],
        ['Cor Bordado Taloneira', corBordadoTaloneira],
        ['Nome Bordado', nomeBordado ? nomeBordadoDesc || 'Sim' : ''],
        ['Desenv. Bordado', desenvBordado ? `Sim${desenvBordadoDesc ? ' — ' + desenvBordadoDesc : ''} (R$50)` : ''],
      ]),
    },
    {
      categoria: 'Laser e Recortes',
      itens: filterRows([
        ['Laser Cano', laserCano.join(', ')],
        ['Cor Glitter/Tecido Cano', corGlitterCano],
        ['Recorte Cano', recorteCano],
        ['Cor do Recorte Cano', recorteCano ? corRecorteCano : ''],
        ['Laser Gáspea', laserGaspea.join(', ')],
        ['Cor Glitter/Tecido Gáspea', corGlitterGaspea],
        ['Recorte Gáspea', recorteGaspea],
        ['Cor do Recorte Gáspea', recorteGaspea ? corRecorteGaspea : ''],
        ['Laser Taloneira', laserTaloneira.join(', ')],
        ['Cor Glitter/Tecido Taloneira', corGlitterTaloneira],
        ['Recorte Taloneira', recorteTaloneira],
        ['Cor do Recorte Taloneira', recorteTaloneira ? corRecorteTaloneira : ''],
        ['Cor Bordado Laser Cano', corBordadoLaserCano],
        ['Cor Bordado Laser Gáspea', corBordadoLaserGaspea],
        ['Cor Bordado Laser Taloneira', corBordadoLaserTaloneira],
        ['Pintura', pintura ? pinturaDesc || 'Sim' : ''],
        ['Desenv. Laser', desenvLaser ? `Sim${desenvLaserDesc ? ' — ' + desenvLaserDesc : ''} (R$100)` : ''],
        ['Estampa', estampa ? (estampaDesc ? `Sim — ${estampaDesc}` : 'Sim') : ''],
        ['Desenv. Estampa', desenvEstampa ? `Sim${desenvEstampaDesc ? ' — ' + desenvEstampaDesc : ''} (R$150)` : ''],
      ]),
    },
    {
      categoria: 'Pesponto',
      itens: filterRows([
        ['Cor da Linha', corLinha],
        ['Viés ponta cano', viesPontaCano],
        ...(!HIDE_PESPONTO_EXTRAS.includes(modelo) ? [
          ['Cor Borrachinha', corBorrachinha] as [string, string],
          ['Vivo lateral', corVivo] as [string, string],
        ] : []),
      ]),
    },
    {
      categoria: 'Metais',
      itens: filterRows([
        ['Área Metal', areaMetal],
        ['Tipo Metal', [...tipoMetal, ...(bolaGrande ? [`Bola Grande (${bolaGrandeQtd} un.)`] : [])].join(', ')],
        ['Cor Metal', corMetal],
        ['Strass', strass ? `${strassQtd} un.` : ''],
        ['Cruz (metal)', cruzMetal ? `${cruzMetalQtd} un.` : ''],
        ['Bridão (metal)', bridaoMetal ? `${bridaoMetalQtd} un.` : ''],
        ['Cavalo (metal)', cavaloMetal ? `${cavaloMetalQtd} un.` : ''],
      ]),
    },
    {
      categoria: 'Extras',
      itens: filterRows([
        ['Tricê', trice ? triceDesc || 'Sim' : ''],
        ['Tiras', tiras ? tirasDesc || 'Sim' : ''],
        ['Franja', franja ? `Sim${franjaCouro ? ' — ' + franjaCouro : ''}${franjaCor ? ' / ' + franjaCor : ''}` : ''],
        ['Corrente', corrente ? `Sim${correnteCor ? ' — ' + correnteCor : ''}` : ''],
      ]),
    },
    {
      categoria: 'Solados',
      itens: filterRows([
        ['Solado', solado],
        ['Formato do Bico', formatoBico],
        ['Cor da Sola', corSola],
        ['Cor da Vira', corVira],
        ['Costura Atrás', costuraAtras ? 'Sim' : ''],
      ]),
    },
    {
      categoria: 'Finalização',
      itens: filterRows([
        ['Carimbo a Fogo', carimbo ? `${carimbo}${carimboDesc ? ' — ' + carimboDesc : ''}` : ''],
        ['Adicional', adicionalDesc ? `${adicionalDesc}${adicionalValor > 0 ? ` — ${formatCurrency(adicionalValor)}` : ''}` : ''],
        ['Quantidade', '1'],
      ]),
    },
  ].filter(g => g.itens.length > 0);

  /* ───── select helper (usa o componente estável definido no módulo) ───── */
  fotoLookupHolder.fn = findFotoByName;

  /* ───── Espelhamento das cores dentro de Bordado / Laser / Recortes ─────
     A primeira parte preenchida da categoria vira sugestão para as outras
     partes que também estiverem marcadas como "tem". */
  type CorGrupo = 'bordado' | 'laser' | 'recorte';
  const gruposCor: Record<CorGrupo, { key: string; valor: string; set: (v: string) => void; ativo: boolean }[]> = {
    bordado: [
      { key: 'bordado_cano', valor: corBordadoCano, set: setCorBordadoCano, ativo: bordadoCano.length > 0 },
      { key: 'bordado_gaspea', valor: corBordadoGaspea, set: setCorBordadoGaspea, ativo: bordadoGaspea.length > 0 },
      { key: 'bordado_taloneira', valor: corBordadoTaloneira, set: setCorBordadoTaloneira, ativo: bordadoTaloneira.length > 0 },
    ],
    laser: [
      { key: 'laser_cano', valor: corBordadoLaserCano, set: setCorBordadoLaserCano, ativo: laserCano.length > 0 },
      { key: 'laser_gaspea', valor: corBordadoLaserGaspea, set: setCorBordadoLaserGaspea, ativo: laserGaspea.length > 0 },
      { key: 'laser_taloneira', valor: corBordadoLaserTaloneira, set: setCorBordadoLaserTaloneira, ativo: laserTaloneira.length > 0 },
    ],
    recorte: [
      { key: 'recorte_cano', valor: corRecorteCano, set: setCorRecorteCano, ativo: !!recorteCano },
      { key: 'recorte_gaspea', valor: corRecorteGaspea, set: setCorRecorteGaspea, ativo: !!recorteGaspea },
      { key: 'recorte_taloneira', valor: corRecorteTaloneira, set: setCorRecorteTaloneira, ativo: !!recorteTaloneira },
    ],
  };

  /** Preenche a cor da parte e espelha nas outras partes ativas ainda vazias. */
  const handleCorGrupo = (grupo: CorGrupo, key: string, v: string) => {
    const partes = gruposCor[grupo];
    partes.find(p => p.key === key)?.set(v);
    setCorSug(prev => ({ ...prev, [key]: false }));
    setUltimaCorGrupo(prev => ({ ...prev, [grupo]: v }));
    if (!v.trim()) return;
    const novos: Record<string, boolean> = {};
    partes.forEach(p => {
      if (p.key === key || !p.ativo) return;
      if (!p.valor.trim() || corSug[p.key]) { p.set(v); novos[p.key] = true; }
    });
    if (Object.keys(novos).length) setCorSug(prev => ({ ...prev, ...novos }));
  };

  // Ref alimentada a cada render; o efeito que usa isso fica no topo do componente.
  gruposCorRef.current = gruposCor;





  const currentFotoUrl = mode === 'template' ? tmpl.templateFotoUrl : fotoUrl;
  const showFotoPanel = mostrarFotoPainel && isHttpUrl(currentFotoUrl);

  const categoriasFicha = [
    { id: 'ficha-identificacao', label: 'Identificação' },
    { id: 'ficha-couros', label: 'Couros' },
    { id: 'ficha-pesponto', label: 'Pesponto' },
    { id: 'ficha-solado', label: 'Solado' },
    { id: 'ficha-bordado', label: 'Bordado' },
    { id: 'ficha-laser', label: 'Laser' },
    { id: 'ficha-recortes', label: 'Recortes' },
    { id: 'ficha-estampa', label: 'Estampa' },
    { id: 'ficha-metais', label: 'Metais' },
    { id: 'ficha-extras', label: 'Extras' },
    { id: 'ficha-adicional', label: 'Adicional' },
  ];

  const atalhosItens = [
    { combo: 'Enter', desc: 'Avança para o próximo campo' },
    { combo: 'Ctrl + S', desc: 'Salvar / criar pedido' },
    { combo: 'Ctrl + R', desc: 'Salvar como modelo rascunho' },
    { combo: 'Ctrl + L', desc: 'Limpar a ficha' },
    ...(podeEstoqueDireto ? [{ combo: 'Ctrl + E', desc: 'Criar como estoque pronto' }] : []),
    { combo: 'Ctrl + X', desc: 'Expandir campo de múltipla seleção' },
    { combo: 'Ctrl + M', desc: 'Ir para o menu de categorias' },
  ];

  const bootUnseenCount = tmpl.templates.filter(t => (t.form_data as any)?.__tipo !== 'cinto' && t.seen === false).length;

  const botaoLimpar = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        resetForm();
        toast.success('Ficha limpa.');
      }}
      title="Limpar todos os campos da ficha"
    >
      <Eraser size={16} /> Limpar
    </Button>
  );

  const botaoCriarModelo = (
    <Button type="button" variant="outline" size="sm" onClick={() => { setMode('template'); setProductChoice('bota'); }}>
      <Plus size={16} /> Criar Modelo
    </Button>
  );

  const botaoModelos = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="relative"
      onClick={async () => {
        if (user) { await tmpl.loadTemplates(user.id); }
        tmpl.setShowTemplates(true);
        tmpl.setTemplateSearch('');
        if (user) { await tmpl.markTemplatesAsSeen(user.id); }
      }}
    >
      <List size={16} /> Modelos
      {bootUnseenCount > 0 && (
        <span className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full text-[10px] font-bold min-w-[18px] h-[18px] flex items-center justify-center px-1">
          {bootUnseenCount}
        </span>
      )}
    </Button>
  );

  const botaoTrocarCinto = (
    <Button type="button" variant="outline" size="sm" onClick={() => navigate('/pedido-cinto')}>
      Trocar para Cinto
    </Button>
  );


  return (
    <FichaEditProvider fichaSlug="bota">
    <div className={`container mx-auto px-4 py-8 ${showFotoPanel ? 'max-w-6xl' : 'max-w-4xl'} transition-[max-width] duration-300`}>
      <FichaEditBar />
      <div className={`${comprarMode ? 'hidden' : ''} ${showFotoPanel ? 'grid lg:grid-cols-[minmax(0,1fr)_400px] gap-6 items-start' : ''}`}>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="min-w-0">


        <div className="flex flex-wrap items-center gap-3 mb-4">
          <h1 className="text-3xl font-display font-bold">
            {tmpl.isEditing ? 'Editar Modelo' : mode === 'template' ? 'Criar Modelo' : 'Ficha de Produção'}
          </h1>
          {mode === 'order' && !calcMode && (
            <div className="hidden lg:flex flex-wrap items-center gap-3">
              <Button type="button" variant="outline" size="sm" onClick={() => setAtalhosAberto(true)}>
                <Keyboard size={16} /> Atalhos
              </Button>
              {botaoLimpar}
              {botaoCriarModelo}
              {botaoModelos}
              {botaoTrocarCinto}
              <FichaEditToggle />
            </div>
          )}
          {mode === 'template' && (
            <Button type="button" variant="ghost" size="sm" onClick={() => { setMode('order'); tmpl.cancelEditing(); }}>
              Voltar para Pedido
            </Button>
          )}
        </div>

        {/* Mobile: botões fora da ficha, 2 por linha */}
        {mode === 'order' && !calcMode && (
          <div className="lg:hidden mb-4 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAtalhosAberto(true)}>
                <Keyboard size={16} /> Atalhos
              </Button>
              {botaoLimpar}
              {botaoCriarModelo}
              {botaoModelos}
              <Button type="button" variant="outline" size="sm" onClick={() => setMenuAberto(true)}>
                <List size={16} /> Menu
              </Button>
              {botaoTrocarCinto}
            </div>
            <div><FichaEditToggle /></div>
          </div>
        )}

        {/* Pop-up dos atalhos */}
        <Dialog open={atalhosAberto} onOpenChange={setAtalhosAberto}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Atalhos do teclado</DialogTitle></DialogHeader>
            <FichaAtalhosLista atalhos={atalhosItens} />
          </DialogContent>
        </Dialog>

        {/* Pop-up do menu de categorias (mobile) */}
        <Dialog open={menuAberto} onOpenChange={setMenuAberto}>
          <DialogContent className="max-w-sm">
            <DialogHeader><DialogTitle>Menu</DialogTitle></DialogHeader>
            <FichaCategoriaMenu items={categoriasFicha} variant="inline" onNavigate={() => setMenuAberto(false)} />
          </DialogContent>
        </Dialog>

        <div className="relative">
        <div className={calcMode ? "hidden" : "hidden min-[1500px]:block fixed left-4 top-28 z-30"}>
          <FichaCategoriaMenu menuRef={menuRef} items={categoriasFicha} className="block" />
        </div>
        <form ref={formRef} onSubmit={mode === 'template' ? (e) => { e.preventDefault(); tmpl.isEditing ? handleUpdateTemplate() : handleSaveTemplate(); } : handleSubmit} className="w-full min-w-0 bg-card rounded-xl p-6 md:p-8 western-shadow space-y-6">



          {/* Cabeçalho do Modelo (foto, nome, modelo+gênero, SKU base, tamanhos+SKU) */}
          {mode === 'template' && (
            <TemplateHeaderFields
              nome={tmpl.templateName}
              onNome={tmpl.setTemplateName}
              showModelo
              modelo={modelo}
              onModelo={handleModeloChange}
              modeloOptions={MODELOS.map(m => m.label)}
              genero={tmpl.templateGenero}
              onGenero={tmpl.setTemplateGenero}
              sku={tmpl.templateSku}
              onSku={tmpl.setTemplateSku}
              fotoUrl={tmpl.templateFotoUrl}
              onFotoUrl={v => { tmpl.setTemplateFotoUrl(v); if (isHttpUrl(v)) setMostrarFotoPainel(true); else setMostrarFotoPainel(false); }}
              tamanhosSkus={tmpl.templateTamanhosSkus}
              onTamanhosSkus={tmpl.setTemplateTamanhosSkus}
            />
          )}


          {/* IDENTIFICAÇÃO — campos principais + foto */}
          {mode === 'order' ? (
            <Section title="Identificação" id="ficha-identificacao">
              {/* Link da Foto de Referência (Drive) — primeiro campo */}
              <div>
                <label className={cls.label + ' inline-flex items-center'}>Link da Foto de Referência (Google Drive){!calcMode && <span className="text-destructive ml-0.5">*</span>}<FichaFieldControls labelText="Link da Foto de Referência" defaultTipo="texto" /></label>
                <div className="flex items-center gap-2">
                  <Link2 size={16} className="text-muted-foreground flex-shrink-0" />
                  <input
                    type="url"
                    value={fotoUrl}
                    readOnly={reposicaoAtiva}
                    onChange={e => { setFotoUrl(e.target.value); if (isHttpUrl(e.target.value)) setMostrarFotoPainel(true); }}
                    placeholder="Cole o link do Google Drive aqui..."
                    className={cls.input}
                  />
                  {fotoUrl && !reposicaoAtiva && (
                    <button type="button" onClick={() => { setFotoUrl(''); setMostrarFotoPainel(false); }} className="text-destructive hover:text-destructive/80">
                      <X size={16} />
                    </button>
                  )}
                </div>
                {fotoUrl && isHttpUrl(fotoUrl) && (
                  <button
                    type="button"
                    onClick={() => setMostrarFotoPainel(v => !v)}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    <ImageIcon size={14} /> {mostrarFotoPainel ? 'Esconder foto' : 'Ver foto'}
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className={cls.label + ' inline-flex items-center'}>Vendedor{!calcMode && <span className="text-destructive ml-0.5">*</span>}<FichaFieldControls labelText="Vendedor" defaultTipo="texto" /></label>
                  {isAdmin ? (
                    <select value={vendedorSelecionado} onChange={e => setVendedorSelecionado(e.target.value)} data-ficha-filled="false" className={cls.select} required={!calcMode}>
                      {isAdminProducao && !vendedorSelecionado && <option value="">Selecione um vendedor</option>}
                      {!isAdminProducao && !vendedorSelecionado && <option value="">Selecione...</option>}
                      {allProfiles.filter(p => !(isAdminProducao && p.nomeUsuario?.toLowerCase() === 'fernanda')).map(p => (
                        <option key={p.id} value={p.nomeCompleto}>{p.nomeCompleto}</option>
                      ))}
                      <option value="Estoque">Estoque</option>
                    </select>
                  ) : (
                    <input type="text" value={user?.nomeCompleto || ''} readOnly className={cls.input + ' opacity-70'} />
                  )}
                </div>
                <div>
                  <label className={cls.label + ' inline-flex items-center'}>Número do Pedido{!estoqueJaCriado && !calcMode && <span className="text-destructive ml-0.5">*</span>}<FichaFieldControls labelText="Número do Pedido" defaultTipo="texto" /></label>
                  <input type="text" value={numeroPedido} onChange={e => setNumeroPedido(numeroIsAuto ? garantirPrefixo(e.target.value, numeroPrefixo) : e.target.value)} placeholder={estoqueJaCriado ? 'Opcional (estoque pré-cadastro)' : 'Ex: 7E-20250001'} required={!calcMode && !estoqueJaCriado} className={`${cls.input} ${(orderDuplicate && !estoqueJaCriado) ? 'border-destructive' : ''}`} />
                  {orderDuplicate && !estoqueJaCriado && <p className="text-xs text-destructive mt-1">{DUPLICATE_MSG}</p>}
                  <div className="mt-1"><TrocaDevolucaoBanner numero={numeroPedido} /></div>
                </div>
                {vendedorSelecionado === 'Estoque' ? (
                  <div>
                    <label className={cls.label}>Nome do produto<span className="text-destructive ml-0.5">*</span></label>
                    <input
                      type="text"
                      value={nomeProdutoEstoque}
                      ref={nomeEstoqueRef}
                      readOnly={reposicaoAtiva}
                      onChange={e => setNomeProdutoEstoque(e.target.value)}
                      placeholder="Ex: Bota Country Marrom"
                      className={cls.input}
                    />
                    <p className="text-xs text-muted-foreground mt-1">Nome que aparecerá na página Estoque.</p>
                    {reposicaoAtiva && <p className="text-xs text-primary mt-1">Reposição — nome, foto e SKU seguem o cadastro existente.</p>}
                  </div>
                ) : (
                  <div>
                    <label className={cls.label + ' inline-flex items-center'}>Cliente{vendedorSelecionado === 'Juliana Cristina Ribeiro' && <span className="text-destructive ml-0.5">*</span>}<FichaFieldControls labelText="Cliente" defaultTipo="texto" /></label>
                    <input type="text" value={cliente} onChange={e => setCliente(e.target.value)} placeholder={vendedorSelecionado === 'Juliana Cristina Ribeiro' ? "Nome do cliente (obrigatório)" : "Nome do cliente (opcional)"} className={cls.input} />
                  </div>
                )}
              </div>

              {vendedorSelecionado === 'Estoque' && (
                <label className="flex items-start gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2 cursor-pointer">
                  <input type="checkbox" checked={estoqueJaCriado} onChange={e => setEstoqueJaCriado(e.target.checked)} className="mt-0.5" />
                  <span className="text-sm">
                    <span className="font-semibold">Estoque já criado</span> — dispensa número de pedido e permite tamanhos com quantidade <span className="font-mono">0</span> para pré-cadastro.
                  </span>
                </label>
              )}

              {vendedorSelecionado !== 'Estoque' && (user?.role === 'vendedor_comissao' || user?.role === 'admin_master') && (
                <div>
                  <label className={cls.label + ' inline-flex items-center'}>WhatsApp do Cliente <span className="text-xs font-normal text-muted-foreground">(opcional, para enviar link de rastreio)</span><FichaFieldControls labelText="WhatsApp do Cliente" defaultTipo="texto" /></label>
                  <input
                    type="tel"
                    value={clienteWhatsapp}
                    onChange={e => setClienteWhatsapp(maskPhoneBR(e.target.value))}
                    placeholder="(XX) XXXXX-XXXX"
                    className={cls.input}
                  />
                </div>
              )}

              <div className="grid sm:grid-cols-3 gap-4">
                {((isAdmin && (vendedorSelecionado === 'Estoque' || vendedorSelecionado === 'Juliana Cristina Ribeiro')) || isVendedorComum) ? (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className={cls.label + ' mb-0'}>{isVendedorComum && gradeItems.length === 0 ? 'Tamanho' : 'Tamanho / Grade'}{isVendedorComum && gradeItems.length === 0 && <span className="text-destructive ml-0.5">*</span>}</label>
                      {isVendedorComum && gradeItems.length === 0 && (
                        <button type="button" onClick={() => setShowGrade(true)} className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
                          <Grid3X3 size={12} /> Gerar Grade
                        </button>
                      )}
                    </div>
                    {gradeItems.length > 0 ? (
                      <button type="button" onClick={() => setShowGrade(true)} className="w-full bg-muted rounded-lg px-4 py-2.5 text-sm border border-border hover:border-primary text-left flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2">
                          <Grid3X3 size={14} className="text-primary" />
                          <span className="font-semibold">{gradeItems.length} tam.</span>
                          <span className="text-muted-foreground">({gradeItems.reduce((s, i) => s + i.quantidade, 0)} pedidos)</span>
                        </span>
                        <span className="text-xs text-primary font-medium">Editar</span>
                      </button>
                    ) : isVendedorComum ? (
                      <select
                        value={tamanho}
                        onChange={e => { const v = e.target.value; setTamanho(v); const allowed = getModelosForTamanho(v); if (modelo && !allowed.find(m => m.label === modelo)) { setModelo(''); setSolado(''); setFormatoBico(''); setCorSola(''); setCorVira(''); } else if (modelo && solado) { const bicos = getBicosForModeloSolado(modelo, solado, v); if (formatoBico && !bicos.includes(formatoBico)) { setFormatoBico(bicos.length === 1 ? bicos[0] : ''); setCorSola(''); } } }}
                        className={cls.select}
                        required
                      >
                        <option value="">Selecione...</option>
                        {TAMANHOS.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    ) : (
                      <button type="button" onClick={() => setShowGrade(true)} className="w-full bg-muted rounded-lg px-4 py-2.5 text-sm border border-dashed border-primary/50 hover:border-primary text-primary font-semibold flex items-center justify-center gap-2 transition-colors">
                        <Grid3X3 size={16} /> Gerar Grade
                      </button>
                    )}
                  </div>
                ) : (
                  <SelectField label="Tamanho" value={tamanho} onChange={v => { setTamanho(v); const allowed = getModelosForTamanho(v); if (modelo && !allowed.find(m => m.label === modelo)) { setModelo(''); setSolado(''); setFormatoBico(''); setCorSola(''); setCorVira(''); } else if (modelo && solado) { const bicos = getBicosForModeloSolado(modelo, solado, v); if (formatoBico && !bicos.includes(formatoBico)) { setFormatoBico(bicos.length === 1 ? bicos[0] : ''); setCorSola(''); } } }} options={TAMANHOS} required />
                )}
                <SelectField label="Gênero" value={genero} onChange={setGenero} options={GENEROS} required={!calcMode} />
                <SelectField label="Modelo" value={modelo} onChange={handleModeloChange} options={getModelosForTamanho(tamanho)} required />
              </div>

              <ToggleField label="Sob Medida (+R$50)" value={sobMedida} onChange={setSobMedida} textValue={sobMedidaDesc} onTextChange={setSobMedidaDesc} textPlaceholder="Descreva a medida..." />

              <div>
                <label className={cls.label}>Observação</label>
                <textarea value={observacao} onChange={e => setObservacao(e.target.value)} rows={3} className={cls.input + ' min-h-[80px]'} placeholder="Anotações adicionais..." />
              </div>
            </Section>
          ) : null}

          {/* COUROS */}
          {(() => {
            type Parte = 'Cano' | 'Gaspea' | 'Taloneira';
            const tipoGetSet: Record<Parte, [string, (v: string) => void]> = {
              Cano: [tipoCouroCano, setTipoCouroCano],
              Gaspea: [tipoCouroGaspea, setTipoCouroGaspea],
              Taloneira: [tipoCouroTaloneira, setTipoCouroTaloneira],
            };
            const corGetSet: Record<Parte, [string, (v: string) => void, string]> = {
              Cano: [corCouroCano, setCorCouroCano, 'couro_cano'],
              Gaspea: [corCouroGaspea, setCorCouroGaspea, 'couro_gaspea'],
              Taloneira: [corCouroTaloneira, setCorCouroTaloneira, 'couro_taloneira'],
            };
            const sugKeyTipo: Record<Parte, keyof CouroSug> = { Cano: 'tipoCano', Gaspea: 'tipoGaspea', Taloneira: 'tipoTaloneira' };
            const sugKeyCor: Record<Parte, keyof CouroSug> = { Cano: 'corCano', Gaspea: 'corGaspea', Taloneira: 'corTaloneira' };

            const handleTipoChange = (origem: Parte, v: string) => {
              const [, setSelf] = tipoGetSet[origem];
              setSelf(v);
              // limpa cor da própria parte se ficou incompatível
              const [corAtual, setCor, slugCorProp] = corGetSet[origem];
              const slugCouroProp = `couro_${origem.toLowerCase()}`;
              const slugCor = `cor_couro_${origem.toLowerCase()}`;
              if (corAtual && !getDynCoresCouro(v, slugCouroProp, slugCor).includes(corAtual)) setCor('');
              // limpa flag sugerido da origem (edição manual)
              setCouroSug(prev => ({ ...prev, [sugKeyTipo[origem]]: false }));
              if (!v) return;
              // propaga para as outras partes vazias
              const outras: Parte[] = (['Cano', 'Gaspea', 'Taloneira'] as Parte[]).filter(p => p !== origem);
              const novosSug: Partial<CouroSug> = {};
              outras.forEach(p => {
                const [val, setter] = tipoGetSet[p];
                if (!val) {
                  setter(v);
                  novosSug[sugKeyTipo[p]] = true;
                }
              });
              if (Object.keys(novosSug).length) setCouroSug(prev => ({ ...prev, ...novosSug }));
            };

            const handleCorChange = (origem: Parte, v: string) => {
              const [, setSelf] = corGetSet[origem];
              setSelf(v);
              setCouroSug(prev => ({ ...prev, [sugKeyCor[origem]]: false }));
              if (!v) return;
              const outras: Parte[] = (['Cano', 'Gaspea', 'Taloneira'] as Parte[]).filter(p => p !== origem);
              const novosSug: Partial<CouroSug> = {};
              outras.forEach(p => {
                const [valCor, setterCor] = corGetSet[p];
                if (valCor) return;
                const [tipoP] = tipoGetSet[p];
                const slugCouroP = `couro_${p.toLowerCase()}`;
                const slugCorP = `cor_couro_${p.toLowerCase()}`;
                const opcoes = getDynCoresCouro(tipoP, slugCouroP, slugCorP);
                if (opcoes.length === 0 || opcoes.includes(v)) {
                  setterCor(v);
                  novosSug[sugKeyCor[p]] = true;
                }
              });
              if (Object.keys(novosSug).length) setCouroSug(prev => ({ ...prev, ...novosSug }));
            };

            return (
              <Section title="Couros" id="ficha-couros">
                <div className="grid sm:grid-cols-2 gap-4">
                  <SelectField label="Tipo Couro do Cano" value={tipoCouroCano} onChange={v => handleTipoChange('Cano', v)} options={mergeFieldOptions('couro_cano', TIPOS_COURO as string[])} required suggested={!!couroSug.tipoCano && !!tipoCouroCano} />
                  <SelectField label="Cor Couro do Cano" value={corCouroCano} onChange={v => handleCorChange('Cano', v)} options={getDynCoresCouro(tipoCouroCano, 'couro_cano', 'cor_couro_cano')} required suggested={!!couroSug.corCano && !!corCouroCano} />
                  <SelectField label="Tipo Couro da Gáspea" value={tipoCouroGaspea} onChange={v => handleTipoChange('Gaspea', v)} options={mergeFieldOptions('couro_gaspea', TIPOS_COURO as string[])} required suggested={!!couroSug.tipoGaspea && !!tipoCouroGaspea} />
                  <SelectField label="Cor Couro da Gáspea" value={corCouroGaspea} onChange={v => handleCorChange('Gaspea', v)} options={getDynCoresCouro(tipoCouroGaspea, 'couro_gaspea', 'cor_couro_gaspea')} required suggested={!!couroSug.corGaspea && !!corCouroGaspea} />
                  <SelectField label="Tipo Couro da Taloneira" value={tipoCouroTaloneira} onChange={v => handleTipoChange('Taloneira', v)} options={mergeFieldOptions('couro_taloneira', TIPOS_COURO as string[])} required suggested={!!couroSug.tipoTaloneira && !!tipoCouroTaloneira} />
                  <SelectField label="Cor Couro da Taloneira" value={corCouroTaloneira} onChange={v => handleCorChange('Taloneira', v)} options={getDynCoresCouro(tipoCouroTaloneira, 'couro_taloneira', 'cor_couro_taloneira')} required suggested={!!couroSug.corTaloneira && !!corCouroTaloneira} />

                </div>
              </Section>
            );
          })()}

          {/* PESPONTO */}
          <Section title="Pesponto" id="ficha-pesponto">
            <div className={`grid gap-4 ${HIDE_PESPONTO_EXTRAS.includes(modelo) ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
              <SelectField
                label="Cor da Linha"
                value={corLinha}
                onChange={setCorLinha}
                options={ordenarComSugestao(mergeFieldOptions('cor_linha', COR_LINHA as string[]), [sugerirCorLinha(corCouroCano)])}
                sugerida={sugerirCorLinha(corCouroCano)}
                required
              />
              <SelectField label="Viés ponta cano" value={viesPontaCano} onChange={setViesPontaCano}
                options={ordenarComSugestao(viesOptions, [sugerirViesPontaCano(corCouroCano)])}
                sugerida={sugerirViesPontaCano(corCouroCano)} required />
              {!HIDE_PESPONTO_EXTRAS.includes(modelo) && (
                <>
                  <SelectField
                    label="Cor da Borrachinha"
                    value={corBorrachinha}
                    onChange={setCorBorrachinha}
                    options={ordenarComSugestao(mergeFieldOptions('cor_borrachinha', COR_BORRACHINHA as string[]), [sugerirCorBorrachinha(corCouroCano)])}
                    sugerida={sugerirCorBorrachinha(corCouroCano)}
                    required
                  />
                  <SelectField
                    label="Vivo lateral"
                    value={corVivo}
                    onChange={setCorVivo}
                    options={ordenarComSugestao(vivoOptions, [sugerirCorVivo(corCouroCano), SEGUNDA_SUGESTAO_VIVO])}
                    sugerida={sugerirCorVivo(corCouroCano)}
                    required
                  />
                </>
              )}
            </div>
          </Section>


          {/* SOLADO */}
          <Section title="Solado" id="ficha-solado">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(() => {
                const withDbPrice = (opts: { label: string; preco: number }[], cat: string, selections?: Record<string, string>) =>
                  opts.map(o => ({
                    ...o,
                    preco: (selections ? findFichaPriceContextual(o.label, cat, selections) : undefined)
                      ?? findFichaPrice(o.label, cat)
                      ?? o.preco,
                  }));
                const soladoOpts = withDbPrice(getSoladosForModelo(modelo, formatoBico), 'solado');
                const corSolaOpts = getCorSolaOptions(modelo, solado, formatoBico);
                const corViraOpts = getCorViraOptions(modelo, solado);
                const solSel = { solado, formato_bico: formatoBico, modelo };
                return (
                  <>
                    <SelectField label="Tipo de Solado" value={solado} onChange={handleSoladoChange} options={soladoOpts} required />
                    <SelectField label="Formato do Bico" value={formatoBico} onChange={handleBicoChange} options={getBicosForModeloSolado(modelo, solado, tamanho)} required />
                    {corSolaOpts !== null && (
                      <SelectField label="Cor da Sola" value={corSola} onChange={setCorSola} options={withDbPrice(corSolaOpts, 'cor_sola', solSel)} required />
                    )}
                    {corViraOpts.length > 1 && (
                      <SelectField label="Cor da Vira" value={corVira} onChange={setCorVira} options={withDbPrice(corViraOpts, 'cor_vira', solSel)} />
                    )}
                  </>
                );
              })()}
            </div>

            <ToggleField label={`Costura Atrás (+R$${COSTURA_ATRAS_PRECO})`} value={costuraAtras} onChange={setCosturaAtras} />
          </Section>

          {/* BORDADO */}
          <Section title="Bordado" id="ficha-bordado">
            <ToggleField label="Desenvolvimento (+R$50)" value={desenvBordado} onChange={setDesenvBordado} textValue={desenvBordadoDesc} onTextChange={setDesenvBordadoDesc} textPlaceholder="Descreva o desenvolvimento..." />
            <ToggleField label={`Nome Bordado (+R$${NOME_BORDADO_PRECO})`} value={nomeBordado} onChange={setNomeBordado} textValue={nomeBordadoDesc} onTextChange={setNomeBordadoDesc} textPlaceholder="Nome, cor, local..." />

            <MultiSelect label="Bordado do Cano" items={mergedBordadoCano} selected={bordadoCano} onChange={setBordadoCano} />
            {bordadoCano.some(b => b.includes('Bordado Variado')) && (
              <div><label className={cls.label}>Descrever bordado (Cano)<span className="text-destructive ml-0.5">*</span></label><input type="text" value={bordadoVariadoDescCano} onChange={e => setBordadoVariadoDescCano(e.target.value)} placeholder="Descreva o bordado variado..." className={cls.input} /></div>
            )}
            {bordadoCano.length > 0 && (
              <CorEspelhadaInput label="Cor do Bordado do Cano" value={corBordadoCano} sugerido={!!corSug['bordado_cano']} onChange={v => handleCorGrupo('bordado', 'bordado_cano', v)} />
            )}

            <MultiSelect label="Bordado da Gáspea" items={mergedBordadoGaspea} selected={bordadoGaspea} onChange={setBordadoGaspea} />
            {bordadoGaspea.some(b => b.includes('Bordado Variado')) && (
              <div><label className={cls.label}>Descrever bordado (Gáspea)<span className="text-destructive ml-0.5">*</span></label><input type="text" value={bordadoVariadoDescGaspea} onChange={e => setBordadoVariadoDescGaspea(e.target.value)} placeholder="Descreva o bordado variado..." className={cls.input} /></div>
            )}
            {bordadoGaspea.length > 0 && (
              <CorEspelhadaInput label="Cor do Bordado da Gáspea" value={corBordadoGaspea} sugerido={!!corSug['bordado_gaspea']} onChange={v => handleCorGrupo('bordado', 'bordado_gaspea', v)} />
            )}

            <MultiSelect label="Bordado da Taloneira" items={mergedBordadoTaloneira} selected={bordadoTaloneira} onChange={setBordadoTaloneira} />
            {bordadoTaloneira.some(b => b.includes('Bordado Variado')) && (
              <div><label className={cls.label}>Descrever bordado (Taloneira)<span className="text-destructive ml-0.5">*</span></label><input type="text" value={bordadoVariadoDescTaloneira} onChange={e => setBordadoVariadoDescTaloneira(e.target.value)} placeholder="Descreva o bordado variado..." className={cls.input} /></div>
            )}
            {bordadoTaloneira.length > 0 && (
              <CorEspelhadaInput label="Cor do Bordado da Taloneira" value={corBordadoTaloneira} sugerido={!!corSug['bordado_taloneira']} onChange={v => handleCorGrupo('bordado', 'bordado_taloneira', v)} />
            )}
          </Section>

          {/* LASER */}
          <Section title="Laser" id="ficha-laser">
            <ToggleField label="Desenvolvimento (+R$100)" value={desenvLaser} onChange={setDesenvLaser} textValue={desenvLaserDesc} onTextChange={setDesenvLaserDesc} textPlaceholder="Descreva o desenvolvimento..." />

            <MultiSelect label="Laser do Cano" items={mergedLaserCano} selected={laserCano} onChange={setLaserCano} />
            {laserCano.includes('Outro') && (
              <div><label className={cls.label}>Descreva o laser (Outro) - Cano</label><input type="text" value={laserOutroCanoText} onChange={e => setLaserOutroCanoText(e.target.value)} className={cls.input} placeholder="Nome do laser..." /></div>
            )}
            {laserCano.length > 0 && (
              <>
                <SelectField label="Cor Glitter/Tecido do Cano (+R$30)" value={corGlitterCano} onChange={setCorGlitterCano} options={mergeFieldOptions('cor_glitter', COR_GLITTER as string[])} />
                <CorEspelhadaInput label="Cor do Bordado (Cano)" value={corBordadoLaserCano} sugerido={!!corSug['laser_cano']} onChange={v => handleCorGrupo('laser', 'laser_cano', v)} />
              </>
            )}

            <MultiSelect label="Laser da Gáspea" items={mergedLaserGaspea} selected={laserGaspea} onChange={setLaserGaspea} />
            {laserGaspea.includes('Outro') && (
              <div><label className={cls.label}>Descreva o laser (Outro) - Gáspea</label><input type="text" value={laserOutroGaspeaText} onChange={e => setLaserOutroGaspeaText(e.target.value)} className={cls.input} placeholder="Nome do laser..." /></div>
            )}
            {laserGaspea.length > 0 && (
              <>
                <SelectField label="Cor Glitter/Tecido da Gáspea (+R$30)" value={corGlitterGaspea} onChange={setCorGlitterGaspea} options={mergeFieldOptions('cor_glitter', COR_GLITTER as string[])} />
                <CorEspelhadaInput label="Cor do Bordado (Gáspea)" value={corBordadoLaserGaspea} sugerido={!!corSug['laser_gaspea']} onChange={v => handleCorGrupo('laser', 'laser_gaspea', v)} />
              </>
            )}

            <MultiSelect label="Laser da Taloneira" items={mergedLaserTaloneira} selected={laserTaloneira} onChange={setLaserTaloneira} />
            {laserTaloneira.includes('Outro') && (
              <div><label className={cls.label}>Descreva o laser (Outro) - Taloneira</label><input type="text" value={laserOutroTaloneiraText} onChange={e => setLaserOutroTaloneiraText(e.target.value)} className={cls.input} placeholder="Nome do laser..." /></div>
            )}
            {laserTaloneira.length > 0 && (
              <>
                <SelectField label="Cor Glitter/Tecido da Taloneira (sem custo)" value={corGlitterTaloneira} onChange={setCorGlitterTaloneira} options={mergeFieldOptions('cor_glitter', COR_GLITTER as string[])} />
                <CorEspelhadaInput label="Cor do Bordado (Taloneira)" value={corBordadoLaserTaloneira} sugerido={!!corSug['laser_taloneira']} onChange={v => handleCorGrupo('laser', 'laser_taloneira', v)} />
              </>
            )}

            <ToggleField label={`Pintura (+R$${PINTURA_PRECO})`} value={pintura} onChange={setPintura} textValue={pinturaDesc} onTextChange={setPinturaDesc} textPlaceholder="Cor da tinta..." />
          </Section>

          {/* RECORTES */}
          <Section title="Recortes" id="ficha-recortes">
            <SelectField label="Recortes do Cano" value={recorteCano} onChange={v => { setRecorteCano(v); if (!v) setCorRecorteCano(''); }} options={getDbItems('recorte_cano', [])} />
            {recorteCano && (
              <CorEspelhadaInput label="Cor do Recorte (Cano)" value={corRecorteCano} sugerido={!!corSug['recorte_cano']} onChange={v => handleCorGrupo('recorte', 'recorte_cano', v)} />
            )}
            <SelectField label="Recortes da Gáspea" value={recorteGaspea} onChange={v => { setRecorteGaspea(v); if (!v) setCorRecorteGaspea(''); }} options={getDbItems('recorte_gaspea', [])} />
            {recorteGaspea && (
              <CorEspelhadaInput label="Cor do Recorte (Gáspea)" value={corRecorteGaspea} sugerido={!!corSug['recorte_gaspea']} onChange={v => handleCorGrupo('recorte', 'recorte_gaspea', v)} />
            )}
            <SelectField label="Recortes da Taloneira" value={recorteTaloneira} onChange={v => { setRecorteTaloneira(v); if (!v) setCorRecorteTaloneira(''); }} options={getDbItems('recorte_taloneira', [])} />
            {recorteTaloneira && (
              <CorEspelhadaInput label="Cor do Recorte (Taloneira)" value={corRecorteTaloneira} sugerido={!!corSug['recorte_taloneira']} onChange={v => handleCorGrupo('recorte', 'recorte_taloneira', v)} />
            )}
          </Section>



          {/* ESTAMPA */}
          <Section title="Estampa" id="ficha-estampa">
            <ToggleField label="Desenvolvimento (+R$150)" value={desenvEstampa} onChange={setDesenvEstampa} textValue={desenvEstampaDesc} onTextChange={setDesenvEstampaDesc} textPlaceholder="Descreva o desenvolvimento..." />
            <ToggleField label={`Estampa (+R$${ESTAMPA_PRECO})`} value={estampa} onChange={setEstampa} textValue={estampaDesc} onTextChange={setEstampaDesc} textPlaceholder="Descreva a estampa..." />
          </Section>


          {/* METAIS */}
          <Section title="Metais" id="ficha-metais">
            <div className="grid sm:grid-cols-3 gap-4">
              <SelectField label="Área do Metal" value={areaMetal} onChange={setAreaMetal} options={mergeFieldOptions('area_metal', AREA_METAL as { label: string; preco: number }[])} />
              <div>
                <label className={cls.label}>Tipo do Metal <FichaFieldControls labelText="Tipo do Metal" defaultTipo="multipla" defaultCategoriaSlug="metais" /></label>
                <div className="flex flex-col gap-1" data-ficha-nav-skip="true">
                  {mergeFieldOptions('tipo_metal', TIPO_METAL as string[]).map(t => (
                    <label key={t} className={cls.checkItem}>
                      <input type="checkbox" checked={tipoMetal.includes(t)} onChange={e => {
                        if (e.target.checked) setTipoMetal(prev => [...prev.filter(x => x !== 'Não tem'), t]);
                        else setTipoMetal(prev => prev.filter(x => x !== t));
                      }} className="accent-primary w-4 h-4" />
                      {t}
                    </label>
                  ))}
                </div>

              </div>
              <SelectField label="Cor do Metal" value={corMetal} onChange={setCorMetal} options={mergeFieldOptions('cor_metal', COR_METAL as string[])} navSkip={!areaMetal || areaMetal === 'Não tem'} />
            </div>

            {/* Linha fina ilustrativa separando Área/Tipo/Cor dos metais quantificáveis */}
            <div className="border-t border-border/60 my-2" />

            {/* Metais com toggle Tem/Não tem + qtd: cards padronizados */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {[
                { label: 'Strass', preco: '0,60/un', value: strass, setValue: setStrass, qtd: strassQtd, setQtd: setStrassQtd },
                { label: 'Bola Grande', preco: '0,60/un', value: bolaGrande, setValue: setBolaGrande, qtd: bolaGrandeQtd, setQtd: setBolaGrandeQtd },
                { label: 'Cruz', preco: '6/un', value: cruzMetal, setValue: setCruzMetal, qtd: cruzMetalQtd, setQtd: setCruzMetalQtd },
                { label: 'Bridão', preco: '3/un', value: bridaoMetal, setValue: setBridaoMetal, qtd: bridaoMetalQtd, setQtd: setBridaoMetalQtd },
                { label: 'Cavalo', preco: '5/un', value: cavaloMetal, setValue: setCavaloMetal, qtd: cavaloMetalQtd, setQtd: setCavaloMetalQtd },
              ].map(item => (
                <div key={item.label} className="flex flex-col gap-2 p-3 rounded-lg border border-border/40 bg-muted/30">
                  <span className="text-xs font-semibold leading-tight">{item.label} <span className="text-muted-foreground font-normal">(R${item.preco})</span> <FichaFieldControls labelText={item.label} defaultTipo="checkbox" defaultCategoriaSlug="metais" /></span>
                  <select
                    value={item.value ? 'Sim' : 'Não'}
                    data-ficha-filled="false"
                    onChange={e => item.setValue(e.target.value === 'Sim')}
                    className={cls.inputSmall + ' w-full'}
                  >
                    <option value="Não">Não tem</option>
                    <option value="Sim">Tem</option>
                  </select>
                  {item.value && (
                    <input
                      type="number"
                      min={0}
                      value={item.qtd ? String(item.qtd) : ''}
                      onChange={e => item.setQtd(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
                      onWheel={e => (e.target as HTMLInputElement).blur()}
                      className={cls.inputSmall + ' w-full'}
                      placeholder="Qtd"
                    />
                  )}

                </div>
              ))}
            </div>
          </Section>

          {/* EXTRAS (Acessórios + Tricê + Tiras + Franja + Corrente + Carimbo a Fogo) */}
          <Section title="Extras" id="ficha-extras">
            <MultiSelect label="Acessórios" items={mergeFieldOptions('acessorios', ACESSORIOS as { label: string; preco: number }[])} selected={acessorios} onChange={setAcessorios} />
            <ToggleField label={`Tricê (+R$${TRICE_PRECO})`} value={trice} onChange={setTrice} textValue={triceDesc} onTextChange={setTriceDesc} textPlaceholder="Cor do tricê..." />
            <ToggleField label={`Tiras (+R$${TIRAS_PRECO})`} value={tiras} onChange={setTiras} textValue={tirasDesc} onTextChange={setTirasDesc} textPlaceholder="Cor das tiras..." />
            <div className="space-y-2">
              <ToggleField label={`Franja (+R$${FRANJA_PRECO})`} value={franja} onChange={setFranja} />
              {franja && (
                <div className="grid sm:grid-cols-2 gap-3 pl-4">
                  <div><label className={cls.label}>Tipo de couro da franja</label><input type="text" value={franjaCouro} onChange={e => setFranjaCouro(e.target.value)} placeholder="Tipo de couro..." className={cls.input} /></div>
                  <div><label className={cls.label}>Cor da franja</label><input type="text" value={franjaCor} onChange={e => setFranjaCor(e.target.value)} placeholder="Cor da franja..." className={cls.input} /></div>
                </div>
              )}
            </div>
            <div className="space-y-2">
              <ToggleField label={`Corrente (+R$${CORRENTE_PRECO})`} value={corrente} onChange={setCorrente} />
              {corrente && (
                <div className="pl-4">
                  <label className={cls.label}>Cor da corrente</label>
                  <input type="text" value={correnteCor} onChange={e => setCorrenteCor(e.target.value)} placeholder="Cor da corrente..." className={cls.input} />
                </div>
              )}
            </div>
            {/* Carimbo a Fogo (movido pra dentro de Extras) */}
            <div>
              <label className={cls.label + ' inline-flex items-center'}>Carimbo a Fogo<FichaFieldControls labelText="Carimbo a Fogo" defaultTipo="selecao" defaultCategoriaSlug="carimbo" /></label>
              <div className="flex flex-wrap items-center gap-3">
                <select value={carimbo} onChange={e => setCarimbo(e.target.value)} className={cls.inputSmall + ' w-44'}>
                  <option value="">Sem carimbo</option>
                  {CARIMBO.map(c => <option key={c.label} value={c.label}>{c.label} (R${c.preco})</option>)}
                </select>
                <input type="text" value={carimboDesc} onChange={e => setCarimboDesc(e.target.value)} placeholder="Quais carimbos e onde..." className={cls.inputSmall + ' flex-1 min-w-[180px]'} />
              </div>
            </div>
          </Section>

          {/* ADICIONAL */}
          <Section title="Adicional" id="ficha-adicional">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={cls.label}>Descrição do Adicional</label>
                <input type="text" value={adicionalDesc} onChange={e => setAdicionalDesc(e.target.value)} placeholder="Ex: franja extra, peça diferente..." className={cls.input} />
              </div>
              <div>
                <label className={cls.label}>Valor do Adicional (R$)</label>
                <input type="number" min={0} step={0.01} value={adicionalValor || ''} onChange={e => setAdicionalValor(Math.max(0, Number(e.target.value)))} onWheel={e => (e.target as HTMLInputElement).blur()} placeholder="0,00" className={cls.input} />
              </div>
            </div>
          </Section>

          {/* OBSERVAÇÃO vive dentro da Identificação (topo) */}

          {/* Link da foto agora vive na seção Identificação no topo */}

          {calcMode && (
            <CalcEmitter
              onChange={onCalcChange}
              data={{ tipo: 'bota', total, formData: { ...buildFormData(), tamanho, genero, fotoUrl: fotoUrl.trim() }, grupos: mirrorGrouped }}
            />
          )}
          {mode === 'order' && !calcMode && (
            <>
              {/* Quantidade */}
              <div className="flex items-center gap-3">
                <label className="text-sm font-semibold">Quantidade:</label>
                <input type="number" value={1} readOnly className={cls.inputSmall + ' w-20 opacity-70'} />
              </div>

              {/* Prazo */}
              <PrazoProducaoBox slug="bota" fallback={25} />

              {/* Valor Total */}
              <div className="bg-muted rounded-lg p-4">
                <div className="flex justify-between text-lg font-bold">
                  <span>Valor Total</span><span className="text-primary">{formatCurrency(total)}</span>
                </div>
              </div>

              <button type="submit" disabled={orderDuplicate && !estoqueJaCriado} className="w-full orange-gradient text-primary-foreground py-3 rounded-lg font-bold tracking-wider hover:opacity-90 transition-opacity text-lg flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                <Eye size={20} /> CONFERIR E FINALIZAR PEDIDO
              </button>
              {vendedorSelecionado === 'Estoque' && (
                <button
                  type="button"
                  onClick={() => { setEstoquePronto(true); formRef.current?.requestSubmit(); }}
                  disabled={orderDuplicate && !estoqueJaCriado}
                  className="w-full border-2 border-emerald-600 text-emerald-700 dark:text-emerald-400 py-3 rounded-lg font-bold tracking-wider hover:bg-emerald-600/10 transition-colors text-lg flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Cria o pedido já como item de estoque pronto — não aparece em Meus Pedidos, entra direto na página Estoque."
                >
                  📦 ESTOQUE PRONTO
                </button>
              )}
              <button type="button" onClick={handleSaveDraft} disabled={orderDuplicate && !estoqueJaCriado} className="w-full border-2 border-primary text-primary py-3 rounded-lg font-bold tracking-wider hover:bg-primary/10 transition-colors text-lg flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                SALVAR RASCUNHO
              </button>
            </>
          )}


          {mode === 'template' && (
            <button type="submit" className="w-full orange-gradient text-primary-foreground py-3 rounded-lg font-bold tracking-wider hover:opacity-90 transition-opacity text-lg flex items-center justify-center gap-2">
              {tmpl.isEditing ? <><Check size={20} /> SALVAR ALTERAÇÕES NO MODELO</> : <><Plus size={20} /> CRIAR MODELO</>}
            </button>
          )}
        </form>
        </div>

      </motion.div>
        {showFotoPanel && (
          <FotoPedidoSidePanel
            url={currentFotoUrl}
            onClose={() => setMostrarFotoPainel(false)}
            onFinalizar={mode === 'order' ? () => formRef.current?.requestSubmit() : undefined}
            onSaveDraft={mode === 'order' ? handleSaveDraft : undefined}
            showEstoquePronto={mode === 'order' && vendedorSelecionado === 'Estoque'}
            onEstoquePronto={() => { setEstoquePronto(true); formRef.current?.requestSubmit(); }}
            disabled={orderDuplicate && !estoqueJaCriado}
          />
        )}
        {mode === 'order' && (
          <Button
            type="button"
            size="sm"
            onClick={() => setMenuAberto(true)}
            className="min-[1500px]:hidden fixed bottom-4 left-4 z-40 shadow-lg rounded-full h-12 w-12 p-0"
            title="Menu da ficha"
          >
            <List size={20} />
          </Button>
        )}
      </div>

      {/* ───── Templates Dialog ───── */}
      <TemplatesDialogWithValidity
        open={tmpl.showTemplates}
        onOpenChange={tmpl.setShowTemplates}
        templates={tmpl.templates.filter(t => (t.form_data as any)?.__tipo !== 'cinto') as any}
        search={tmpl.templateSearch}
        onSearchChange={tmpl.setTemplateSearch}
        selectedIds={bulkSelectedTemplateIds}
        onToggleSelect={toggleBulkTemplate}
        onClearSelection={() => setBulkSelectedTemplateIds([])}
        onUse={handleUseTemplate as any}
        onEdit={handleEditTemplate as any}
        onDelete={handleDeleteTemplate}
        onSendMany={openSendDialog as any}
        tipo="bota"
      />


      {/* ───── Send Template Dialog ───── */}
      <Dialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Enviar modelo{sendingTemplates.length > 1 ? 's' : ''}</DialogTitle>
          </DialogHeader>
          {sendingTemplates.length > 0 && (
            <p className="text-sm text-muted-foreground -mt-2">
              {sendingTemplates.length === 1 ? (
                <>Enviando: <span className="font-semibold text-foreground">{sendingTemplates[0].nome}</span></>
              ) : (
                <>Enviando <span className="font-semibold text-foreground">{sendingTemplates.length} modelos</span>: {sendingTemplates.slice(0, 3).map(t => t.nome).join(', ')}{sendingTemplates.length > 3 ? '…' : ''}</>
              )}
            </p>
          )}
          <Input
            placeholder="Pesquisar usuário..."
            value={recipientSearch}
            onChange={e => setRecipientSearch(e.target.value)}
          />
          <div className="space-y-1 max-h-[50vh] overflow-y-auto border border-border rounded-lg p-2">
            {usersList.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Carregando usuários...</p>
            )}
            {usersList
              .filter(u => {
                const q = recipientSearch.toLowerCase();
                return !q || u.nome_completo?.toLowerCase().includes(q) || u.nome_usuario?.toLowerCase().includes(q);
              })
              .map(u => {
                const checked = selectedRecipients.includes(u.id);
                return (
                  <label key={u.id} className="flex items-center gap-2 p-2 rounded hover:bg-muted cursor-pointer">
                    <Checkbox checked={checked} onCheckedChange={() => toggleRecipient(u.id)} />
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-medium truncate">{u.nome_completo || u.nome_usuario}</span>
                      {u.nome_completo && u.nome_usuario && (
                        <span className="text-xs text-muted-foreground truncate">@{u.nome_usuario}</span>
                      )}
                    </div>
                  </label>
                );
              })}
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {selectedRecipients.length} selecionado{selectedRecipients.length !== 1 ? 's' : ''}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setSendDialogOpen(false)} disabled={sendingInProgress}>Cancelar</Button>
              <Button onClick={confirmSendTemplate} disabled={selectedRecipients.length === 0 || sendingInProgress}>
                <Send size={14} /> Enviar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>


      {/* ───── Grade de Estoque ───── */}
      <Dialog open={reposicaoPopup} onOpenChange={v => { if (!v) recusarReposicao(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>É reposição ou igual ao modelo {reposicaoProdutos[0]?.nome}?</DialogTitle></DialogHeader>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={recusarReposicao}>Não, é outro produto</Button>
            <Button onClick={confirmarReposicao}>Sim, preencher dados</Button>
          </div>
        </DialogContent>
      </Dialog>
      <GradeEstoque
        open={showGrade}
        onOpenChange={setShowGrade}
        numeroPedidoBase={numeroPedido.trim()}
        nomeProduto={nomeProdutoEstoque.trim()}
        requireSku={vendedorSelecionado === 'Estoque'}
        suggestSkuBase={(() => {
          if (vendedorSelecionado !== 'Estoque') return undefined;
          const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
          // 1) Se nome do produto bate com um existente no estoque, reusa o sku_base dele
          if (matchedExistingSku?.sku) {
            const produto = reposicaoProdutos[0];
            return produto ? raizSkuEstoque(produto.sku_base, produto.tamanho) : matchedExistingSku.sku;
          }
          // 2) Caso contrário, deriva do nome do produto; cai para modelo
          const base = nomeProdutoEstoque.trim() || modelo;
          return base ? slug(base) : undefined;
        })()}
        matchedExistingSku={matchedExistingSku || undefined}
        skuReadOnly={reposicaoAtiva}
        skusPorTamanho={reposicaoAtiva ? Object.fromEntries(reposicaoProdutos.map(p => [p.tamanho, p.sku_base])) : undefined}
        allowQtdZero={estoqueJaCriado && vendedorSelecionado === 'Estoque'}
        initialItems={gradeItems}
        onConfirm={(items: GradeItem[]) => {
          setGradeItems(reposicaoAtiva ? items.map(i => ({ ...i, sku: skuReposicao(reposicaoProdutos, i.tamanho) })) : items);
          toast.success(`Grade definida: ${items.length} tamanhos, ${items.reduce((s, i) => s + i.quantidade, 0)} pedidos. Preencha a ficha e finalize.`);
        }}
      />


      {/* ───── Mirror ───── */}
      {showMirror && (
        <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4" onClick={() => {
          if (comprarMode) {
            if (onComprarEditar) onComprarEditar();
            else navigate('/modelos', { state: { editComprar: comprarModelo } });
          } else {
            setShowMirror(false);
          }
        }}>
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-card rounded-xl p-6 md:p-8 western-shadow max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-2xl font-display font-bold mb-1 text-center">ESPELHO DA FICHA DE PRODUÇÃO</h2>
            <p className="text-sm text-muted-foreground text-center mb-6">Confira todas as informações antes de finalizar</p>

            <div className="space-y-5 mb-4">
              {/* ───── Composição do Pedido (mesma estrutura do OrderDetailPage) ───── */}
              <div className="bg-muted/30 rounded-lg p-4 border border-border">
                <h3 className="font-display font-bold text-base mb-3 text-center uppercase tracking-wide">Composição do Pedido</h3>
                <div className="space-y-1.5">
                  {mirrorPriceItems.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center italic">Nenhum item com preço selecionado ainda.</p>
                  )}
                  {mirrorPriceItems.map(([label, valor], i) => (
                    <div key={`${label}-${i}`} className="flex justify-between text-sm py-1 border-b border-border/30 last:border-0">
                      <span className="text-foreground inline-flex items-center gap-1">
                        {label}
                        <InlineVariacaoOlhos names={extractVariationName(label)} />
                      </span>
                      <span className="text-primary font-semibold whitespace-nowrap ml-2">{formatCurrency(valor)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm pt-2 border-t border-border mt-2">
                    <span className="font-semibold">Subtotal</span>
                    <span className="font-semibold">{formatCurrency(mirrorSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-lg pt-1">
                    <span className="font-display font-bold">Total</span>
                    <span className="font-display font-bold text-primary">{formatCurrency(mirrorSubtotal)}</span>
                  </div>
                </div>
              </div>

              {/* ───── Detalhes da Bota (campos agrupados) ───── */}
              {mirrorGrouped.map(grupo => (
                <div key={grupo.categoria}>
                  <h3 className="bg-primary text-primary-foreground text-center font-display font-bold text-sm uppercase tracking-wide py-1.5 rounded-sm mb-2">
                    {grupo.categoria}
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 px-1">
                    {grupo.itens.map(([label, value]) => (
                      <div key={label} className="flex justify-between py-1 border-b border-border/30">
                        <span className="text-sm text-muted-foreground">{label}:</span>
                        <span className="text-sm font-semibold text-right max-w-[60%] inline-flex items-center justify-end gap-1">
                          {value}
                          <InlineVariacaoOlhos names={String(value).split(/[,|/]|\s—\s/).map(s => s.trim())} size={12} />
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {observacao && (
                <div className="bg-muted rounded-lg p-3">
                  <p className="text-sm font-semibold mb-1">Observação:</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{observacao}</p>
                </div>
              )}
              {fotoUrl && (
                <div>
                  <span className="text-xs font-semibold">Foto de Referência:</span>
                  <a href={fotoUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline ml-2 break-all">
                    {fotoUrl.length > 60 ? fotoUrl.slice(0, 60) + '...' : fotoUrl} ↗
                  </a>
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button onClick={() => {
                if (comprarMode) {
                  if (onComprarEditar) onComprarEditar();
                  else navigate('/modelos', { state: { editComprar: comprarModelo } });
                } else {
                  setShowMirror(false);
                }
              }} className="flex-1 bg-muted text-foreground py-3 rounded-lg font-bold hover:bg-muted/80 transition-colors">EDITAR</button>
              <button onClick={confirmOrder} disabled={submitting} className="flex-1 orange-gradient text-primary-foreground py-3 rounded-lg font-bold hover:opacity-90 transition-opacity disabled:opacity-50">{submitting ? 'Salvando...' : (estoquePronto ? 'CRIAR ESTOQUE' : `OK — FINALIZAR${finalizeBadge ? ' ' + finalizeBadge : ''}`)}</button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
    </FichaEditProvider>
  );
};

export default OrderPage;
