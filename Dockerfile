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
    && release="https://github.com/yt-dlp/yt-dlp/releases/download/${YTDLP_VERSION}" \
    && wget -q -O "/tmp/${asset}" "${release}/${asset}" \
    && wget -q -O /tmp/SHA2-256SUMS "${release}/SHA2-256SUMS" \
    && (cd /tmp && grep " ${asset}\$" SHA2-256SUMS | sha256sum -c -) \
    && mv "/tmp/${asset}" /usr/local/bin/yt-dlp \
    && chmod +x /usr/local/bin/yt-dlp \
    && rm /tmp/SHA2-256SUMS
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# Fonts of the recipe PDF (lib/print/recipe-pdf.tsx); the standalone build does not trace them.
COPY --from=builder /app/assets/fonts ./assets/fonts
COPY --from=builder /app/drizzle ./drizzle
# For creating pairing codes: docker compose exec umai node scripts/create-pairing-code.mjs --admin
COPY --from=builder /app/scripts/create-pairing-code.mjs ./scripts/
# Shrinks photos saved before uploads were shrunk: docker compose exec umai node scripts/shrink-uploads.mjs --apply
COPY --from=builder /app/scripts/shrink-uploads.mjs ./scripts/
EXPOSE 3000
CMD ["node", "server.js"]