CREATE OR REPLACE FUNCTION public.montagem_enviar_especial(_order_id uuid, _destino text, _tipo text, _motivo text DEFAULT NULL, _modelo text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  ped record;
  motivo text;
  modelo_mont text;
  eh_desm boolean;
  descricao text;
  hist jsonb;
  extras jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role::text IN ('admin_master', 'admin_producao')) THEN
    RAISE EXCEPTION 'Sem permissão para esta operação';
  END IF;
  IF _destino NOT IN ('Montagem', 'Montagem Ailton') THEN RAISE EXCEPTION 'Destino inválido'; END IF;
  IF _tipo NOT IN ('normal', 'erro', 'conserto') THEN RAISE EXCEPTION 'Tipo de cobrança inválido'; END IF;

  SELECT id, numero, status, tipo_extra, erro_de_pedido_id INTO ped FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;

  eh_desm := ped.tipo_extra = 'desmanchar';
  IF NOT (eh_desm OR (NULLIF(ped.tipo_extra, '') IS NULL AND ped.erro_de_pedido_id IS NOT NULL)) THEN
    RAISE EXCEPTION 'Opção disponível só para Desmanchar ou pedido de erro';
  END IF;
  IF ped.status IN ('Montagem', 'Montagem Ailton', 'Cancelado', 'Cobrado', 'Pago') THEN
    RAISE EXCEPTION 'Pedido em "%" não pode ser enviado para a montagem', ped.status;
  END IF;

  motivo := NULLIF(btrim(COALESCE(_motivo, '')), '');
  IF length(COALESCE(motivo, '')) > 500 THEN RAISE EXCEPTION 'Motivo deve ter até 500 caracteres'; END IF;
  modelo_mont := NULLIF(btrim(COALESCE(_modelo, '')), '');
  IF length(COALESCE(modelo_mont, '')) > 80 THEN RAISE EXCEPTION 'Modelo inválido'; END IF;
  IF NOT eh_desm THEN modelo_mont := NULL; END IF;
  IF eh_desm AND _tipo <> 'erro' AND modelo_mont IS NULL THEN
    RAISE EXCEPTION 'Informe o modelo para calcular a montagem do Desmanchar';
  END IF;

  descricao := CASE _tipo
      WHEN 'erro' THEN 'ERRO MONTAGEM — pedido enviado de "' || ped.status || '" para "' || _destino || '" (não será cobrado na baixa)'
      WHEN 'conserto' THEN 'CONSERTO 1 PÉ — pedido enviado de "' || ped.status || '" para "' || _destino || '" (cobra 50% do valor de montagem do modelo na baixa)'
      ELSE 'Pedido movido para ' || _destino || ' (cobrança normal de montagem)'
    END
    || CASE WHEN modelo_mont IS NOT NULL THEN ' — Modelo para montagem: ' || modelo_mont ELSE '' END
    || CASE WHEN motivo IS NOT NULL THEN ' — Motivo: ' || motivo ELSE '' END;

  hist := jsonb_build_object(
    'data', to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD'),
    'hora', to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'HH24:MI'),
    'local', _destino,
    'descricao', descricao,
    'usuario', COALESCE(public.current_user_nome_completo(), 'Admin'));
  IF motivo IS NOT NULL THEN hist := hist || jsonb_build_object('justificativa', motivo); END IF;

  extras := jsonb_build_object('montagem_erro', _tipo = 'erro', 'montagem_conserto_1pe', _tipo = 'conserto');
  IF modelo_mont IS NOT NULL THEN extras := extras || jsonb_build_object('montagem_modelo', modelo_mont); END IF;

  UPDATE public.orders SET status = _destino,
    extra_detalhes = COALESCE(extra_detalhes, '{}'::jsonb) || extras,
    historico = COALESCE(historico, '[]'::jsonb) || jsonb_build_array(hist)
  WHERE id = _order_id;

  RETURN jsonb_build_object('ok', true, 'id', ped.id, 'novo_status', _destino);
END;
$fn$;
REVOKE EXECUTE ON FUNCTION public.montagem_enviar_especial(uuid, text, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.montagem_enviar_especial(uuid, text, text, text, text) TO authenticated, service_role;

DO $patch$
DECLARE def text;
BEGIN
  SELECT pg_get_functiondef('public.montagem_baixar_pedido(uuid)'::regprocedure) INTO def;
  IF position('v_modelo := COALESCE(ped.modelo, '''');' in def) = 0 THEN RAISE EXCEPTION 'Definição de baixa montagem inesperada'; END IF;
  def := replace(def, 'v_modelo := COALESCE(ped.modelo, '''');', 'v_modelo := COALESCE(NULLIF(ped.extra_detalhes->>''montagem_modelo'', ''''), ped.modelo, '''');');
  EXECUTE def;

  SELECT pg_get_functiondef('public.montagem_baixas_periodo(date,date)'::regprocedure) INTO def;
  IF position('COALESCE(o.modelo,'''')::text' in def) = 0 THEN RAISE EXCEPTION 'Definição do resumo de montagem inesperada'; END IF;
  def := replace(def, 'COALESCE(o.modelo,'''')::text', 'COALESCE(NULLIF(o.extra_detalhes->>''montagem_modelo'', ''''), o.modelo, '''')::text');
  EXECUTE def;
END;
$patch$;