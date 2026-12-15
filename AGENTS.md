# Project architecture decisions

- Boot trim keeps `cor_vivo` as the lateral-piping key and stores top-shaft binding in `vies_ponta_cano`; active database variations drive selectors and template validation, and stock snapshots inherit the field, so versions preserve existing selections without duplicating metadata.

- Stock replenishment reuses `estoque_produtos.ficha_snapshot` through `estoqueGrade` and explicit confirmation; existing product metadata is read-only in replenishment and stock-entry orders, while `EstoqueProdutoConfigButton` uses the existing stock-edit RPC to edit the catalog without changing production specifications.
- Stock batches store a shared grade ID in order details; only orders created with that ID can be bulk-edited, so products registered before it stay untouched.

- Assembly repair returns share `RetornoMontagemActions` in list/detail controls and `montagemValores` for half-rate calculation; server-side role, product and final-stage checks prevent invalid repair returns.

- Reusable fiscal customer/carrier controls share `CadastroFiscal` and explicit field allowlists in `src/lib/fiscal/cadastros.ts`; invoice items, payments and shipment volumes never leak into reusable registrations.

- Fiscal PDF generation lives in `src/lib/fiscal` and reads authorized NF-e records; this keeps printing separate from authorization and prevents draft data from becoming a DANFE.
- The NF-e list (`NotasFiscaisPage`) and one-off invoices (`NovaNotaFiscalForm`) reuse `transmitirNotaBagy` and `BagyNfeMenu` (via `notaId`), so a single emission and action path covers every note.
- Bulk Bagy NF-e authorization runs sequentially and retains only invalid or rejected orders in the selection; this prevents numbering conflicts and focuses correction work.
- A Bagy order may have only one active normal NF-e (processing or authorized); complementary and return notes remain separate, preventing duplicate fiscal authorization.
- Shipping labels go through edge function `envio-etiqueta` (Correios contract CWS / Melhor Envio / showroom pickup) and are stored in the private `etiquetas-envio` bucket; credentials never reach the browser.

- A Bagy NF-e return (devolução) marks the original normal note as `devolvida`, which frees a new normal note for the exchange order (TROCA+number); the history stays intact and only one active note exists.
- The Bagy order list loads without `payload` and links portal orders with one candidate query, matching numbers in memory; this avoids slow ILIKE scans.
- The pricing calculator (`/calculadora`) embeds `OrderPage`/`BeltOrderPage` with `calcMode`, receiving price and selections through `CalcEmitter`; this reuses the real production form instead of duplicating price rules.
- Purchase NF-e (DF-e) lookup runs only on a manual click in the "Compras" tab, chaining batches with a 10s pause and never locking the screen; SEFAZ 656 only stops the current run (user rejected a 1h lock).
- Purchase list filtering is isolated in `src/lib/fiscal/comprasFiltros.ts`; list criteria never become DF-e distribution parameters because SEFAZ supports NSU or access-key lookup, not supplier/date filters.
- Purchase bulk actions retain selection across filters/pages, send science sequentially through the existing proxy, and delete only selected local records through admin-master RLS after confirmation; this avoids concurrent fiscal calls and unintended deletion.
- Calculator surcharge split (base vs. post-tariff add-ons, including current and legacy development fields) lives in `src/lib/calcAdicionais.ts`; keeps the rule testable and shared by live pricing and saved-quote recalculation.
- Admin sales chart period bucketing lives in `src/lib/salesChartPeriod.ts`, while `get_sales_chart_admin` checks admin_master and aggregates server-side; the seller chart uses `get_sales_chart_vendedor` as SECURITY INVOKER, authenticated profile identity and existing order RLS to restrict results, with URL filters and TanStack Query.
- Configurable non-business days (`dias_nao_uteis`) are loaded once by `DiasNaoUteisLoader` into the synchronous store in `src/lib/holidays.ts`; deadline code calls `isBusinessDay(date, stage)` through `getOrderDeadlineInfo`, so every screen shares one rule without async deadline math.

- Non-business-day notice names are persisted independently from reasons and stages; display formatting never changes the business-day predicate.
- Deadline configuration navigation and page content share `canAccessPrazo`; direct tab access must use the same check as menu visibility to prevent inconsistent access.
- Authentication context identity lives in a dedicated non-component module; provider/helper hot updates must reuse it so existing consumers never lose their provider.
- Desmanchar and error orders reach assembly through `EnvioMontagemDialog` and the `montagem_enviar_especial` RPC, gated by `precisaEscolherCobrancaMontagem`; the RPC copies the Desmanchar's `extra_detalhes.modeloMontar` into `montagem_modelo` (read by checkout and period summaries, kept in sync on edit), so charging flags and rate model are set server-side and one dialog serves every progress control.
- Desmanchar print and price data live in `src/lib/desmancharFicha.ts`: `getDesmancharFicha` reads model/size/sole from extra details (the order row keeps placeholders) and `desmancharPriceItems`/`desmancharTotal` price the sole with the Desmanchar table, mirrored in edge function `reconciliar-precos`; every printout and price breakdown must go through these helpers so ficha sole prices never leak in.
