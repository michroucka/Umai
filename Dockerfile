FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
# Share to Umai: yt-dlp downloads the shared video, ffmpeg extracts audio and frames.
# Bump YTDLP_VERSION when sites break (Dependabot cannot): https://github.com/yt-dlp/yt-dlp/releases
ARG YTDLP_VERSION=2026.12.06
RUN apk add --no-cache ffmpeg \
    && case "$(uname -m)" in aarch64) asset=yt-dlp_musllinux_aarch64 ;; *) asset=yt-dlp_musllinux ;; esac \
    && wget -q -O /usr/local/bin/yt-dlp "https://github.com/yt-dlp/yt-dlp/releases/download/${YTDLP_VERSION}/${asset}" \
    && chmod +x /usr/local/bin/yt-dlp
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/drizzle ./drizzle
# For creating pairing codes: docker compose exec umai node scripts/create-pairing-code.mjs --admin
COPY --from=builder /app/scripts/create-pairing-code.mjs ./scripts/
EXPOSE 3000
CMD ["node", "server.js"]