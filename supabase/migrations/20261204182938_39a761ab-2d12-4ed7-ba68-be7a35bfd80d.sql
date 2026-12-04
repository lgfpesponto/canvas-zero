ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS vies_ponta_cano text;
DO $$
DECLARE t uuid; c uuid; f uuid; n integer; s jsonb; def text;
BEGIN
 SELECT id INTO STRICT t FROM public.ficha_tipos WHERE slug='bota';
 SELECT categoria_id INTO STRICT c FROM public.ficha_campos WHERE ficha_tipo_id=t AND slug='cor_vivo';
 UPDATE public.ficha_campos SET nome='Vivo lateral' WHERE ficha_tipo_id=t AND slug='cor_vivo';
 INSERT INTO public.ficha_variacoes(categoria_id,campo_id,nome,preco_adicional,ativo,ordem)
 SELECT c,id,'Vermelho',0,true,6 FROM public.ficha_campos WHERE ficha_tipo_id=t AND slug='cor_vivo'
 AND NOT EXISTS(SELECT 1 FROM public.ficha_variacoes v WHERE v.campo_id=ficha_campos.id AND lower(v.nome)='vermelho');
 INSERT INTO public.ficha_campos(ficha_tipo_id,categoria_id,nome,slug,tipo,obrigatorio,ordem,ativo)
 VALUES(t,c,'Viés ponta cano','vies_ponta_cano','selecao',true,4,true) RETURNING id INTO f;
 INSERT INTO public.ficha_variacoes(categoria_id,campo_id,nome,preco_adicional,ativo,ordem)
 SELECT c,f,cor,0,true,ord::integer FROM unnest(ARRAY['Vermelho','Rosa','Bege','Café','Preto','Branco','Azul']) WITH ORDINALITY AS cores(cor,ord);
 SELECT jsonb_build_object(
 'categorias',COALESCE((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.ordem) FROM public.ficha_categorias x WHERE x.ficha_tipo_id=t),'[]'::jsonb),
 'campos',COALESCE((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.ordem) FROM public.ficha_campos x WHERE x.ficha_tipo_id=t),'[]'::jsonb),
 'variacoes',COALESCE((SELECT jsonb_agg(to_jsonb(v) ORDER BY v.ordem) FROM public.ficha_variacoes v JOIN public.ficha_categorias x ON x.id=v.categoria_id WHERE x.ficha_tipo_id=t),'[]'::jsonb),
 'ficha_tipo',(SELECT jsonb_build_object('id',id,'slug',slug,'lead_time_dias',lead_time_dias) FROM public.ficha_tipos WHERE id=t)) INTO s;
 SELECT COALESCE(max(versao),0)+1 INTO n FROM public.ficha_versoes WHERE ficha_tipo_id=t;
 UPDATE public.ficha_versoes SET ativa=false WHERE ficha_tipo_id=t AND ativa;
 INSERT INTO public.ficha_versoes(ficha_tipo_id,versao,snapshot,descricao_mudanca,ativa)
 VALUES(t,n,s,'Vivo lateral + Vermelho; Viés ponta cano com sete cores e recomendação pelo couro',true);
 SELECT pg_get_functiondef('public.build_ficha_snapshot_from_order(uuid)'::regprocedure) INTO def;
 def := replace(def, '''cor_vivo'',', '''vies_ponta_cano'', NULLIF(trim(COALESCE(p.vies_ponta_cano,'''')), ''''), ''cor_vivo'',');
 EXECUTE def;
END $$;
WITH cores AS (
 SELECT id, lower(translate(COALESCE(ficha_snapshot->>'cor_couro_cano',''), 'áàâãéêíóôõúç','aaaaeeiooouc')) AS cor FROM public.estoque_produtos
 WHERE ficha_snapshot->>'modelo' IS NOT NULL AND COALESCE(ficha_snapshot->>'vies_ponta_cano','')=''
), sugestoes AS (
 SELECT id, CASE
 WHEN cor ~ '(preto|preta|malhado|marrom|nescau|chocolate|cafe|caramelo|whisky|tabaco|cappuccino|castor|havana|pinhao|mustang|brasileiro|americano)' THEN 'Preto'
 WHEN cor ~ '(off white|branco|branca|cru)' THEN 'Branco'
 WHEN cor ~ '(bege|areia)' THEN 'Bege'
 WHEN cor ~ 'rosa' THEN 'Rosa'
 WHEN cor ~ '(vermelh|telha)' THEN 'Vermelho'
 WHEN cor ~ '(azul|petroleo)' THEN 'Azul'
 ELSE 'Preto' END AS vies FROM cores
)
UPDATE public.estoque_produtos p SET ficha_snapshot=jsonb_set(p.ficha_snapshot,'{vies_ponta_cano}',to_jsonb(s.vies)) FROM sugestoes s WHERE p.id=s.id;