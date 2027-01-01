FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg python3 python3-pip python3-pil webp librsvg2-bin \
    fonts-dejavu-core fonts-noto-core \
    ca-certificates curl git \
    && pip3 install --no-cache-dir --break-system-packages -U "yt-dlp[default]" \
    && (pip3 install --no-cache-dir --break-system-packages --prefer-binary edge-tts || true) \
    && fc-cache -fv \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .

# Permissões compatíveis com Hugging Face Spaces (UID 1000) e qualquer host Docker
RUN mkdir -p /app/database /app/auth_info /app/assets/grupos_custom /app/assets/audios_menu /app/assets/kwamis_reacoes \
    && chmod -R 777 /app

ENV PORT=7860
EXPOSE 7860 10000

CMD ["sh", "-c", "if [ -n \"$RENDER\" ]; then exec node --max-old-space-size=384 index.js; else exec node --max-old-space-size=2048 index.js; fi"]
