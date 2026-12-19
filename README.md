# Nexus Pedro

Crie um novo produto web full-stack chamado NEXUS, uma plataforma de comunicação original inspirada na organização e nos fluxos de uso de apps como Discord, mas com identidade visual própria. Não copie logotipos, ilustrações, nomes de marca nem assets protegidos.

OBJETIVO DESTA PRIMEIRA VERSÃO
Entregar um MVP REAL, utilizável e mobile-first. Priorize fluxos completos e persistência real. Não finja funcionalidades indisponíveis, não crie usuários/mensagens/comunidades fictícios, não use localStorage como banco de dados e não deixe botões principais sem ação. Se algum recurso avançado depender de credenciais/infraestrutura externa, não simule: explique isso na interface e no resumo final.

STACK E BACKEND
Use o backend integrado Lovable Cloud/Supabase disponível no projeto: autenticação real por e-mail e senha, PostgreSQL persistente, Row Level Security em todas as tabelas sensíveis, realtime para mensagens quando suportado, e Storage para avatares/anexos quando disponível. Crie migrations/tabelas e políticas seguras. Nunca exponha service role keys no frontend. Nunca armazene senhas manualmente. Se o backend ainda precisar ser habilitado pelo proprietário, configure o projeto e sinalize exatamente o passo de ativação necessário; não substitua isso por dados simulados. Não insira fixtures de usuários.

MODELO DE DADOS MÍNIMO
- profiles: id ligado a auth.users, username único normalizado, display_name, bio, avatar_url, status, created_at, updated_at.
- friendships ou friend_requests: requester_id, addressee_id, status (pending/accepted/declined/blocked), timestamps; impedir duplicidade e autoamizade.
- servers: id, name, description, icon_url, owner_id, created_at.
- server_members: server_id, user_id, role, joined_at; membership único.
- channels: id, server_id, name, type (text/announcement/forum/voice), topic, position, created_at.
- conversations e conversation_members para DMs.
- messages: id, channel_id e/ou conversation_id, author_id, content, attachment metadata, reply_to_id, edited_at, created_at, deleted_at.
- notifications: user_id, type, actor_id, entity refs, read_at, created_at.
Use constraints, índices e RLS para que usuários só leiam/escrevam dados aos quais têm acesso.

TELAS E FLUXOS OBRIGATÓRIOS
1) Entrada: tela NEXUS com Entrar/Criar conta, e-mail, senha, confirmação de senha, nome, username exclusivo na criação, recuperação de senha via fluxo de auth real, validações, mensagens de erro/sucesso e opção lembrar sessão. Sessão persistente e logout real.
2) Aplicação autenticada em layout de 3 áreas no desktop: rail de servidores, painel de navegação/conversas/canais e área central. Em celular, navegação responsiva com telas/painéis que possam ser abertos e fechados por toque; não comprimir as três colunas em 360px. Menus acessíveis, botões grandes e safe-area.
3) Perfil próprio: editar display name, username (com validação de unicidade), bio, status e avatar via Storage. Mostrar perfil e nome de usuário.
4) Amigos: pesquisar por username exato/parcial sem revelar e-mails; mostrar perfis reais encontrados; enviar pedido, aceitar, recusar, cancelar e remover amizade; listar amigos. Não mostrar falsos online users. Status vem de dados reais/sessão, ou não alegar presença em tempo real.
5) Mensagens diretas: iniciar DM com amigo, listar conversas, carregar histórico do banco, enviar/editar/apagar mensagem própria, timestamp, resposta simples se possível, estado vazio, atualização realtime verdadeira quando configurada. Persistir após reload. Validar associação do autor à conversa e impedir acesso indevido via RLS.
6) Comunidades/servidores: criar servidor com nome e descrição; criador vira owner/admin e membro automaticamente; listar apenas servidores dos quais faz parte; abrir servidor, convidar/adicionar usuários existentes por username (criar convite válido/persistente se der), entrar por código/link somente se realmente implementado; sair e excluir apenas com permissão.
7) Canais: criar canais de texto, anúncio e fórum, e salas de voz como metadado de sala. Mensagens reais em canais de texto. Permissões básicas: owner/admin pode gerenciar; membros podem ler e conversar segundo política. Fórum com tópicos reais se possível; anúncios restritos a administradores.
8) Pesquisa geral útil para usuários, servidores/canais acessíveis e mensagens do próprio usuário; resultados clicáveis e sem vazar dados de outras pessoas.
9) Notificações dentro do app para pedidos de amizade e convites, marcar como lida, persistência real.
10) Configurações com abas funcionais: Conta/Perfil, Privacidade, Notificações, Aparência (tema escuro padrão; claro opcional), Acessibilidade, idioma PT-BR, sessões/logout. Não criar páginas vazias: onde configuração avançada não existir, mostrar claramente que está planejada e não fingir que salva.
11) Estado vazio e tratamento de erros: quando não houver amigos, DMs ou servidores, orientar o usuário a começar; nunca inventar conteúdo.

IDENTIDADE VISUAL
NEXUS, cor principal roxo/violeta (#8B5CF6 ou similar), fundo preto/grafite (#111116), painéis em cinza-carvão, texto branco/cinza, acentos violeta claro. Visual polido, consistente, com hierarquia clara, ícones Lucide, bordas discretas, microinterações suaves. Logo tipográfico original “NEXUS” acompanhado de símbolo geométrico abstrato simples, não similar ao logo Discord. Aparência de produto real, não template genérico. PT-BR como idioma padrão.

FUNCIONALIDADES AVANÇADAS — HONESTIDADE
- Uploads: implemente usando Storage real e limite/tipos/tamanho seguros; se Storage não estiver habilitado, não simule upload.
- Voz/vídeo/WebRTC, compartilhamento de tela, bots, jogos, cargos avançados, eventos e atividade: não criar controles falsos. Deixe arquitetura extensível e apresente uma área de “Em desenvolvimento” ou status não habilitado, sem sugerir que chamadas funcionam.
- Reações, typing indicator, presença, convites e busca full-text só quando implementados de verdade. Não colocar botões visuais sem handlers reais.
- Não usar contas-semente, pessoas de demonstração, mensagens fictícias ou números inventados nos cards.

QUALIDADE
Organize o código em componentes e módulos; tipagem forte; estados de loading/error/empty; formulários acessíveis; responsividade real em celular Android e desktop; foco visível; validação client + server; proteção contra XSS e autorização sempre no backend/RLS. Evite qualquer segredo no frontend.

TESTES
Rode verificações disponíveis (build/typecheck/lint/testes). Percorra e corrija os fluxos que conseguir testar: cadastro/login/logout, editar perfil, pesquisar usuário, solicitar/aceitar amizade, criar servidor/canal, criar DM e enviar mensagem, reload e persistência. Não afirme que testes manuais foram feitos se não foram. Se algo exigir configuração do proprietário ou não puder ser verificado no ambiente, informe precisamente.

Comece implementando agora; use decisões técnicas razoáveis, não pergunte sobre preferências. Entregue um MVP funcional primeiro, não um mockup visual.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://nexus-pedro-2026.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/02a9468f-2de0-4679-bdeb-0c85495833af).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
