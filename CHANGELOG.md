# Changelog

Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

## [0.3.0]

### Added

- **Comparação Orçamento vs Versões**: Nova funcionalidade para comparar a versão atual de um orçamento com versões anteriores
  - Nova página `/compare-versions` com formulário de entrada e seleção de versão
  - Componentes: `VersionInputForm`, `VersionSelector`
  - API route `/api/compare-versions` com ações `list-versions` e `compare`
  - Funções `getBudgetVersions` e `getBudgetVersion` em `lib/vtex/masterData.ts`
  - Nova tipagem `BudgetVersion` em `lib/compare/types.ts`
  - Integração com API de versões do Master Data v2
- **Card de Orçamento vs Versões na Home**: Terceiro card com ícone de histórico na página de seleção
- **Botão Voltar em /compare**: Adicionado link de retorno ao `/home` no header (já existia em `/compare-budgets`)
- **Rota protegida**: `/compare-versions` adicionada à lista de rotas protegidas

### Changed

- Home page expandida para 3 colunas (`md:grid-cols-3`) com `max-w-6xl`
- Design system estendido com cor `purple` para o card de versões

---

## [Previous Unreleased]

### Added

- **Comparação Budget vs Budget**: Nova funcionalidade para comparar dois orçamentos
  - Nova página `/compare-budgets` com formulário para dois IDs de orçamento
  - Componentes: `BudgetInputForm`, `BudgetComparisonSummary`, `BudgetDiffTable`, `WeightSummary`, `PriceBreakdown`
  - API route `/api/compare-budgets` para processar comparação
  - Novas tipagens: `BudgetComparisonResult`, `BudgetItemDiff`, `BudgetTotalsDiff`, `PriceAnalysis`, `WeightInfo`
  - Análise de preço explicando por que um orçamento é mais caro que o outro
- **Informações de Peso dos SKUs**: Integração com API de Catálogo VTEX
  - Novo cliente `lib/vtex/catalog.ts` com `getSkuDetails` e `getMultipleSkuDetails`
  - Peso unitário e peso total exibidos na tabela de itens
  - Card de resumo de peso total por orçamento
- **Página de Seleção (Home)**: Nova página `/home` após o login
  - Cards de seleção para escolher tipo de comparação
  - Orçamento vs Carrinho ou Orçamento vs Orçamento
- **Suporte a Marketing Tags (Bonifiq)**: Verificação de tags de marketing entre orçamento e carrinho
  - Nova tipagem `MarketingTagDiff` para diferenças de marketing tags
  - Campo `marketingTags` adicionado a `VTEXBudget`
  - Campo `marketingData.marketingTags` adicionado a `VTEXOrderForm`
  - Extração de tags de `ratesAndBenefitsData.rateAndBenefitsIdentifiers[].matchedParameters.marketingTags`
  - Funções `checkMarketingTag`, `compareMarketingTags` e `checkBonifiqTag`
  - Constante `BONIFIQ_TAG` para tag "usar-pontos-agora"
  - Campo `marketingTagDiffs` no resultado da comparação (`ComparisonResult`)
- Normalização automática de marketing tags (lowercase, trim)

### Changed

- Página raiz (`/`) agora redireciona para `/home` ao invés de `/compare`
- Login bem-sucedido redireciona para `/home`
- Rotas protegidas agora incluem `/home` e `/compare-budgets`
- `NormalizedData.context` agora inclui campo `marketingTags`
- `generateSummary` considera impacto de marketing tags no cálculo de criticidade

## [0.6.1] - 2026-01-29

### Fixed

- **Correção do middleware admin**: Callbacks `jwt` e `session` movidos para `auth.config.ts`
  - Role agora é propagado corretamente no token JWT
  - Middleware consegue verificar role ADMIN para acessar `/admin`
  - Usuários devem fazer logout/login para atualizar o token

## [0.6.0] - 2026-01-29

### Added

- **Interface de Administração**: Painel para gerenciar usuários do sistema
  - Página `/admin` com listagem, criação e edição de usuários
  - Controle de roles (USER/ADMIN) para permissões
  - API routes `/api/admin/users` com CRUD completo
  - Componentes `UserTable` e `UserForm` para gerenciamento
- Campo `role` no modelo User (enum: USER, ADMIN)
- Proteção de rota `/admin` apenas para administradores
- Link "Admin" no header para usuários com role ADMIN
- Script `set-admin.ts` para promover usuários a administrador

### Changed

- Sessão do usuário agora inclui `role` no token JWT
- Middleware verifica role para rotas administrativas
- `UserMenu` mostra indicador de admin e link para painel

### Security

- Rotas administrativas verificam role ADMIN no servidor
- Usuários não-admin são redirecionados ao tentar acessar `/admin`

## [0.5.2] - 2026-01-28

### Changed

- **Otimização do Edge Middleware**: Reduzido tamanho de 1.32MB para 86.4KB
  - Separada configuração em `auth.config.ts` (edge-safe) e `auth.ts` (Node.js)
  - Middleware usa apenas verificação JWT, sem Prisma/bcrypt
  - Providers com banco de dados rodam apenas nas API routes

### Fixed

- Corrigido erro "Edge Function size limit exceeded" na Vercel

## [0.5.1] - 2026-01-28

### Changed

- **Migração para Prisma ORM**: Substituído Drizzle ORM + @vercel/postgres por Prisma ORM
  - Compatível com Prisma Postgres (Accelerate)
  - Schema em `prisma/schema.prisma`
  - PrismaClient com `accelerateUrl` para conexão gerenciada
- Variável de ambiente renomeada de `POSTGRES_URL` para `BU_PRISMA_DATABASE_URL`

### Removed

- Removido `@vercel/postgres` e `drizzle-orm`
- Removido `drizzle.config.ts`
- Removido `lib/db/schema.ts` (schema agora no Prisma)

## [0.5.0] - 2026-01-23

### Added

- **Sistema de Autenticação**: Login obrigatório para acessar o comparador
  - Auth.js v5 (NextAuth) com Credentials Provider
  - Prisma Postgres para armazenamento de usuários
  - Prisma ORM para queries type-safe
  - Hash de senhas com bcryptjs
- Página de login (`/login`) com formulário de email/senha
- Middleware de proteção de rotas (redireciona para login se não autenticado)
- Componente `UserMenu` no header mostrando usuário logado e botão logout
- Script `seed-user.ts` para administradores criarem usuários via CLI
- Novos scripts npm: `db:generate`, `db:push`, `db:studio`, `seed:user`

### Changed

- Layout atualizado com `AuthProvider` e `SessionProvider`
- Rota `/compare` agora é protegida (requer autenticação)

### Security

- Senhas armazenadas com hash bcrypt (salt rounds: 12)
- Sessões via JWT com expiração de 30 dias

## [0.4.0] - 2026-01-23

### Added

- **Suporte a Tema Dark/Light**: Toggle de tema no header com 3 opções:
  - Light: Tema claro
  - Dark: Tema escuro
  - System: Segue preferência do sistema operacional
- Componente `ThemeProvider` para gerenciamento de tema
- Componente `ThemeToggle` com ícones de sol, lua e monitor
- Persistência de tema no localStorage

### Changed

- Layout atualizado com suporte a transição de cores
- Todos os componentes UI atualizados com classes `dark:`
- Cards, inputs, textos e borders adaptados para dark mode

## [0.3.3] - 2026-01-23

### Changed

- **Comparação de Preço dos Itens**: Agora utiliza `sellingPrice` (preço de venda) em vez de `price` (preço de lista)
- Carrinho: `item.sellingPrice` → Orçamento: `item.sellingPrice`
- Se `sellingPrice` não existir, faz fallback para `price`

### Added

- Campo `sellingPrice` em `VTEXBudgetItem` para preço de venda com descontos aplicados

## [0.3.2] - 2026-01-23

### Changed

- **Cálculo de Descontos do Orçamento**: Agora utiliza os `priceTags` dos itens (prioridade):
  1. Soma dos valores negativos dos `priceTags` de cada item
  2. Campo `discounts` direto no orçamento
  3. Campo `totals.discount`

### Added

- Interface `VTEXPriceTag` para representar descontos e ajustes de preço
- Campo `priceTags` em `VTEXBudgetItem` para descontos por item
- Função `calculateDiscountsFromPriceTags()` para somar descontos dos itens

## [0.3.1] - 2026-01-23

### Changed

- **Extração de CEP do Orçamento**: Agora utiliza o campo `address.postalCode` (antes era `customData`)
- **Extração de Desconto do Orçamento**: Agora utiliza o campo `discounts` (prioridade sobre `totals.discount`)

### Added

- Campo `address` no tipo `VTEXBudget` para armazenar endereço de entrega
- Campo `discounts` no tipo `VTEXBudget` para valor total de descontos

## [0.3.0] - 2026-01-23

### Changed

- **Extração de CEP do Orçamento**: Implementada extração flexível de CEP
- **Mapeamento de Tipo de Entrega**: Implementado mapeamento entre tipos de entrega do carrinho e orçamento:
  - `AMARANZ LOGISTICA CAJ/FSA` → `PDO/CIF`
  - `EXP LOGISTICA CAJ/FSA` → `EXP/CIF`
  - `FOB LOGISTICA CAJ/FSA` → `PDO/FOB`
- **Valor do Frete no Carrinho**: Agora utiliza o `totalizer.Shipping` (mais confiável)
- **Valor do Frete no Orçamento**:
  - Campo `shipping` = valor base (CIF/PDO)
  - Campo `shippingDeliveryValue` = diferença para entrega expressa (EXP)

### Added

- Novos campos no tipo `VTEXBudget`:
  - `customData`: dados customizados com CEP e outras informações
  - `deliveryType`: tipo de entrega (PDO/EXP)
  - `shippingType`: tipo de frete (CIF/FOB)
  - `shipping`: valor do frete base
  - `shippingDeliveryValue`: valor adicional para entrega expressa
- Função `mapCartDeliveryTypeToBudget()` para conversão de tipos de entrega
- Função `areDeliveryTypesEquivalent()` para comparação inteligente de tipos
- Função `extractPostalCodeFromCustomData()` para extração flexível de CEP

## [0.2.0] - 2026-01-23

### Changed

- Aplicado Design System Amara NZero em toda a aplicação
- Nova paleta de cores: verde principal (#00953b), verde claro (#76bc21), verde limão (#c1d116)
- Cores secundárias: preto (#3c3c3b), cinza escuro (#575756), cinza médio (#9d9c9c)
- Cores complementares: amarelo (#ffc000), ciano (#1c9bd8), azul (#2e75b6)
- Cores de status: success (#00953b), warning (#ffc000), error (#d32f2f), info (#1c9bd8)
- Tipografia atualizada para fonte Lato (Google Fonts)
- Header com gradiente corporativo (verde -> limão)
- Cards, badges, botões e tabelas seguindo o style guide
- Border radius padronizado (sm: 4px, md: 8px, lg: 12px)
- Sombras padronizadas (card e modal)
- UI tokens para espaçamento (xs: 4px, sm: 8px, md: 16px, lg: 24px, xl: 32px)

## [0.1.0] - 2026-01-23

### Added

#### Funcionalidades Principais

- Dashboard de comparação Budget vs OrderForm
- Formulário de entrada com URL do carrinho e ID do orçamento
- Extração automática de `orderFormId` de URLs VTEX
- Busca paralela de dados no Master Data e Checkout API

#### Comparação de Dados

- Comparação de itens (SKU, quantidade, preço)
- Detecção de itens faltantes no carrinho
- Detecção de itens extras no carrinho
- Comparação de totais financeiros (subtotal, descontos, frete, total)
- Comparação de dados de entrega (CEP, tipo, valor)
- Comparação de promoções/benefícios aplicados

#### Visualização

- Cards de resumo com totais lado a lado
- Tabela de itens com filtros (todos, divergentes, críticos)
- Destaque visual por nível de criticidade (crítico, alto, médio, baixo)
- Explicações detalhadas de cada divergência
- Legenda de criticidade

#### Exportação

- Exportação de relatório em CSV
- Inclusão de todos os dados comparados no export

#### Infraestrutura

- Projeto Next.js 15 com App Router
- TypeScript com tipagem completa
- Tailwind CSS para estilos
- API Route para orquestração server-side
- Modo mock para desenvolvimento sem VTEX
- Testes unitários com Vitest

#### Documentação

- README com instruções completas
- Comentários no código
- Referências às APIs VTEX oficiais

### Parâmetros de Configuração

- `VTEX_ACCOUNT` - Nome da conta VTEX
- `VTEX_ENVIRONMENT` - Ambiente (vtexcommercestable)
- `VTEX_APP_KEY` - Chave de API
- `VTEX_APP_TOKEN` - Token de API
- `MASTERDATA_ENTITY` - Entidade do Master Data para budgets
- `CRITICAL_DIFF_THRESHOLD_PCT` - Threshold percentual para criticidade
- `CRITICAL_DIFF_THRESHOLD_ABS` - Threshold absoluto em reais para criticidade
- `USE_MOCK_DATA` - Ativar modo mock

### APIs Integradas

- VTEX Checkout API (GET OrderForm)
- VTEX Master Data API v2 (GET/Search documents)

### Regras de Criticidade

- **Crítico**: Item faltando, total > 0.5% ou > R$ 50 de diferença
- **Alto**: Item extra, preço > 5% diferente, CEP diferente
- **Médio**: Preço 1-5% diferente, quantidade diferente, tipo entrega diferente
- **Baixo**: Diferenças menores sem impacto significativo

---

## Tipos de Mudanças

- `Added` - Novas funcionalidades
- `Changed` - Mudanças em funcionalidades existentes
- `Deprecated` - Funcionalidades que serão removidas
- `Removed` - Funcionalidades removidas
- `Fixed` - Correções de bugs
- `Security` - Correções de segurança
