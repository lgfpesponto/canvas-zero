# Regras de Negócio — Sistema 7 Estrivos

## Reposição e dados de entrada no estoque

- Na edição dos dados para entrada no estoque, “Editar todos da mesma grade” altera somente nome do produto, foto e raiz do SKU, com sufixo do tamanho de cada pedido; não altera ficha técnica, quantidade ou preço. A lista de pedidos exige confirmação antes de salvar.
- A edição em lote vale apenas para pedidos de estoque criados a partir de agora, que guardam o identificador da grade. Pedidos antigos não mostram o botão “Editar todos da mesma grade” e continuam com edição individual.
- Ao encontrar o nome de um produto já cadastrado no estoque, a criação pergunta se é reposição/igual ao modelo. “Sim” preenche ficha, foto e SKUs do cadastro; “Não” exige outro nome. Nome, foto e SKUs de reposições não são editáveis nesse fluxo ou no painel de entrada, inclusive em edição por grade.
- Produtos já existentes permitem alterar nome, foto e SKU somente em “Configurar produto”, na página de estoque, mediante salvamento explícito. A trava dos pedidos de reposição e entrada não impede essa edição no próprio cadastro; nenhum produto existente é alterado automaticamente.

> **Última atualização**: 2026-04-10
> Este documento reflete fielmente as regras implementadas no código-fonte. Qualquer alteração no sistema deve ser refletida aqui.

## NF-e e DANFE

- Cadastros de cliente e transportadora são salvos explicitamente e reutilizados pelo botão Preencher dados. Cliente guarda documento, dados fiscais, contato e endereço; transportadora guarda identificação, endereço e veículo. Produtos, pagamento, frete, volumes e pesos não pertencem aos cadastros. Atualizar cadastro existente pede confirmação e não altera notas anteriores.

- Compras recebidas: seleção acumulada entre páginas/filtros; ciência em lote somente para pendentes, sequencialmente com intervalo de 10 segundos e opção Parar. Erros ficam selecionados; SEFAZ 656 interrompe só o lote atual, sem trava de uma hora.
- Apenas `admin_master` exclui compras recebidas, com confirmação explícita dos registros selecionados. Exclusão é local ao portal: não cancela NF-e nem desfaz ciência na SEFAZ; consultas posteriores podem trazer a nota novamente.

- O DANFE só pode ser impresso para NF-e autorizada, com chave de acesso e protocolo.
- O DANFE simplificado usa etiqueta térmica fixa de 100 × 150 mm; o DANFE completo usa A4.
- Em homologação, ambos exibem “SEM VALOR FISCAL”.
- Venda de produção própria usa CFOP 5101/6101 para contribuinte e 5107/6107 para não contribuinte, com escolha editável antes da emissão.
- O total aproximado de tributos só aparece quando os percentuais federal e estadual estão configurados para todos os itens com valor.
- Na emissão em massa da Bagy, **Enviar todas corretas** transmite sequencialmente apenas notas sem erros; as autorizadas saem da seleção e permanecem selecionados somente os pedidos inválidos ou rejeitados para correção.
- A edição fiscal do pedido Bagy permite corrigir dados comerciais, endereço, envio e campos dos itens existentes, sem apagar itens nem alterar o payload original recebido da Bagy.
- Um pedido Bagy só pode ter uma NF-e normal ativa (processando ou autorizada); rejeição, erro e cancelamento permitem nova tentativa, enquanto notas complementares e devoluções não contam como duplicidade.
- Os botões **Imprimir NF-e** e **Imprimir etiqueta NF-e** ficam disponíveis no pedido somente após autorização, com chave e protocolo.
- Campos fiscais sem valor no DANFE são mostrados zerados: valores monetários com duas casas, ICMS com quatro casas e IPI com duas casas.

---

## A. Modelos e Preços

| Modelo | Preço |
|--------|-------|
| Bota Tradicional | R$260 |
| Bota Feminino | R$260 |
| Bota Peão | R$260 |
| Bota Montaria (40) | R$270 |
| Coturno | R$240 |
| Destroyer | R$200 |
| Capota | R$230 |
| Capota Bico Fino | R$230 |
| Capota Bico Fino Perfilado | R$230 |
| Cano Médio | R$205 |
| Botina | R$200 |
| Bota Infantil | R$170 |
| Botina Infantil | R$160 |
| Bota Over | R$270 |
| Urbano | R$260 |
| Bota Bico Fino Feminino | R$260 |
| Bota Bico Fino Perfilado | R$260 |
| Tradicional Bico Fino | R$260 |
| Cano Médio Infantil | R$160 |
| City | R$270 |
| Cano Inteiro | R$260 |

**Fonte**: `MODELOS` em `src/lib/orderFieldsConfig.ts`

---

## B. Vinculação Tamanho → Modelo

| Faixa | Modelos disponíveis |
|-------|---------------------|
| 24–33 | Bota Infantil, Botina Infantil, Cano Médio Infantil |
| 34–45 | Bota Tradicional, Bota Feminino, Bota Peão, Bota Montaria (40), Coturno, Destroyer, Capota, Bota Over, Capota Bico Fino Perfilado, Cano Médio, Botina, Urbano, Bota Bico Fino Perfilado, Tradicional Bico Fino, Cano Inteiro |

| 33–40 | Bota Bico Fino Feminino, Capota Bico Fino |
| 34–40 | City |

**Fonte**: `getModelosForTamanho()` em `src/lib/orderFieldsConfig.ts`

---

## C. Blocos de Modelo → Solado → Bico → Cor Sola → Cor Vira → Forma

O sistema define **5 blocos** que controlam toda a cadeia de dependências entre campos:

### Bloco INFANTIL
**Modelos**: Bota Infantil, Botina Infantil, Cano Médio Infantil

| Campo | Valor |
|-------|-------|
| Solado | Infantil (R$0) |
| Bico | Quadrado |
| Cor Sola | *(campo oculto — retorna null)* |
| Cor Vira | Bege (R$0) |
| Forma | 1652 |

### Bloco CITY
**Modelos**: City

| Campo | Valor |
|-------|-------|
| Solado | Borracha City (R$0) |
| Bico | Fino Ponta Redonda |
| Cor Sola | Preto (R$0) |
| Cor Vira | Neutra (R$0) |
| Forma | 13446 |

### Bloco TRADICIONAL
**Modelos**: Bota Tradicional, Bota Feminino, Bota Peão, Bota Montaria (40), Coturno, Destroyer, Capota, Cano Médio, Botina, Urbano, Cano Inteiro

| Campo | Regras |
|-------|--------|
| **Solados** | Borracha (R$0), Couro Reta (R$60), Couro Carrapeta (R$60), Couro Carrapeta com Espaço Espora (R$60), Jump (R$30), Rústica (R$0) |
| *Se bico = Redondo* | *Remove Jump e Rústica da lista* |
| **Bico** | Quadrado, Redondo |
| *Se solado = Rústica* | *Apenas Quadrado* |
| **Cor Sola (Borracha)** | Marrom (R$20), Preto (R$0), Branco (R$20) |
| *Borracha + bico Redondo* | *Apenas Preto (R$0) e Branco (R$20)* |
| **Cor Sola (Couro Reta / Carrapeta / Carrapeta c/ Espaço)** | Madeira (R$0), Avermelhada (R$10), Pintada de Preto (R$0) |
| **Cor Sola (Jump)** | *(campo oculto — retorna null)* |
| **Cor Sola (Rústica)** | *(campo oculto — retorna null)* |
| **Cor Vira (Borracha)** | Bege (R$0), Rosa (R$10), Preto (R$10) |
| **Cor Vira (Rústica)** | *(campo oculto)* |
| **Cor Vira (demais solados)** | Neutra (R$0) |
| **Forma (bico Quadrado)** | 2300 |
| **Forma (bico Redondo)** | 7576 |

### Bloco BICO FINO FEMININO
**Modelos**: Bota Bico Fino Feminino, Capota Bico Fino

| Campo | Regras |
|-------|--------|
| **Solados** | PVC (R$0), Couro Reta (R$60) |
| **Bico** | Fino Ponta Redonda |
| **Cor Sola (PVC)** | Preto (R$0), Off White (R$0), Marrom (R$0) |
| **Cor Sola (Couro Reta)** | Madeira (R$0), Avermelhada (R$10), Pintada de Preto (R$0) |
| **Cor Vira** | Neutra (R$0) |
| **Forma** | 6761 |

### Bloco PERFILADO
**Modelos**: Bota Bico Fino Perfilado, Bota Over, Capota Bico Fino Perfilado, Tradicional Bico Fino

| Campo | Regras |
|-------|--------|
| **Solados** | PVC (R$0), Couro Reta (R$60) |
| **Bico (PVC)** | Fino Agulha Ponta Quadrada |
| **Bico (Couro Reta)** | Fino Agulha Ponta Quadrada, Fino Agulha Ponta Redonda |
| **Cor Sola (PVC)** | Marrom (R$0) |
| **Cor Sola (Couro Reta)** | Madeira (R$0), Avermelhada (R$10), Pintada de Preto (R$0) |
| **Cor Vira** | Neutra (R$0) |
| **Forma** | 4394 |

**Fonte**: `getBlockForModelo()`, `getSoladosForModelo()`, `getBicosForModeloSolado()`, `getCorSolaOptions()`, `getCorViraOptions()`, `getForma()` em `src/lib/orderFieldsConfig.ts`

---

## D. Pesponto Condicional

Modelos que **não exibem** os campos Cor da Borrachinha e Cor do Vivo (exibem apenas Cor da Linha):

- Botina
- Botina Infantil
- Destroyer
- Coturno

**Fonte**: `HIDE_PESPONTO_EXTRAS` em `src/lib/orderFieldsConfig.ts`

---

## E. Couros e Adicional por Tipo

### Tipos de Couro com adicional de preço

| Tipo | Adicional |
|------|-----------|
| Estilizado em Dinossauro | +R$50 |
| Estilizado em Tatu | +R$40 |
| Aramado | +R$40 |
| Escamado | +R$20 |
| Estilizado Duplo | +R$20 |
| Vaca Holandesa | +R$15 |
| Vaca Pintada | +R$15 |
| Estilizado em Avestruz | +R$10 |

### Tipos de Couro sem adicional
Crazy Horse, Látego, Fóssil, Napa Flay, Floter, Nobuck, Estilizado em Arraia, Estilizado em Tilápia, Egípcio, Estilizado em Jacaré, Estilizado em Cobra

### Cores de Couro
Nescau, Café, Marrom, Preto, Telha, Mostarda, Bege, Azul, Vermelho, Rosa, Branco, Off White, Pinhão, Verde, Amarelo, Brasileiro, Americano, Cappuccino, Areia, Mustang, Rosa Neon, Laranja, Cru, Havana, Petróleo, Malhado, Chocolate, Castor

**Fonte**: `TIPOS_COURO`, `COURO_PRECOS`, `CORES_COURO` em `src/lib/orderFieldsConfig.ts`

---

## F. Bordados por Região

Cada região (Cano, Gáspea, Taloneira) possui lista e preços distintos.

### Exemplos de diferença de preço por região

| Bordado | Cano | Gáspea | Taloneira |
|---------|------|--------|-----------|
| Florência | R$25 | R$15 | R$10 |
| Peão Elite G | R$35 | R$20 | — |
| Velho Barreiro | R$70 | R$35 | — |
| Rozeta | R$35 | R$20 | — |
| Milionário | R$35 | R$20 | — |
| Monster | R$35 | R$20 | — |
| Logo Marca | R$50 | R$50 | R$50 |
| N. Senhora P | R$10 | R$10 | R$10 |

As listas completas estão nos arrays `BORDADOS_CANO`, `BORDADOS_GASPEA`, `BORDADOS_TALONEIRA`.

Bordados variados (disponíveis em todas as regiões): R$5, R$10, R$15, R$20, R$25, R$30, R$35.

**Fonte**: `src/lib/orderFieldsConfig.ts`

---

## G. Laser e Glitter

| Região | Laser | Glitter |
|--------|-------|---------|
| Cano | R$50 | R$30 |
| Gáspea | R$50 | R$30 |
| Taloneira | R$0 | R$0 |

### Opções de Laser
Cruz, Bridão, Pipoco, Ouro, Florência Brilhante, Folhas, Lara, Rodeio, Iluminada, Cruz Asas, Beca, Coração, Cruz Circular, Cruz Zero, Borboleta, Lívia, Luíza, Duquesa, Julia, Anjo, Pintura Cavalo, Outro

### Cores de Glitter
Dourado, Prata, Rosa Claro, Rosa Pink, Azul, Preto, Marrom, Vermelho

**Fonte**: `LASER_OPTIONS`, `COR_GLITTER`, constantes de preço em `src/lib/orderFieldsConfig.ts`

---

## H. Adicionais Fixos

| Item | Valor |
|------|-------|
| Sob medida | +R$50 |
| Nome bordado | +R$40 |
| Estampa | +R$30 |
| Trice | +R$20 |
| Costura atrás | +R$20 |
| Tiras | +R$15 |
| Pintura | +R$15 |
| Franja | +R$15 |
| Corrente | +R$10 |

**Fonte**: constantes `*_PRECO` em `src/lib/orderFieldsConfig.ts`

---

## I. Metais

| Campo | Opções |
|-------|--------|
| Área | Inteira (R$30), Metade da Bota (R$15) |
| Tipo | Rebite, Bola Grande |
| Cor | Níquel, Ouro Velho, Dourado |
| Strass | R$0,60/un |
| Cruz metal | R$6/un |
| Bridão metal | R$3/un |
| Cavalo metal | R$5/un |

**Fonte**: `AREA_METAL`, `TIPO_METAL`, `COR_METAL`, constantes unitárias em `src/lib/orderFieldsConfig.ts`

---

## J. Acessórios (embutidos na bota)

| Acessório | Preço |
|-----------|-------|
| Kit Faca | R$70 |
| Kit Canivete | R$60 |
| Kit Cantil | R$40 |
| Bolso | R$50 |
| Zíper inteiro | R$40 |

**Fonte**: `ACESSORIOS` em `src/lib/orderFieldsConfig.ts`

---

## K. Desenvolvimento

Na calculadora, desenvolvimentos de bordado, laser e estampa (incluindo o campo legado) são adicionais: saem da base de custo que recebe tarifas e somam depois delas, junto aos demais adicionais. Varejo mantém Pix com 10% de desconto; atacado mantém Pix integral, sem desconto. Valores da ficha de produção não mudam.

| Tipo | Preço |
|------|-------|
| Estampa | R$150 |
| Laser | R$100 |
| Bordado | R$50 |

**Fonte**: `DESENVOLVIMENTO` em `src/lib/orderFieldsConfig.ts`

---

## L. Carimbo

| Opção | Preço |
|-------|-------|
| Até 3 Carimbos | R$20 |
| Até 6 Carimbos | R$40 |

**Fonte**: `CARIMBO` em `src/lib/orderFieldsConfig.ts`

---

## M. Vira Oculta na Impressão

Cores de vira que **não aparecem** na descrição/PDF: **Bege** e **Neutra**.

**Fonte**: `VIRA_HIDDEN` em `src/lib/orderFieldsConfig.ts`

---

## N. Extras (Produtos Avulsos)

| Produto | Preço Base |
|---------|-----------|
| Tiras Laterais | R$15 |
| Desmanchar | Manual (a partir de R$65) |
| Kit Canivete | R$30 (+R$30 se vai canivete) |
| Kit Faca | R$35 (+R$35 se vai canivete) |
| Carimbo a Fogo | R$20 (1-3) ou R$40 (4-6) |
| Revitalizador (Unidade) | R$10/un |
| Kit 2 Revitalizador | R$26/kit |
| Gravata Country | R$30 |
| Adicionar Metais | Variável |
| Chaveiro c/ Carimbo | R$50 |
| Bainha de Cartão | R$15 |
| Regata | R$50 |
| Bota Pronta Entrega | Valor manual + extras embutidos |
| Gravata Pronta Entrega | R$30 |
| Palmilha | R$10/un (campos: tamanho 24–45, formato do bico Quadrado/Redondo/Fino) |

> **Importante**: No banco de dados, o campo `preco` dos extras já armazena o valor total. Não multiplicar por quantidade na exibição da lista.

**Fonte**: `src/lib/extrasConfig.ts`

---

## O. Gravata Pronta Entrega

| Campo | Opções |
|-------|--------|
| Cor da tira | Preto, Marrom, Off White, Laranja |
| Tipo metal | Bota, Chapéu, Mula, Touro, Bridão Estrela, Bridão Flor, Cruz, Nossa Senhora |
| Cor do brilho | Preto, Azul, Rosa, Cristal *(só visível se metal = Bridão Estrela ou Bridão Flor)* |

**Fonte**: `src/lib/extrasConfig.ts`

---

## P. Bota Pronta Entrega — Extras Embutidos

Extras possíveis dentro de Bota PE:
- Adicionar Metais
- Carimbo a Fogo
- Kit Faca
- Kit Canivete
- Tiras Laterais

**Fonte**: `src/lib/botaExtraHelpers.ts`

---

## Q. Cintos

| Tamanho | Preço |
|---------|-------|
| 1,10 cm | R$100 |
| 1,25 cm | R$130 |
| 50 cm | R$70 |
| 70 cm | R$70 |

| Adicional | Preço |
|-----------|-------|
| Bordado P | +R$10 |
| Nome bordado | +R$40 |
| Carimbo 1-3 | +R$20 |
| Carimbo 4-6 | +R$40 |

**Fivelas**: Prata com Strass, Preta com Strass, Prata Touro, Prata Flor, Infantil, Quadrada, Outro

**Status do cinto** (8 etapas): Em aberto → Corte → Bordado → Pesponto → Expedição → Entregue → Cobrado → Pago

**Fonte**: `src/pages/BeltOrderPage.tsx`, `BELT_STATUSES` em `src/lib/order-logic.ts`

---

## R. Fluxos de Status

### Botas (23 etapas)
Em aberto → Aguardando → Aguardando Couro → Emprestado → Corte → Sem bordado → Bordado Dinei → Bordado Sandro → Bordado Giovane → Entrada Bordado 7Estrivos → Baixa Bordado 7Estrivos → Pesponto 01 → Pesponto 02 → Pesponto 03 → Pesponto 04 → Pesponto 05 → Pesponto 06 → Pesponto 07 → Pesponto 08 → Pesponto 09 → Pesponto 10 → Pesponto Ailton → Pespontando → Montagem → Montagem Ailton → Revisão → Expedição → Baixa Estoque → Baixa Site (Despachado) → Entregue → Cobrado → Pago

Observação: **Bordado Giovane** só pode ser atingido a partir de **Baixa Corte** e só avança para **Pesponto 01–05** ou **Pesponto Ailton** (não passa por Pespontando). **Pesponto Ailton** só avança para **Montagem Ailton**; **Montagem** recebe apenas de **Pespontando**. **Montagem Ailton** segue os mesmos destinos de Montagem (Revisão / Expedição / Baixa Site / Baixa Estoque). A restrição vale para novas transições — pedidos já em etapas anteriores permanecem onde estão.

> **Vendedores não veem**: "Baixa Estoque" e "Baixa Site (Despachado)" — usam `PRODUCTION_STATUSES_USER`

### Extras (6 etapas)
Em aberto → Produzindo → Expedição → Entregue → Cobrado → Pago

### Cintos (8 etapas)
Em aberto → Corte → Bordado → Pesponto → Expedição → Entregue → Cobrado → Pago

**Fonte**: `PRODUCTION_STATUSES`, `PRODUCTION_STATUSES_USER`, `EXTRAS_STATUSES`, `BELT_STATUSES` em `src/lib/order-logic.ts`

---

## S. RBAC (Controle de Acesso)

### Roles

| Role | Descrição |
|------|-----------|
| `admin_master` | Acesso total. Pode dar desconto (requer justificativa), limpar pedidos, gerenciar usuários |
| `admin_producao` | Relatórios, quadro de solado, alteração de status. **Proibido** ser vendedor em pedidos |
| `vendedor_comissao` | Dashboard com painel de comissão. Campo cliente visível para ADMs |
| `vendedor` | Acesso básico aos próprios pedidos |

### Regras de acesso

| Ação | Quem pode |
|------|-----------|
| Alteração de status de produção | `admin_master`, `admin_producao` (`ADMIN_STATUS_ROLES`) |
| Aplicar desconto | Apenas `admin_master` (requer justificativa obrigatória) |
| Gerenciar usuários | Apenas `admin_master` |
| Ver todos os pedidos | Admins (via `is_any_admin` no RLS) |
| Ver próprios pedidos | Vendedores (via `auth.uid() = user_id` no RLS) |

### Proteção de rotas

As rotas não possuem guards explícitos no React Router. A proteção é feita por:
1. Redirect no `AuthContext` (se não logado → `/login`)
2. RLS do Supabase (isolamento de dados)
3. Verificação de role no componente (ex: `UsersManagementPage` verifica `isAdmin`)

> **Melhoria futura sugerida**: Implementar guards explícitos nas rotas do React Router.

**Fonte**: `src/contexts/AuthContext.tsx`, `ADMIN_STATUS_ROLES` em `src/lib/order-logic.ts`

---

## T. Comissão

| Regra | Valor |
|-------|-------|
| Valor por venda qualificada | R$10 |
| Meta mensal | 60 vendas |
| Comissão paga se | vendas ≥ 60 no mês |

### Vendas qualificadas
- Bota (ficha normal)
- Bota Pronta Entrega
- Regata

### Pedidos excluídos da contagem
Prefixos: `TROCA`, `REFAZENDO`, `ERRO`, `INFLUENCER`

**Fonte**: `src/components/CommissionPanel.tsx`

---

## U. Numeração de Pedidos

| Tipo | Formato | Exemplo |
|------|---------|---------|
| Padrão | `7E-AAAA0001` | 7E-20260001 |
| Grade | `baseNumeroTamanhoSeq` | 7E-20263401 |

Duplicatas são bloqueadas em tempo real via `useCheckDuplicateOrder`.

**Fonte**: `src/hooks/useCheckDuplicateOrder.ts`

---

## V. Dias Úteis de Produção

| Tipo | Dias úteis |
|------|-----------|
| Bota | 15 dias úteis (default DB: `dias_restantes = 10`) |
| Cinto | 5 dias úteis |
| Extra | 1 dia útil |

---

### Dias não úteis (Configurações > Prazo)

- Fim de semana e feriados não contam no prazo. Um feriado pode ser removido em Configurações > Prazo e volta a contar como dia útil.
- A página Configurações > Prazo é exclusiva de admin_master. Ela permite criar dias não úteis (um dia ou um período, com motivo), que não são descontados do prazo de produção nem dos extras.
- Um dia não útil pode valer só para alguns progressos: só o pedido que estava nesse progresso no dia tem o dia descontado (dias passados pelo histórico; hoje/futuro pela etapa atual).
- Meus Pedidos mostra o aviso "Dias não úteis descontados do prazo" com apenas o dia/período e o nome opcional personalizado (vazio mostra só o período), sem motivo automático nem "somente"/progressos; a seleção de progressos continua regendo o cálculo. A lista "Prazo de produção atual" fica somente na página Prazo, não em Meus Pedidos.

## W. Couro — Prioridade para Relatórios

Ordem de prioridade na exibição: Crazy Horse > Látego > Nobuck > Fóssil > Floater > Napa Flay

**Fonte**: `src/pages/PiecesReportPage.tsx`

---

## X. Boot Calculator (Landing Page)

O componente `BootCalculator` na página inicial usa preços **ilustrativos** (`BASE_PRICE = R$650`) que **NÃO refletem** os preços reais do sistema. É apenas uma demonstração visual.

**Fonte**: `src/components/BootCalculator.tsx`

---

## Y. Cor da Linha / Borrachinha / Vivo

| Campo | Opções |
|-------|--------|
| Cor da Linha | Bege, Branca, Preta, Café, Vermelha, Azul, Verde, Rosa, Amarelo, Laranja |
| Cor Borrachinha | Preto, Marrom, Branco, Rosa |
| Cor do Vivo | Preto, Branco, Rosa, Azul, Laranja |

**Fonte**: `COR_LINHA`, `COR_BORRACHINHA`, `COR_VIVO` em `src/lib/orderFieldsConfig.ts`

---

## Z. Gênero

Opções: Feminino, Masculino

**Fonte**: `GENEROS` em `src/lib/orderFieldsConfig.ts`

---

## AA. Tamanhos

Faixa: 24 a 45 (22 tamanhos)

**Fonte**: `TAMANHOS` em `src/lib/orderFieldsConfig.ts`

## AB. Rastreio público do pedido

Cada pedido possui um link público de acompanhamento (sem login):
`{origem}/rastreio/{order.id}`

- O detalhe do pedido no portal exibe, na linha do prazo, dois botões: **Copiar** (copia o link) e **Abrir** (abre em nova aba).
- A página `/rastreio/:id` fica fora do `ChromeWrapper` (sem Header/Banner/FAB) e mostra: cabeçalho com Pedido + Vendedor, prazo total + restante, stepper de progresso (Em aberto → Corte/Laser → Bordado → Pesponto → Montagem → Revisão → Expedição → Entregue), detalhes/ficha do pedido e QR Code (`order.fotos[0]`). O histórico de produção **não** é exibido.
- Dados sensíveis são omitidos: valores em R$, cliente, comissão, conferido, ajustes, comprovantes.
- Acesso é feito via RPC `public.get_public_tracking(uuid)` (security definer, executável por `anon`). Não há `SELECT` direto liberado para `anon` em `orders`. UUID na URL funciona como token (não enumerável).

## AC. Ficha atual — regras de preenchimento (versão 20 da ficha bota)

Estas regras vivem no **código**, não no snapshot de `ficha_versoes`. Salvar uma nova versão no modo "editar ficha" (ou reverter uma versão antiga) altera apenas **dados** — categorias, campos, variações e prazo. O formato da ficha e as regras abaixo **nunca** são descartados por uma edição de variação.

**Navegação por Enter** (`src/lib/fichaNav.ts`, `src/hooks/useFichaKeyboardNav.ts`)
- Foco inicial no campo "URL da foto"; Enter avança campo a campo na ordem **visual** da ficha, atravessando categorias.
- Ordenação usa o bloco do campo (rótulo + controle), para que rótulos em 2 linhas não desalinhem a sequência.
- Campos já preenchidos são pulados; campos marcados `data-ficha-filled="false"` (Tem/Não tem, vendedor, metais quantificáveis) nunca são pulados.
- Enter em campo de seleção abre a lista; segundo Enter confirma e avança. Em textarea, Enter avança e Shift+Enter quebra linha.
- Campos "Tem / Não tem": 1º Enter abre, 2º seleciona; com "Tem" e campo de descrição, seta → leva à descrição e Enter avança.
- Múltipla seleção: Enter/Espaço marca variações sem sair do campo; no pop-up "expandir" o foco inicia na busca, setas navegam e OK/Enter fecha e avança.

**Sugestões automáticas de cor** (`src/lib/corSugestoes.ts`)
- Cor da Linha / Borrachinha / Vivo sugeridas a partir da cor do couro do cano (comparação por radical: branco/branca, preto/preta...).
- Cores de Bordado / Laser / Recorte: ao ativar outra parte, a cor já usada na categoria é sugerida.
- Tipo e cor do couro preenchidos em uma parte (cano/gáspea/taloneira) são sugeridos para as demais.

**Metais**
- "Não tem" em Área do Metal (R$ 0) pula Tipo e Cor e vai para Strass; "Metade/Inteira" marca Rebite e foca a Cor.
- Enter percorre os 5 metais quantificáveis (strass, bola grande, cruz, bridão, cavalo) antes de Acessórios.

**Layout e atalhos**
- Ficha centralizada; Menu de categorias e Atalhos como botões flutuantes (pop-up), painel de foto acompanhando a rolagem.
- Atalhos: Ctrl+S salvar, Ctrl+R modelos, Ctrl+L limpar (sem confirmação), Ctrl+E criar modelo, Ctrl+X expandir campo de múltipla seleção, Ctrl+M menu de categorias (setas + Enter levam ao primeiro campo da categoria).
- Cabeçalho: número do pedido automático por prefixo (sem texto explicativo), cliente opcional; campos de quantidade começam vazios.

## AD. Conserto de um pé — montagem

### Atualização da ficha bota: vivo lateral e viés ponta cano

- Vivo passa a se chamar **Vivo lateral**, mantendo suas seleções existentes e acrescentando **Vermelho**.
- **Viés ponta cano** é seleção obrigatória, com Vermelho, Rosa, Bege, Café, Preto, Branco e Azul; variações são gerenciadas no editor da ficha e começam com adicional R$ 0.
- A sugestão usa a cor do couro do cano: preto, malhado e todos os tons marrons (incluindo café/nescau/chocolate) → Preto; branco/off-white/cru → Branco; bege/areia → Bege; rosa → Rosa; vermelho/telha → Vermelho; azul/petróleo → Azul. Sem correspondência → Preto; a seleção manual prevalece.
- Modelos rascunho sem viés válido precisam ser editados e salvos antes de preencher/comprar/gerar ficha. Rascunhos de pedidos incompletos continuam permitindo abrir a edição.
- Os dois campos aparecem na descrição do pedido e no PDF de produção. Só o viés ausente dos snapshots de botas em estoque é pré-preenchido; nome, foto, SKU e seleções antigas não são alterados.
- A mudança é salva numa nova versão ativa, preservando o histórico das versões anteriores.

- Ao retornar uma bota das etapas finais (Baixa Montagem, Revisão, Expedição, Baixa Estoque, Baixa Site, Entregue, Conferido, Cobrado ou Pago) para Montagem/Montagem Ailton, os administradores podem selecionar **Conserto 1 pé**, ao lado de **Erro montagem**, com motivo opcional registrado no histórico.
- Na baixa, o conserto cobra **50% da mão de obra do modelo**, não do preço de venda: R$ 19 → R$ 9,50; R$ 21 → R$ 10,50; R$ 23 → R$ 11,50, multiplicado pela quantidade do pedido.
- Erro montagem continua sem nova cobrança; selecionar uma opção desmarca a outra. Montagem normal mantém o valor integral.
- A lista de baixas e o PDF em duas vias discriminam consertos e seus totais.

## Desmanchar e pedido de erro na montagem

- Desmanchar: "Modelo" e "Qual tamanho vai montar?" são obrigatórios, vêm primeiro (antes da sola e da troca de gáspea) e não somam valor; a sola só abre depois dos dois. Os tamanhos seguem o modelo, como na ficha da bota.
- Desmanchar é o único extra que passa por Montagem / Montagem Ailton / Baixa Montagem.
- Ao enviar Desmanchar ou pedido de erro para a montagem, escolher: cobrar montagem (inteira), erro montagem (não cobra) ou cobrar 1 pé (50%). A baixa e os resumos da montagem seguem a escolha.
- O valor de montagem do Desmanchar vem do modelo preenchido no próprio pedido.
- Sola do Desmanchar: preenchida como na ficha (tipo de sola, formato do bico, cor da sola, cor da vira), mas com preço próprio: couro R$ 65 (pedidos antigos com "De couro" mantêm R$ 60); borracha preta R$ 25; borracha marrom/branca R$ 40; jump R$ 30; infantil R$ 25; PVC R$ 25; PVC off white R$ 40; rústica R$ 30; borracha city R$ 30; vira preta ou rosa +R$ 10. Base R$ 65; troca de gáspea/taloneira R$ 35.
