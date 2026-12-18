FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg python3 python3-pip python3-pil webp librsvg2-bin \
    fonts-dejavu-core fonts-noto-core \
    ca-certificates curl \
    && pip3 install --no-cache-dir --break-system-packages -U "yt-dlp[default]" \
    && (pip3 install --no-cache-dir --break-system-packages --prefer-binary edge-tts || true) \
    && fc-cache -fv \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .

EXPOSE 10000
CMD ["node", "--max-old-space-size=384", "index.js"]
