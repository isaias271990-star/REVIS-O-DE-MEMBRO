# Revisão Redentiva de Membros — Missão Leste de Angola

Página para comparar o número de membros do livro físico com o do ACMS.
Os dados **não** estão neste repositório: ficam no Supabase, protegidos por início de sessão.

## Configuração
1. Criar um projecto gratuito em https://supabase.com
2. **SQL Editor**: colar o conteúdo de `supabase.sql` e clicar em **Run**.
3. **Table Editor > igrejas > Import data from CSV**: importar `dados-igrejas.csv` (ficheiro privado; não o carregue para o GitHub).
4. **Authentication**: desligar o registo de novos utilizadores; depois **Users > Add user** para cada colega.
5. **Table Editor > utilizadores**: acrescentar o e-mail de cada colega. Distrito vazio = todos; ou o nome exacto do distrito.
6. **Project Settings > API**: copiar o URL e a chave pública para `config.js`.
7. No GitHub: **Settings > Pages > Deploy from a branch > main / (root)**.

Endereço: https://isaias271990-star.github.io/REVIS-O-DE-MEMBRO/

Nota: no plano gratuito, o Supabase suspende projectos sem uso durante cerca de uma semana (podem ser reactivados no painel).
