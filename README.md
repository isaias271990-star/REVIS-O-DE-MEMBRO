# Revisão Redentiva de Membros — Missão Leste de Angola

Página para comparar o número de membros do livro físico com o do ACMS.
Os dados **não** estão neste repositório: ficam no Supabase, protegidos por início de sessão.

## Configuração
1. Criar um projecto gratuito em https://supabase.com
2. **SQL Editor**: colar o conteúdo de `supabase.sql` e clicar em **Run**.
3. **Table Editor > igrejas > Import data from CSV**: importar `dados-igrejas.csv` (ficheiro privado; não o carregue para o GitHub).
4. **SQL Editor**: correr `registo.sql`.
5. **Authentication > Sign In / Providers**: ligar **Allow new users to sign up** e desligar **Confirm email**.
   Para convidar: `select public.convidar('email@exemplo.org', 'CACOLO');` (sede: `null` sem aspas).
6. **Project Settings > API**: copiar o URL e a chave pública para `config.js`.
7. No GitHub: **Settings > Pages > Deploy from a branch > main / (root)**.

Depois: correr também `historico.sql`, `editar.sql`, `membros.sql` e `equipa.sql` e `ficha.sql` (ficha completa do membro) (gráfico de crescimento e acrescentar/editar igrejas).

Endereço: https://isaias271990-star.github.io/REVIS-O-DE-MEMBRO/

Nota: no plano gratuito, o Supabase suspende projectos sem uso durante cerca de uma semana (podem ser reactivados no painel).

## Cópia de segurança
O administrador tem o botão **💾 Cópia de segurança** no menu. Descarrega um Excel com igrejas, todos os nomes dos membros, histórico, pastores e equipa. Faça-o todos os meses e guarde o ficheiro num sítio privado (contém dados pessoais). O painel avisa quando passam 30 dias sem cópia. Nunca ponha este ficheiro no GitHub.

## Página inicial (antes: Mapa vivo, sem mapa)
A página inicial é um mapa da Missão: uma bolha por distrito (tamanho = membros; cor = estado da revisão, ou crescimento). Para funcionar, correr `mapa.sql` uma vez no Supabase. Depois, em «Localizar distritos», o mapa procura sozinho cada distrito (serviço OpenStreetMap) e guarda a posição; qualquer pino pode ser corrigido com «Mover pino».

## Novidades (executar `novidades.sql` uma vez no Supabase)
- **Palavra-passe**: cada pessoa muda a sua em «Mudar palavra-passe»; o administrador define uma nova a quem a perdeu (botão 🔑 na Equipa).
- **Alterações** (só administrador): quem mudou o quê e quando; guarda números do livro, membros, pastores e igrejas.
- **Qualidade dos dados**: fichas incompletas por igreja e nomes possivelmente repetidos.
- **Relatório do distrito**: página pronta a imprimir ou guardar em PDF, com linhas de assinatura.
- **Importar ficheiro** (em Membros): Excel ou CSV, com escolha das colunas, pré-visualização e avisos antes de gravar.

## Actualizar o ACMS todos os meses (executar `acms.sql` uma vez)
Em «🔄 Actualizar ACMS» (só administrador): carregar o relatório «Total de Membros por Igreja» do ACMS (PDF, tal como vem do ACMS, ou Excel com Distrito, Igreja, Tipo, Membros). O site mostra o que muda (números alterados, igrejas novas, as que já não aparecem), confere com o total do ficheiro e só grava depois de confirmar. O mês anterior fica guardado no histórico, que desenha o gráfico de crescimento.

## Ficha de membro

Na Lista de membros, o botão **Ficha** (ou «Imprimir ficha» na janela de edição) abre uma página A4 com logótipo, dados do membro e linhas de assinatura. Escolha «Guardar como PDF» na impressão.

## Coordenadas das igrejas

Correr `coordenadas.sql` uma vez no SQL Editor do Supabase. Depois, no menu **Igreja → Coordenadas**, escreva «latitude, longitude» para cada igreja ou grupo (ou use «Localizar» e confirme).
