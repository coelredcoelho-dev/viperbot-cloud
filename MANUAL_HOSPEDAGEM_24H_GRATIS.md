# 🐍 Manual Passo a Passo — ViperBot 24h Grátis na Nuvem (Sem Cartão & Sem Perder Registros)

O ViperBot v18 já está 100% adaptado para rodar **24 horas na nuvem de graça**, sem precisar de cartão de crédito e **sem nunca apagar seus registros** (rankings, Miraculous, Golds, inativos e login do WhatsApp).

Ele usa 4 peças gratuitas trabalhando juntas:
1. **Supabase** → Cofre permanente (guarda o login do WhatsApp e todos os dados dos grupos fora do servidor).
2. **GitHub** → Guarda o código do bot (em repositório privado).
3. **Render** → Liga e executa o bot na nuvem (lendo o `Dockerfile` pronto).
4. **UptimeRobot** → Dá um "oi" no `/health` do bot a cada 5 minutos para o plano grátis nunca dormir.

---

## PASSO 1 — Criar o Cofre Permanente no Supabase (3 min)
1. Acesse **https://supabase.com** → clique em **Start your project** → entre com Google ou GitHub (grátis, sem cartão).
2. Clique em **New Project**, dê o nome `viperbot`, crie uma senha qualquer, escolha a região **South America (São Paulo)** e clique em **Create new project**.
3. No menu lateral esquerdo, clique em **SQL Editor** → **New query**.
4. Cole exatamente o texto do arquivo `supabase_setup.sql`:
   ```sql
   CREATE TABLE IF NOT EXISTS public.viper_store (
     key TEXT PRIMARY KEY,
     value JSONB NOT NULL DEFAULT '{}'::jsonb,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   );
   ALTER TABLE public.viper_store DISABLE ROW LEVEL SECURITY;
   ```
5. Clique em **Run** (vai aparecer `Success`).
6. Agora vá em **Project Settings (engrenagem)** → **API** e copie dois valores para o bloco de notas:
   - **Project URL** (ex: `https://abcde12345.supabase.co`) → será sua `SUPABASE_URL`.
   - **service_role (secret)** (clique em *Reveal* e copie) → será sua `SUPABASE_KEY`.

---

## PASSO 2 — Subir o ViperBot para o GitHub (3 min)
1. Acesse **https://github.com** e crie sua conta gratuita.
2. Clique no botão **+** (topo direito) → **New repository**.
3. Nome: `viperbot-cloud` → marque **Private** (importante para manter seu bot privado) → clique em **Create repository**.
4. Extraia o arquivo `viperbot-supremo-v18-cloud.zip` e suba **os arquivos de dentro da pasta `bot-natal-miraculous`** para o repositório:
   - Pelo Termux (mais rápido):
     ```bash
     cd ~/bot-natal-miraculous
     pkg install git -y
     git init
     git add .
     git commit -m "ViperBot v18 Cloud"
     git branch -M main
     git remote add origin https://github.com/SEU_USUARIO/viperbot-cloud.git
     git push -u origin main
     ```
   - *(Ou pelo navegador em **uploading an existing file**, lembrando que nenhum arquivo passa de 14 MB!)*

---

## PASSO 3 — Ligar o Bot na Nuvem pelo Render (3 min)
1. Acesse **https://render.com** → clique em **Get Started** → entre usando a sua conta do **GitHub** (não precisa de cartão!).
2. Clique em **New +** → **Web Service**.
3. Escolha o repositório **`viperbot-cloud`** e clique em **Connect**.
4. Confira as opções:
   - **Language / Runtime:** `Docker` (ele detecta o `Dockerfile` sozinho!).
   - **Instance Type:** `Free`.
5. Role até **Environment Variables** e adicione estas 4 chaves:
   - `CLOUD` = `1`
   - `SUPABASE_URL` = *(cole a URL do Passo 1)*
   - `SUPABASE_KEY` = *(cole a chave service_role do Passo 1)*
   - `PAINEL_SENHA` = *(uma senha só sua para proteger o painel web, ex: `viper2026`)*
   - *(Opcional: `NUMERO` = `5521999999999` com seu número — ou digite direto no site no Passo 4!)*
6. Clique em **Deploy Web Service** e aguarde cerca de 3 a 5 minutos até ficar **Live**.

---

## PASSO 4 — Conectar seu WhatsApp pelo Navegador!
1. Quando o Render terminar, ele vai mostrar o link do seu bot no topo (ex: `https://viperbot-cloud.onrender.com`).
2. **Abra esse link no navegador do seu celular!** Vai abrir o **Painel Web do ViperBot**.
3. Digite seu número com DDI + DDD (ex: `5521999999999`), digite sua `PAINEL_SENHA` e toque em **Gerar Código de Pareamento**.
4. Vai aparecer o código de 8 dígitos na tela! Abra o WhatsApp → **Aparelhos conectados → Conectar aparelho → Conectar com número de telefone** e digite o código.
5. Assim que aparecer **🟢 WhatsApp Conectado**, o bot automaticamente salva a sessão no **Supabase**! Pode fechar o navegador e desligar o celular que o bot continua vivo!

---

## PASSO 5 — Manter Acordado 24h com UptimeRobot (2 min)
1. Acesse **https://uptimerobot.com** e crie uma conta gratuita (sem cartão).
2. Clique em **+ Add New Monitor**:
   - **Monitor Type:** `HTTP(s)`
   - **Friendly Name:** `ViperBot 24h`
   - **URL (or IP):** `https://SEU-LINK-DO-RENDER.onrender.com/health`
   - **Monitoring Interval:** `5 minutes`
3. Clique em **Create Monitor**.

Pronto! O UptimeRobot mantém o Render acordado 24h, e mesmo quando o Render reiniciar sozinho por manutenção, o ViperBot baixa automaticamente todos os seus registros e o login do WhatsApp do Supabase em 2 segundos!
