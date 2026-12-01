FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg python3 python3-pip librsvg2-bin ca-certificates curl \
    fonts-dejavu-core fonts-noto-core fonts-noto-color-emoji fontconfig \
    && fc-cache -f -v \
    && pip3 install --no-cache-dir --break-system-packages yt-dlp \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .

EXPOSE 10000
CMD ["node", "index.js"]
