# MenuFlow — Plano de Implementação

Sistema SaaS de cardápio digital com 4 ambientes (Super Admin, Admin Restaurante, Cozinha, Cardápio Cliente), backend Supabase via **Lovable Cloud**, realtime, QR codes e mobile-first.

O escopo é grande — vou entregar em **fases incrementais**, cada uma funcional e testável. Antes de começar preciso confirmar algumas decisões.

## Perguntas antes de começar

1. **Stack de roteamento**: o template usa **TanStack Router** (file-based em `src/routes/`), não React Router DOM. Vou usar TanStack Router seguindo as convenções do projeto. Ok?
2. **Super Admin inicial**: o primeiro super admin será criado por você manualmente após eu habilitar o Cloud (cadastro via tela de signup oculta + promoção via SQL), ou prefere que eu crie um seed com e-mail/senha que você me passa?
3. **Login da cozinha**: o spec diz "e-mail e senha da cozinha". Vou criar um usuário Supabase Auth real com role `cozinha` vinculado ao restaurante (não um login fake). Confirma?
4. **Plano**: começo pela **Fase 1 (Fundação)** descrita abaixo e itero, ou prefere outra ordem?

## Fases

### Fase 1 — Fundação (essa entrega)
- Habilitar **Lovable Cloud** (Supabase gerenciado)
- Design system: tokens em `src/styles.css` (laranja #ea580c, tipografia Inter, cards flat 10px, etc.)
- Schema completo do banco: `restaurants`, `features`, `categories`, `products`, `tables`, `orders`, `order_items`, `user_roles` (enum: super_admin, restaurant_admin, cozinha), funções `has_role` e `get_user_restaurant`
- RLS policies por papel (super admin total, admin restaurante só seu restaurante, cozinha só leitura/update de pedidos do seu restaurante, público lê cardápio de restaurantes ativos)
- Bucket Storage `restaurant-assets` (logos + fotos de pratos), policies por restaurante
- Estrutura de rotas TanStack: `/super-admin/*`, `/admin/*`, `/cozinha/$slug`, `/$slug/mesa/$numero`
- Helpers: cliente Supabase, hook `useAuth`, guards de rota por role, layout do Admin (topbar + sidebar) e do Super Admin
- Landing page `/` simples apresentando o MenuFlow

### Fase 2 — Super Admin
- Login `/super-admin/login`
- Dashboard com métricas (total/ativos/bloqueados/MRR)
- CRUD de restaurantes (formulário completo com seções: dados, aparência com color picker e preview, funcionamento, plano, recursos toggles, credenciais)
- Criação automática dos usuários Auth (admin + cozinha) com roles
- Toggle ativo/bloqueado, reset de senha, exclusão

### Fase 3 — Admin do Restaurante
- Login `/admin/login` com bloqueio se restaurante suspenso
- Painel com métricas do dia, alertas, últimos pedidos, gráfico
- **Pedidos ao vivo** (3 colunas, Supabase Realtime, alerta visual+sonoro)
- CRUD Cardápio (pratos com upload, preview ao vivo, toggle disponível em tempo real)
- CRUD Categorias (com drag-and-drop de ordem, ícones Tabler)
- Mesas e QR codes (geração, grid, download PNG, PDF de impressão com `jspdf`)
- Relatórios com filtros, gráficos e export CSV
- Configurações (dados, aparência, senha, mensagens do cardápio)

### Fase 4 — Cozinha
- Login `/cozinha/$slug`
- UI tablet-friendly, cards grandes, contador de tempo ao vivo
- Cores por status, beep via Web Audio API ao chegar pedido novo
- Realtime, gate por feature `painel_cozinha` + plano Completo

### Fase 5 — Cardápio do Cliente (mobile-first)
- Verificações iniciais (bloqueado/mesa inativa/fora do horário)
- Header com cores customizadas, botão chamar garçom (gated)
- Busca, categorias scroll horizontal, lista de pratos
- Modal bottom-sheet de detalhe do prato com observação e quantidade
- Carrinho fixo + tela de resumo (gated por plano Completo)
- Confirmação de pedido com número sequencial (RPC atômica), tela de sucesso
- Avaliação com estrelas após entrega (gated)

### Stripe
- Estrutura preparada (campo `plano`, MRR calculado), **sem integração agora**

## Detalhes técnicos importantes

- **Roles em tabela separada** (`user_roles` + `has_role` SECURITY DEFINER) para evitar recursão RLS e privilege escalation
- **Número sequencial de pedido**: função RPC `create_order` com lock por restaurante para garantir atomicidade
- **Realtime**: tabela `orders` e `order_items` publicadas, channels filtrados por `restaurant_id`
- **Storage**: paths `{restaurant_id}/logo.png` e `{restaurant_id}/products/{product_id}.jpg`
- **QR codes**: lib `qrcode` (gera dataURL pra PNG e canvas pra PDF)
- **PDF**: `jspdf` para folha de impressão dos QR codes
- **Drag-and-drop**: `@dnd-kit/core` para reordenar categorias
- **Charts**: `recharts` (já no template shadcn)
- **Color picker**: input nativo `type="color"` ou `react-colorful` se precisar mais polish
- **Cardápio público**: rota sem auth, query usando anon key + RLS pública para `status='ativo'`

## Confirmação

Posso prosseguir com a **Fase 1** assim que você responder as 4 perguntas acima (especialmente sobre como criar o primeiro super admin)?