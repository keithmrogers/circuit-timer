# syntax=docker/dockerfile:1
# One image: the built static pages plus the recorded voice clips, served by unprivileged
# nginx on 8080.

FROM node:22-alpine AS web
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && node scripts/voice/lines.ts > voice-lines.json

# Records every spoken line in natural voices (Kokoro on the CPU). Only reruns when a
# line, the voice list or the script changes; otherwise it comes from the build cache.
FROM python:3.13-slim AS voice
WORKDIR /voice
ARG KOKORO=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
ADD --checksum=sha256:7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5 ${KOKORO}/kokoro-v1.0.onnx ./
ADD --checksum=sha256:bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d ${KOKORO}/voices-v1.0.bin ./
COPY scripts/voice/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY scripts/voice/generate.py ./
COPY --from=web /src/voice-lines.json ./
RUN python generate.py voice-lines.json /out --model kokoro-v1.0.onnx --voices voices-v1.0.bin

FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web /src/dist /usr/share/nginx/html
COPY --from=voice /out /usr/share/nginx/html/voice
# Runs as the non-root "nginx" user.
EXPOSE 8080
