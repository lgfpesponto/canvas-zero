CREATE OR REPLACE FUNCTION public.montagem_marcar_conserto(_order_id uuid, _destino text, _motivo text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE ped record; motivo text; rotulo text := 'CONSERTO 1 PÉ'; hist jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role::text IN ('admin_master', 'admin_producao')) THEN RAISE EXCEPTION 'Sem permissão para esta operação'; END IF;
  IF _destino NOT IN ('Montagem', 'Montagem Ailton') THEN RAISE EXCEPTION 'Destino inválido para CONSERTO 1 PÉ'; END IF;
  SELECT id, numero, status, tipo_extra INTO ped FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;
  IF NULLIF(ped.tipo_extra, '') IS NOT NULL OR ped.status NOT IN ('Baixa Montagem', 'Revisão', 'Expedição', 'Baixa Estoque', 'Baixa Site (Despachado)', 'Entregue', 'Conferido', 'Cobrado', 'Pago') THEN RAISE EXCEPTION 'Conserto 1 pé exige uma bota em etapa posterior à montagem'; END IF;
  motivo := NULLIF(btrim(COALESCE(_motivo, '')), '');
  IF length(COALESCE(motivo, '')) > 500 THEN RAISE EXCEPTION 'Motivo deve ter até 500 caracteres'; END IF;
  hist := jsonb_build_object('data', to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD'), 'hora', to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'HH24:MI'), 'local', _destino,
    'descricao', rotulo || ' — pedido devolvido de "' || ped.status || '" para "' || _destino || '" (cobra 50% do valor de montagem do modelo na baixa)' || CASE WHEN motivo IS NOT NULL THEN ' — Motivo: ' || motivo ELSE '' END,
    'usuario', COALESCE(public.current_user_nome_completo(), 'Admin'), 'justificativa', COALESCE(motivo, rotulo));
  UPDATE public.orders SET status = _destino,
    extra_detalhes = COALESCE(extra_detalhes, '{}'::jsonb) || jsonb_build_object('montagem_erro', false, 'montagem_conserto_1pe', true),
    historico = COALESCE(historico, '[]'::jsonb) || jsonb_build_array(hist) WHERE id = _order_id;
  RETURN jsonb_build_object('ok', true, 'id', ped.id, 'novo_status', _destino);
END;
$fn$;
GRANT EXECUTE ON FUNCTION public.montagem_marcar_conserto(uuid, text, text) TO anon, authenticated, service_role;
DO $patch$
DECLARE def text;
BEGIN
  SELECT pg_get_functiondef('public.montagem_marcar_erro(uuid,text,text)'::regprocedure) INTO def;
  IF position('jsonb_build_object(''montagem_erro'', true)' in def) = 0 THEN RAISE EXCEPTION 'Definição de erro montagem inesperada'; END IF;
  def := replace(def, 'jsonb_build_object(''montagem_erro'', true)', 'jsonb_build_object(''montagem_erro'', true, ''montagem_conserto_1pe'', false)'); EXECUTE def;
  SELECT pg_get_functiondef('public.montagem_baixar_pedido(uuid)'::regprocedure) INTO def;
  IF position('''erro_montagem'', v_erro' in def) = 0 THEN RAISE EXCEPTION 'Definição de baixa montagem inesperada'; END IF;
  def := replace(def, '''erro_montagem'', v_erro', '''erro_montagem'', v_erro, ''conserto_1pe'', COALESCE(ped.extra_detalhes->>''montagem_conserto_1pe'', ''false'') = ''true''');
  def := replace(def, '''descricao'', ''Baixa de montagem via scanner (origem: '' || ped.status || '')''', '''descricao'', ''Baixa de montagem via scanner (origem: '' || ped.status || '')'' || CASE WHEN ped.extra_detalhes->>''montagem_erro'' = ''true'' THEN '' — ERRO MONTAGEM (não cobrado)'' WHEN ped.extra_detalhes->>''montagem_conserto_1pe'' = ''true'' THEN '' — CONSERTO 1 PÉ (50% do valor de montagem do modelo)'' ELSE '''' END'); EXECUTE def;
END;
$patch$;