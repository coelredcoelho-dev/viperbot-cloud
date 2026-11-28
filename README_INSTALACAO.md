# 🎄 Bot Edição Especial de Natal — Miraculous, Gols, Pets, Kwamis, RPG & Jogos Gráficos

## ✅ O que já está pronto neste pacote (Fase 1 — 1.070+ Comandos Reais!)
- **🐞 Menu Miraculous & Akumatizados (200 comandos):** 20 fichas completas de Akumatizados com textos longos + busca automática de imagem real da Miraculous Wiki + Card Gráfico em Canvas, além de heróis, locais de Paris, fusões, poções, shipps, poderes e interativos!
- **⚽ Sistema de Gols Completo (250 comandos):** Chutes especiais com Card de Placar em Canvas + GIF animado, dribles, 40 clubes/seleções, 20 estádios, 15 posições, 20 treinos, 20 campeonatos, táticas, comemorações e carreira completa com Artilharia!
- **🐾 Sistema de Pets Completo (200 comandos):** Adoção de 30 espécies, comidas, brinquedos, roupas natalinas, passeios, truques, ranking e **foto personalizada do pet** (basta enviar ou responder qualquer imagem com `!petfoto`)!
- **🦋 Sistema Kwami Completo (200 comandos):** Todos os 20 Kwamis (Tikki, Plagg, Sass, Trixx, Wayzz, etc.), comidas favoritas, poções elementais, transformação, unificação/fusão, diálogos, histórias e Card Gráfico do Kwami!
- **🎭 RPG Auxiliar (55 comandos — SEM MOEDAS!):** Modo **Em Cena (`!rpgon`)** e **Fora de Cena (`!rpgoff`)** com turnos, narrador, clima em Paris, alerta de Akuma com imagem, dados d4–d100, cronômetro de 5 minutos, fichas OC e gerador de tramas!
- **🎮 Jogos com Gráficos & GIFs (55 comandos):** **Anagrama** (texto + imagem gráfica gerada por código + GIF animado), **Jogo do Dinossauro** (`!dino`, `!pular`, `!correr`, `!abaixar` com imagem gerada a cada jogada + GIF animado) e dezenas de outros jogos!
- **⬇️ Menu de Downloads & GIFs (55 comandos):** Busca de GIFs animados prontos pro WhatsApp, wallpapers, músicas, vídeos e stickers!
- **📊 Level, Ativo, Ranking Ativo & Wiki Corrigida (50+ comandos):** Contador automático de mensagens, Level Up com GIF, `!perfil` com foto de perfil + nome + level + barra de XP + ranking ativo, `!rankativo` com Top 10 gráfico e `!wiki <termo>` corrigida!

## 🎬 Como resolver DEFINITIVAMENTE o bug do GIF do Luka ficar estático!
No WhatsApp (Baileys), arquivos `.gif` enviados como imagem congelam no primeiro frame.
1. Coloque o seu arquivo `menu.gif` (do Luka) dentro da pasta `assets/` (ficando `assets/menu.gif`).
2. Rode no terminal:
   ```bash
   npm run converter-gifs
   ```
   *(Requer `ffmpeg` instalado — no Termux: `pkg install ffmpeg`)*.
   Isso converte automaticamente `assets/menu.gif` → `assets/menu.mp4` e também todos os GIFs da pasta `assets/gifs/` para `.mp4`, que o bot envia com `gifPlayback: true` (tocando animado em loop perfeito no WhatsApp!).
3. Se não tiver `ffmpeg`, basta converter seu `menu.gif` para `menu.mp4` em qualquer conversor online e salvar como `assets/menu.mp4`!

## 🚀 Instalação Rápida
```bash
npm install
npm run converter-gifs
npm start
```
