# Nosso Dia

Planejamento de casamento para os dois, num só lugar: conta do casal, onboarding, convite do parceiro,
painel, checklists guiados (cerimônia, civil, trajes, kit do dia D…) cujos prazos se ajustam sozinhos à data
do casamento, e os votos de cada um.

**Stack:** Next.js 16 (App Router, Cache Components, Server Actions) · Postgres com RLS (Neon em produção) ·
Better Auth · Kysely · Resend · Tailwind CSS 4.

## Rodando localmente

Pré-requisitos: Node 20+ e Docker.

```bash
npm install
cp .env.example .env.local   # DATABASE_URL já aponta para o Postgres local; gere o BETTER_AUTH_SECRET
npm run db:start             # Postgres 17 em Docker (porta 54320)
npm run db:migrate           # aplica as migrations de db/migrations
npm run db:test              # testes SQL do banco
npm run db:test:app          # RLS pela camada do app (usa o banco do .env.local)
npm run dev
```

**Login:** Better Auth, com usuários e sessões no mesmo Postgres. Sem `RESEND_API_KEY`, os e-mails de confirmação
e de nova senha não saem: o link aparece no terminal do `npm run dev`.

Abrindo o `npm run dev` **de outro computador** (pelo IP ou nome da máquina)? Ponha esse endereço em
`DEV_ORIGINS` no `.env.local` (ex.: `DEV_ORIGINS=192.168.0.10`) e em `NEXT_PUBLIC_SITE_URL`. Sem isso, o
servidor de desenvolvimento bloqueia os próprios scripts (a página carrega, mas botões como o "Continuar" do
onboarding não respondem) e o login recusa o pedido por vir de uma origem desconhecida.

### Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção (exige as variáveis de `.env.example`) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Gera tipos de rota e roda `tsc` |
| `npm test` | Testes unitários (`src/**/*.test.ts`, com `node:test`) |
| `npm run test:e2e` | Testes de ponta a ponta no navegador (Playwright), com banco limpo. Ver abaixo |
| `npm run db:start` / `db:stop` | Sobe / para o Postgres local (Docker) |
| `npm run db:migrate` / `db:status` | Aplica as migrations pendentes / mostra a situação |
| `npm run db:reset` | Apaga e recria o banco **local** com todas as migrations |
| `npm run db:test` | Testes SQL do banco (dentro do contêiner) |
| `npm run db:test:app` | Teste de RLS pela camada do app (`comoUsuario`) |
| `npm run db:types` | Gera `src/lib/db.types.ts` a partir do banco (`.kysely-codegenrc.json`) |

## Deploy e página "em construção"

Sem `DATABASE_URL` ou `BETTER_AUTH_SECRET` (ou com `EM_CONSTRUCAO=1`), o `proxy.ts` serve
`public/em-construcao.html` em **todas** as rotas, com `noindex`. O build não precisa de nenhuma variável.

Produção: Vercel + Neon (pela integração do Marketplace, que cria `DATABASE_URL` e `DATABASE_URL_UNPOOLED`) +
Resend. Variáveis só no ambiente **Production**; os previews ficam sem banco e mostram o "em construção".

| Variável | Valor |
|---|---|
| `DATABASE_URL` | criada pela integração do Neon (com pooler) |
| `DATABASE_URL_UNPOOLED` | criada pela integração (conexão direta, usada pelas migrations) |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32`, só deste ambiente (**secreta**) |
| `NEXT_PUBLIC_SITE_URL` | `https://nossodia.mhdn.com.br` |
| `RESEND_API_KEY` | chave do Resend (**secreta**) |
| `EMAIL_REMETENTE` | `Nosso Dia <nao-responda@...>`, num domínio verificado no Resend |
| `BLOB_READ_WRITE_TOKEN` | criada ao ligar um store **privado** da Vercel Blob ao projeto (**secreta**) |
| `CRON_SECRET` | `openssl rand -base64 32` (**secreta**). A Vercel manda no cabeçalho de cada execução do cron |

Nenhuma chave secreta vai em `NEXT_PUBLIC_*`: essas são embutidas no JavaScript do navegador.

**Lembretes por e-mail (cron).** O `vercel.json` agenda `/api/cron/lembretes` todo dia às 10h UTC (7h em Brasília;
no plano Hobby a Vercel pode rodar em qualquer momento dessa hora). A rota só responde com o `CRON_SECRET` certo
e manda, para cada membro com os lembretes ligados, um e-mail com parcelas vencidas ou que vencem em 7 dias e
tarefas atrasadas dele ou sem responsável. Rodar de novo no mesmo dia não reenvia. Para testar à mão:
`curl -H "Authorization: Bearer $CRON_SECRET" https://<site>/api/cron/lembretes` (em desenvolvimento, sem Resend,
o conteúdo aparece no terminal).

**Migrations no deploy de produção.** O `npm run build` começa por `node scripts/db.mjs deploy`, que só age no
deploy de produção da Vercel (`VERCEL_ENV=production`): aplica as migrations pendentes pela conexão direta
(`DATABASE_URL_UNPOOLED`) antes do `next build`. Previews e builds locais nunca tocam no banco. Se uma migration
falhar, o build falha e a versão anterior continua no ar. Por isso as migrations precisam ser compatíveis com o
código que ainda está no ar durante o build (criar tabela ou coluna nova: sim; apagar ou renomear: em dois passos).

Para aplicar à mão (por exemplo, antes de um merge), da sua máquina:

```bash
MIGRATIONS_DATABASE_URL='<DATABASE_URL_UNPOOLED do Neon>' npm run db:migrate
```

O `db:migrate` é idempotente, trava contra execuções simultâneas e recusa migrations já aplicadas que foram
editadas. Nunca rode `db:reset` nem os testes (`db:test:app`) contra produção.

Para lançar o app num projeto da Vercel que está mostrando o placeholder:
1. Configure as variáveis da tabela (Production) e remova `EM_CONSTRUCAO`, se existir.
2. Faça um novo deploy (ele aplica as migrations). As `NEXT_PUBLIC_*` são embutidas no build, então só salvar as variáveis não basta.

## Estrutura

```text
db/
  migrations/          schema, regras (RPCs, triggers, view), RLS, catálogo de tarefas
  testes/              testes SQL dos critérios de aceite (rodam num Postgres comum)
src/
  proxy.ts             redireciona rotas protegidas e telas de visitante (antigo middleware)
  lib/
    dal.ts             Data Access Layer: único ponto que lê a sessão (getSessao, consultar, requireEvento…)
    auth.ts            Better Auth (e-mail e senha, confirmação, nova senha)
    db.ts              conexões com o Postgres (app e login); acesso só por noBanco/noBancoVisitante
    rls.ts             comoUsuario/comoVisitante: papel e identidade da requisição em cada transação
    db.types.ts        tipos do banco, gerados com `npm run db:types` (não editar à mão)
    tipos.ts           tipos de linha usados pelas telas (Evento, Convite…)
    tarefas.ts         leitura e ordenação das tarefas e dos subitens
    pacotes.ts         checklists ativos e grupos de escolha
    fornecedores.ts    leitura, ordenação e resumo dos fornecedores
    campos-fornecedor/ campos próprios de cada categoria (um módulo por categoria), validação e resumo
    convidados.ts      faixas, confirmações, lados, contagem e filtros da lista (puro, com testes)
    convidados-dados.ts convites e pessoas do casal
    cortejo.ts         papéis do cortejo, situação do traje, ordem e grupos de entrada (puro, com testes)
    cortejo-dados.ts   quem entra, orientações de traje e a música da entrada dos padrinhos
    calculadora.ts     quantidades a partir da lista (mesas, bebidas, bolo, garçons…) e parâmetros (puro, com testes)
    calculadora-dados.ts parâmetros do casal + lista → quantidades
    importar-convidados.ts leitura de CSV, colunas, validação, repetidos e agrupamento (puro, com testes)
    musica.ts          momentos da setlist
    musica-dados.ts    setlist do casal por momento
    estilo.ts          perguntas do questionário de estilo e formato, respostas ↔ tags (puro, com testes)
    estilo-dados.ts    catálogo de tags, respostas do casal e referências
    orcamento.ts       categorias do orçamento, distribuição sugerida e prioridades (puro, com testes)
    orcamento-dados.ts planejado × contratado × restante por categoria
    contrato.ts        checklist de cláusulas por categoria, tipos e nomes de arquivo (puro, com testes)
    contrato-dados.ts  arquivos e revisão do contrato de um fornecedor
    parcelas.ts        divisão em entrada + parcelas, vencimentos e situação (puro, com testes)
    parcelas-dados.ts  parcelas do fornecedor, em aberto (painel) e pagas por categoria (orçamento)
    cronograma.ts      cronograma do dia D: ordem (madrugada no fim), modelo inicial e validação (puro, com testes)
    cronograma-dados.ts itens do cronograma do casamento
    lembretes.ts       agrupa os lembretes do dia, monta o e-mail e envia uma vez por dia (puro, com testes)
    lembretes-envio.ts busca e marca pelo banco (funções lembretes_do_dia / marcar_lembrete) e envia pela Resend
    armazenamento.ts   arquivos na Vercel Blob privada (ou em .dados/arquivos no desenvolvimento)
    arquivos-acesso.ts quem pode enviar para qual pasta (rotas de arquivo)
    validacao.ts       ehUuid e lerLink, usados pelas actions (puro, com testes)
    datas.ts           datas em America/Sao_Paulo
    formato.ts         dinheiro em centavos, parse de formulários
    rotulos.ts         categorias, grupos, UFs
    erros.ts           mensagens de erro em português (mapeia os `hint` do banco)
    email.ts           e-mails via Resend (confirmação, nova senha, convite)
  conteudo/guias/      guias estáticos (/guias/<slug>), ligados a tarefas por `tarefa_modelos.guia`
  components/          UI básica (ui.tsx), botão com estado de envio, campos de data; FormAcao (ações de um clique
                       com aviso de falha e botões travados), CartaoAdicionar, ConfirmarExclusao, BotaoImprimir
  app/
    page.tsx           landing (estática)
    (auth)/            entrar, cadastrar, recuperar-senha, nova-senha + actions
    api/auth/          endpoints do Better Auth (links de confirmação e de nova senha)
    onboarding/        T2 · 4 passos → criar_evento
    convite/[token]/   T3 · landing do convite e aceite
    (app)/painel/      T4 · contagem regressiva, progresso, orçamento, próximas tarefas
    (app)/tarefas/     T5 · lista agrupada, filtros, nova/editar/concluir/excluir
    (app)/configuracoes/ T6 · dados do casamento com prévia da mudança de data, convite, perfil
    (app)/votos/       votos de cada um: editor privado, salvamento automático, impressão
    (app)/convidados/  lista por convite, cadastro rápido, filtros, confirmação em lote, edição de cada pessoa;
                       importar/ traz uma planilha (CSV ou colada) com prévia antes de gravar;
                       imprimir/ a lista para conferir à mão, com os filtros da tela;
                       cortejo/ traje por papel, situação de cada um e ordem de entrada para imprimir;
                       calculadora/ quantidades estimadas e ajustes (também na página dos fornecedores de espaço, buffet e bebidas)
    (app)/musica/      setlist por momento: adicionar, reordenar, imprimir para o DJ ou a banda
    (app)/estilo/      questionário de estilo e formato (tags que ativam checklists) e referências
    (app)/orcamento/   total, distribuição por categoria, prioridades e alertas de estouro
    (app)/fornecedores/ lista por categoria, cadastro, detalhe com as tarefas da categoria
    (app)/cronograma/  dia D hora a hora: modelo a partir dos horários, itens com local e responsável, impressão geral e por fornecedor
```

## Decisões que valem conhecer

- **O prazo não é gravado.** A view `tarefas_com_prazo` calcula `prazo_efetivo` e `grupo` a cada leitura;
  mudar a data do casamento reorganiza tudo sem job.
- **Escrita estrutural só por RPC.** Criar casamento e entrar como parceiro passam por funções no banco
  (`criar_evento`, `aceitar_convite`); o RLS bloqueia o resto.
- **Cache Components está ligado.** Toda leitura de sessão fica dentro de `<Suspense>`; o casco das páginas
  é pré-renderizado e o conteúdo do casal chega por streaming. Nada do casal é cacheado no servidor.
- **Toda consulta roda como o usuário.** O app entra no banco como dono, mas cada consulta passa por
  `consultar(sessao, ...)` (DAL), que abre uma transação com o papel `authenticated` e a identidade da sessão
  (`auth.uid()`). O RLS vale sempre, como no Supabase. Visitante sem login: `noBancoVisitante` (papel `anon`).
- **Server Actions sempre reautenticam** pela DAL e filtram por `evento_id`, além do RLS.
- **Login fora do alcance do app.** As tabelas do Better Auth (`ba_*`) só são acessíveis ao dono; um trigger
  copia cada conta para `auth.users`, que é o que o resto do banco usa.
- **Votos são privados de verdade.** Só o autor lê o texto (RLS); o parceiro vê apenas a situação, pela RPC
  `status_votos`, que nunca devolve o texto. A escrita é só pela RPC `salvar_votos`.
- **Fornecedores dos dois.** Os parceiros leem e editam todos (RLS por `eh_membro`, como as tarefas). Categorias
  em `CATEGORIAS_FORNECEDOR` (`rotulos.ts`), conferidas também por um check no banco; "contratado" exige valor
  contratado (check `fornecedores_contratado_com_valor`).
- **Campos por categoria em código.** Cada categoria declara seus campos em `src/lib/campos-fornecedor/`; o mesmo
  esquema monta o formulário e valida na Server Action. Vai para `fornecedores.detalhes` só o que é da categoria
  atual: campos desconhecidos são descartados e trocar de categoria descarta os da anterior.
- **Orçamento: planejado gravado, contratado calculado.** `orcamento_categorias` guarda só o planejado e as
  prioridades; o contratado é sempre a soma dos fornecedores `contratado`. A distribuição sugerida divide em reais
  inteiros pelos maiores restos e põe os centavos na reserva, então a soma é sempre exatamente o total.
- **Convidados por convite.** Toda pessoa pertence a um `convites_familia` (um casal, uma família ou uma pessoa
  só); lado e grupo ficam no convite, que é a unidade do RSVP público do M5. Um convite que fica sem ninguém é
  apagado por trigger. O lado `a` é o primeiro membro do casamento e `b` o parceiro; a tela mostra o primeiro nome
  de cada um. Telefone, e-mail e restrição alimentar são dados de terceiros: só os membros do casal acessam (RLS).
- **Importação em duas passadas.** A planilha é lida no navegador para a prévia e lida de novo no servidor ao
  importar, a partir do texto: o servidor refaz a validação e os repetidos contra a lista atual e não confia na
  prévia. Nada fica guardado entre as etapas.
- **Papéis ligam checklists sozinhos.** Marcar alguém como padrinho, madrinha, daminha ou pajem (`pessoa_papeis`)
  liga uma tag automática (`tags.automatica`) por trigger, e a tag traz o pacote do papel; tirar o último desliga e
  remove só as tarefas pendentes que ninguém mexeu. O questionário de estilo (`definir_tags`) não recebe nem apaga
  tags automáticas.
- **Calculadora sem nada gravado além dos ajustes.** As quantidades são sempre calculadas da lista atual
  (`src/lib/calculadora.ts`); `calculadora_parametros` guarda só o que o casal mudou, e sem linha valem os padrões.
- **Arquivos privados, servidos só pelo app.** Contratos e propostas ficam num store privado da Vercel Blob. O
  navegador envia direto para a Blob (sem o limite de 4,5 MB das funções) com uma autorização de
  `/api/arquivos/upload`, que confere a sessão e a pasta do fornecedor; depois a action `registrarArquivo` confere
  tamanho e tipo no próprio armazenamento e grava o registro (`arquivos`, com RLS). O download é sempre por
  `/api/arquivos/[id]`, que lê o registro como o usuário. Sem `BLOB_READ_WRITE_TOKEN`, o desenvolvimento usa
  `.dados/arquivos` e a produção desliga o envio.
- **Migrations são imutáveis depois de aplicadas.** Para mudar algo, crie uma migration nova; o `db:migrate`
  recusa rodar se uma já aplicada foi editada.
- **Tipos gerados do banco** (`npm run db:types`): datas como `"YYYY-MM-DD"`, timestamps como texto ISO e
  centavos como número, que é como a conexão do app devolve.

## Testes de ponta a ponta (Playwright)

Os fluxos principais pelo navegador, em `tests/e2e`: cadastro e onboarding, tarefas, convidados, importação de
planilha, calculadora, cortejo, fornecedores e contratos, parcelas e pagamentos, e o celular (cartões de adicionar e rolagem lateral).

```bash
npx playwright install chromium   # só na primeira vez (baixa o navegador)
npm run db:start                  # o Postgres local precisa estar de pé
npm run test:e2e                  # todos
npm run test:e2e -- convidados    # só os arquivos que casam com "convidados"
npm run test:e2e -- --headed      # vendo o navegador; outras opções do `playwright test` também valem
npx playwright show-report        # relatório da última execução (com trace dos que falharam)
```

Como funciona (`scripts/e2e.mjs` e `playwright.config.ts`):

- **Banco limpo a cada execução.** Recria `nosso_dia_e2e` no mesmo Postgres do `DATABASE_URL` (ou usa
  `E2E_DATABASE_URL`) e aplica as migrations. Só roda em banco local. O banco do `npm run dev` não é tocado.
- **Build de produção, não `next dev`.** Gera o build na pasta `.next-e2e` (o `.next` do `npm run dev` fica
  intacto) e sobe com `next start` na porta 3100. É bem mais rápido e leve: o dev compila cada página no primeiro
  acesso e, numa máquina modesta, os testes estouravam o tempo. Para repetir sem gerar o build de novo (sem ter
  mudado o código): `E2E_REUSAR_BUILD=1 npm run test:e2e -- tarefas`.
- **Modo de teste** (`NOSSO_DIA_E2E=1`, ver `emTesteE2E` em `src/lib/env.ts`): no servidor dos testes ficam
  desligados o limite de tentativas do login, o envio de e-mail e a exigência da Vercel Blob (arquivos em
  `.dados/arquivos`). Só vale com o app em `localhost`; no ar, a variável não muda nada. O `BETTER_AUTH_SECRET`
  é fixo e público, e Resend e Blob ficam vazios de propósito (valem mais que o `.env.local`).
- **Um ou dois processos**: um por par de núcleos, no máximo dois. Para forçar um só:
  `npm run test:e2e -- --workers=1`.
- **Cada teste cria o próprio casal** (`tests/e2e/apoio.ts`), então os testes são independentes e rodam em
  paralelo. A confirmação do e-mail é feita direto no banco, no lugar do link.
- Ao escrever testes, procure só elementos visíveis (`visivel(page, ...)`): o Next mantém a página anterior
  montada e escondida, e um seletor solto pode achar o formulário dela.

## Testes do banco sem Docker

Os arquivos de teste mais novos começam com `\ir _ajudantes.sql`, que define `como`, `ok`, `erro` e `linhas`.

```bash
npm run db:test   # ou: PGHOST=localhost PGUSER=postgres db/testes/rodar.sh
```

Detalhes do contrato entre telas e banco: [`db/README.md`](db/README.md).
