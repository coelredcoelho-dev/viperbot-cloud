# ✦ ViperAPI — Sua Própria API Integrada ao ViperBot

A sua API fica em `api/server.js` e inicia **automaticamente** quando você roda `npm start` (ou sozinha com `npm run api`).

## 🌐 Abrir o Painel da sua API no Celular
Com o bot rodando no Termux, abra o Chrome no celular e acesse:
`http://127.0.0.1:3030`

## ⚙️ Ativar Downloads de YouTube, TikTok, Insta, etc. no Termux
Rode apenas uma vez no Termux:
```bash
pip install -U yt-dlp
```
Depois teste no WhatsApp:
- `!play nome da musica` (baixa e envia MP3!)
- `!ytmp4 link` ou `!tiktok link` ou `!reels link` (baixa e envia MP4!)
- `!sticker` (responda uma foto ou vídeo e vira figurinha!)
- `!toimg` / `!tomp3` / `!tomp4`
- `!letramusica nome`
- `!clima Rio de Janeiro`
- `!traduzir en Boa noite`
- `!statusbot` (mostra o status ao vivo da sua API!)

## 🔑 Trocar a Senha (API Key) ou Colocar Online
Edite o arquivo `api/config.json`:
- `port`: porta local (padrão `3030`)
- `baseUrl`: `http://127.0.0.1:3030` (se hospedar na Render/Koyeb/Replit, troque pelo link público dela)
- `apiKey`: chave de acesso (padrão `viperbot2026`)
