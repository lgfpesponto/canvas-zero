# Roadmap

- [x] Prazo: retirar a lista de prazos atuais de Meus Pedidos e restringir menu/aba/conteúdo a admin_master
- [x] Prazo: 11 testes passaram (acesso e dias não úteis); compilação OK
- [ ] Prazo: conferir menu/aba e Meus Pedidos com login real — bloqueado: sessão indisponível no Supabase externo

- [x] Calculadora: desenvolvimentos de bordado, laser e estampa como adicionais pós-tarifa em varejo/atacado, incluindo campo legado
- [x] Calculadora: 11 testes passaram, incluindo valores isolados/combinados e Pix varejo/atacado
- [ ] Conferir desenvolvimentos na calculadora com login real — bloqueado: sessão indisponível no Supabase externo

- [x] Estoque: editar nome/foto/SKU por grade sem alterar ficha ou quantidades
- [x] Reposição: confirmação por nome, preenchimento da ficha/foto/SKUs e bloqueio de nome/foto/SKU existentes
- [x] Grade e reposição: testes de metadados, bloqueios, tamanho/SKU e confirmação Sim/Não no formulário
- [ ] Conferir grade e reposição com login real — bloqueado: sessão autenticada indisponível no Supabase externo

- [x] NF-e avulsa: salvar e buscar clientes/transportadoras, preenchimento explícito sem dados do pedido; 7 testes passaram e compilação OK (fluxo com login real não verificado: sessão externa indisponível)

- [x] Compras NF-e: seleção persistente, ciência sequencial em lote e exclusão confirmada só pelo admin master
- [x] Compras NF-e: 16 testes passaram; permissão de exclusão aplicada no banco (tela autenticada e SEFAZ real não verificadas: sessão externa indisponível)

- [x] Compras NF-e: filtros por busca, período, situação, ciência e XML; consulta SEFAZ por chave
- [x] Compras NF-e: resumo, paginação e testes dos filtros (consulta real não verificada: sessão externa indisponível)

- [x] Ficha adesiva: respiro abaixo da linha do cabeçalho (primeira categoria mais baixa)
- [x] Ficha adesiva: divisórias horizontais entre categorias
- [x] Ficha adesiva: linha vertical entre as colunas do cabeçalho
- [x] QA visual (bota e cinto) + typecheck/build
- [x] DANFE simplificado em etiqueta térmica 100 × 150 mm
- [x] DANFE completo A4 para notas autorizadas
- [x] Logo fiscal, CFOP de produção própria e percentuais aproximados de tributos configuráveis

- [x] DANFE A4 no padrão visual do PDF enviado, sem preencher campos fiscais ausentes
- [x] NF-e Bagy em massa: enviar corretas e manter somente erros selecionados
- [x] Edição fiscal completa dos dados existentes do pedido Bagy
- [x] Impedir NF-e normal duplicada por pedido Bagy
- [x] Impressão A4 e etiqueta fiscal diretamente no pedido autorizado
- [x] Campos fiscais vazios exibidos como zero no DANFE
- [x] Calculadora de precificação (Rancho Chique + admin master): config de custos, cartão 3x/Pix, discriminação com copiar, orçamentos → fazer ficha

- [x] Conserto 1 pé: retorno nas listas/detalhe, cobrança de meia montagem por modelo e discriminação no PDF
- [x] 23 testes de cobrança/retorno passaram; PDF real gerado com duas vias e total conferido, sem alterar pedidos
- [ ] Conferir retorno e baixa com login real — bloqueado: sessão autenticada indisponível no Supabase externo

- [x] Ficha bota: Vivo lateral + Vermelho e Viés ponta cano; versão 27 ativa
- [x] Recomendar Preto para couro preto/malhado/marrom; descrição e PDF A5 conferido
- [x] Bloquear modelos sem viés (inclusive scanner) e completar 379 snapshots de estoque sem alterar nome/foto/SKU
- [x] 42 testes passaram: persistência, recomendações, preço, modelos e reposição; PDF gerado e conferido
- [ ] Conferir nova ficha e edição de modelos com login real — bloqueado: sessão indisponível no Supabase externo

- [x] Prazo: nome opcional do aviso separado do motivo, sem exibir progressos em Meus Pedidos
- [x] Prazo: 10 testes passaram; compilação OK
- [ ] Prazo: conferir edição e aviso com login real — bloqueado: sessão indisponível no Supabase externo

- [x] Contexto de sessão estabilizado: 12 testes passaram; Prazo visível na tela da usuária sem erro; visita local deslogada redireciona ao login sem erros

- [x] Desmanchar: campos obrigatórios "Modelo" e "Qual tamanho vai montar?" (tamanhos conforme o modelo, como na ficha), sem valor; 23 testes passaram
- [x] Desmanchar: 4-1227DESM e 4-1228DESM conferidos no banco com tamanho 35
- [ ] Desmanchar: preencher modelo e sola de 4-1227DESM e 4-1228DESM — aguardando a usuária informar o modelo
- [x] Montagem: telas de mudança de progresso mostram cobrar montagem / erro montagem / cobrar 1 pé para Desmanchar e pedido de erro
- [x] Montagem: montagem_enviar_especial lê extra_detalhes.modeloMontar e grava montagem_modelo, usado pela baixa e pelos resumos; migração aplicada após a manutenção
- [ ] Montagem: conferir o fluxo com login real — bloqueado: sessão indisponível no Supabase externo

- [x] Desmanchar: ficha A5 (cabeçalho, canhoto e sola) e etiqueta 60×40 imprimem modelo e tamanho que vão montar; 4 testes passaram e PDFs de teste conferidos (código de barras não renderiza no ambiente de teste)

- [x] Desmanchar: sola preenchida como na ficha (tipo, bico, cor da sola, cor da vira) com tabela de preço própria (couro 60, borracha preta 25, borracha marrom/branca 40, jump 30, infantil 25, PVC 25, PVC off white 40, rústica 30, borracha city 30, vira preta/rosa +10); canhoto igual ao da ficha normal
- [x] Desmanchar: função reconciliar-precos publicada com a nova tabela; 13 testes de preço/campos passaram e ficha de teste conferida
- [ ] Desmanchar: conferir os novos campos de sola com login real — bloqueado: sessão indisponível no Supabase externo

- [x] Desmanchar: couro R$ 65 nos campos novos de sola (antigos "De couro" mantêm R$ 60); Modelo e Tamanho primeiro, sola liberada só depois dos dois

- [x] Vendedores comum/site: gráfico com períodos, múltiplos produtos e séries iguais ao admin, sem filtro vendedor
- [x] Vendedores: 13 testes passaram (consulta própria comum/site, períodos, produtos e séries); compilação OK
- [ ] Vendedores: conferir gráfico com login real — sessão indisponível no Supabase externo
