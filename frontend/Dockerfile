# Build frontend lalu sajikan dengan nginx. /api diteruskan ke container backend (satu origin, seperti di Vercel).
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
ARG VITE_DASHBOARD_URL=
ENV VITE_API_BASE_URL=/api/v1 VITE_DASHBOARD_URL=$VITE_DASHBOARD_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
