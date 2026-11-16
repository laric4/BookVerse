# Bookverse

Bookverse é um diário de leituras inspirado no Letterboxd, só que para livros. Com ele você:

- **busca livros** no acervo da [Open Library](https://openlibrary.org);
- marca cada livro como **Quero ler**, **Lendo** ou **Lido**;
- dá **nota de 0,5 a 5 estrelas**, **curte** e escreve **resenha**;
- indica, se quiser, o **nível de picante 🌶️** do livro (de 1 a 5);
- acompanha uma **estante** com estatísticas e um **diário** organizado por mês;
- monta **listas personalizadas**, inclusive em formato de ranking;
- define uma **meta anual de leitura** e vê se está no ritmo;
- **segue amigos** e vê as leituras e resenhas deles;
- usa o site em **português ou inglês**.

O site não tem servidor nem banco de dados. Tudo o que você registra fica salvo no próprio navegador (`localStorage`).

---

## Como rodar

Pré-requisito: [Node.js](https://nodejs.org) (versão 18 ou mais recente).

```bash
npm install     # instala as dependências (só na primeira vez)
npm start       # sobe o servidor de desenvolvimento
```

Depois abra **http://localhost:4200**.

> **Por que `npm start` e não `ng serve`?** O comando `ng` só existe se o Angular CLI estiver instalado globalmente. O `npm start` usa o CLI que já vem dentro do projeto, então funciona sem instalar nada a mais. Se preferir, `npx ng serve` faz o mesmo.

Outros comandos:

| Comando | O que faz |
|---|---|
| `npm run build` | Gera a versão de produção em `dist/` |
| `npm test` | Roda os testes unitários (Karma + Jasmine, no Chrome) |
| `npx ng test --watch=false --browsers=ChromeHeadless` | Roda os testes uma vez, sem abrir janela |

---

## Páginas

| Rota | Página |
|---|---|
| `/` | Início: apresentação, meta do ano, novidades dos amigos, sua atividade recente e livros populares da semana |
| `/buscar?q=...` | Busca por título, autor ou ISBN. O termo fica na URL, então o link pode ser compartilhado |
| `/livro/:id` | Página do livro: sinopse, assuntos e o painel onde você marca status, nota, pimenta, data de leitura, resenha e listas |
| `/estante` | Sua estante, com abas (Lidos, Lendo, Quero ler, Curtidos, Picantes, Todos), ordenação, estatísticas e backup |
| `/diario` | Livros lidos, agrupados por mês |
| `/listas` e `/listas/:id` | Suas listas: criar, editar, adicionar livros e reordenar |
| `/amigos` | Seu perfil, seu link de compartilhamento, quem você segue e o feed de atividade |
| `/amigos/:id` | Perfil de um amigo que você segue |
| `/convite#...` | Abre o link de perfil que um amigo te mandou |

---

## Como funciona

### Visão geral

Feito com **Angular 16**, no formato tradicional de `NgModule`, e **RxJS**. Os dados de cada parte do app ficam num *service*, que guarda o estado num `BehaviorSubject` e grava cada mudança no `localStorage`. As páginas não guardam cópia dos dados: elas assinam os observables dos services com o pipe `async`. Assim, quando você dá uma nota na página do livro, a estante, o diário e os cards atualizam sozinhos.

```
Open Library (API pública) ──► OpenLibraryService ──┐
                                                    ├──► páginas (components) ──► templates
localStorage ◄──► LibraryService / ListsService ────┘
                  ProfileService / SocialService
```

### Estrutura de pastas

```
src/
├── styles.css                 # paleta de cores (variáveis CSS) e estilos globais
├── index.html
└── app/
    ├── app.module.ts          # registra componentes, pipes e a estratégia de título
    ├── app-routing.module.ts  # rotas do site
    ├── nav-bar/               # barra do topo (links, busca rápida, botão PT/EN)
    ├── pages/                 # uma pasta por página (home, search, book-detail, shelf…)
    ├── shared/                # peças reutilizadas: card de livro, estrelas, meta, card de resenha
    ├── models/                # tipos TypeScript (Book, LibraryEntry, BookList, Profile…)
    ├── services/              # lógica e dados (ver abaixo)
    └── i18n/                  # tradução português/inglês
```

### Services

| Arquivo | Responsabilidade |
|---|---|
| `open-library.service.ts` | Conversa com a API da Open Library: busca, livros em alta e detalhes de um livro (sinopse, autores, número de páginas) |
| `library.service.ts` | Sua estante: status, nota, curtida, pimenta, resenha e data de leitura de cada livro |
| `lists.service.ts` | Listas personalizadas: criar, renomear, adicionar, remover e reordenar livros |
| `profile.service.ts` | Seu perfil (nome, bio, um id único) e as metas anuais |
| `social.service.ts` | Amigos que você segue, o feed de atividade e as curtidas em resenhas |
| `share-codec.ts` | Transforma seu perfil num link compartilhável e lê o link de outra pessoa de volta |
| `backup.service.ts` | Exporta e importa tudo num único arquivo `.json` |
| `storage.ts` | Funções auxiliares para ler e gravar no `localStorage` sem quebrar quando ele não está disponível |

### Regras da estante

As regras ficam no `LibraryService` e seguem a lógica do Letterboxd:

- **Dar nota ou escrever resenha marca o livro como "Lido"**, com a data de hoje.
- **Clicar de novo na nota atual remove a nota.** O mesmo vale para status e pimenta.
- **Curtir ou marcar pimenta não muda o status** do livro.
- Ao sair do status "Lido", a data de leitura é apagada.
- Um livro sem nenhuma informação (sem status, nota, curtida, pimenta nem resenha) sai da estante automaticamente.

### Amigos sem servidor

Como não existe banco de dados, o perfil viaja **dentro do próprio link**:

1. Em **Amigos → Gerar meu link**, seus livros, notas, pimentas e resenhas são convertidos num JSON compacto.
2. Esse JSON é comprimido com gzip (`CompressionStream`, nativo do navegador) e convertido em base64url.
3. O resultado vai depois do `#` no endereço (`/convite#...`). Navegadores não enviam essa parte da URL a servidor nenhum.
4. Quem abre o link vê seu perfil e pode **segui-lo**. Seguir guarda uma cópia do perfil no navegador da pessoa.

**Limitação:** a cópia não se atualiza sozinha. Para seu amigo ver suas leituras novas, gere e mande um link novo; ao abrir, ele verá o botão "Atualizar". As curtidas em resenhas também ficam só no navegador de quem curtiu.

### Tradução (português / inglês)

A tradução acontece em tempo de execução, sem recarregar a página:

- **`i18n/dictionary.ts`** guarda todos os textos do site, um bloco `pt` e um bloco `en`, com as mesmas chaves (um teste garante isso).
- **`I18nService`** sabe qual idioma está ativo, salva a escolha e formata datas e números no padrão de cada idioma. Na primeira visita usa o idioma do navegador.
- Nos templates, o texto é escrito como uma chave seguida do pipe `t`:

  ```html
  <h1>{{ 'shelf.title' | t }}</h1>
  <p>{{ 'search.none' | t: { q: termo } }}</p>      <!-- texto com valor dinâmico -->
  <span>{{ 'common.books' | tp: quantidade }}</span>  <!-- "1 livro" / "3 livros" -->
  ```

- Os títulos das abas do navegador também são chaves de tradução, resolvidas pelo `I18nTitleStrategy`.

Para **mudar uma frase**, edite o `dictionary.ts`. Para **adicionar um idioma**, crie um novo bloco nesse arquivo com as mesmas chaves e acrescente o idioma no tipo `Lang` e no botão da `nav-bar`.

### Tema (cores)

As cores ficam como variáveis no topo de `src/styles.css`:

| Variável | Uso |
|---|---|
| `--bg`, `--surface`, `--surface-2`, `--surface-3`, `--border` | Fundos e bordas em tons de vinho |
| `--text`, `--muted` | Texto principal e secundário |
| `--accent` | Bordô dos botões e destaques |
| `--accent-soft` | Rosado para links e textos em destaque (lê melhor sobre fundo escuro) |
| `--star` | Dourado das estrelas |
| `--green`, `--blue`, `--heart` | Status "Lido", status "Lendo" e curtidas |

Trocar esses valores muda o visual do site inteiro.

### Backup

Os dados ficam só no navegador onde você os registrou: limpar os dados do site ou trocar de computador apaga tudo. Para não perder nada, use **Estante → Exportar estante**. O arquivo `.json` inclui livros, listas, perfil, amigos e curtidas. Para restaurar, use **Importar backup**: ele mescla com o que já existe em vez de apagar.

---

## Testes

Os testes ficam ao lado do código (`*.spec.ts`) e cobrem principalmente as regras de negócio:

- `library.service.spec.ts`: regras da estante (nota marca como lido, pimenta é opcional, limpeza automática…);
- `lists.service.spec.ts`: criar, reordenar e remover em listas;
- `share-codec.spec.ts`: o link de perfil ida e volta, e a rejeição de links corrompidos;
- `i18n.service.spec.ts`: troca de idioma, plurais e se os dois idiomas têm as mesmas chaves;
- `stars.pipe.spec.ts` e `app.component.spec.ts`.

---

## Créditos

Dados e capas dos livros: [Open Library](https://openlibrary.org), um projeto do Internet Archive. A API é pública e não precisa de chave.
