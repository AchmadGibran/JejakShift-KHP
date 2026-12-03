# Konteks build = akar repo (docs/PANDUAN.md dipakai halaman Panduan)
FROM node:20-alpine AS build
WORKDIR /app/frontend
COPY frontend/package.json ./
RUN npm install
COPY frontend ./
COPY docs /app/docs
ARG VITE_API_BASE_URL
ARG VITE_DASHBOARD_URL=
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL VITE_DASHBOARD_URL=$VITE_DASHBOARD_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/frontend/dist /usr/share/nginx/html
RUN printf 'server { listen 80; root /usr/share/nginx/html; location / { try_files $uri /index.html; } }\n' > /etc/nginx/conf.d/default.conf
