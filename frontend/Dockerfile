FROM node:22-alpine AS build
WORKDIR /src
COPY package*.json ./
RUN --mount=type=secret,id=build_ca if [ -s /run/secrets/build_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/build_ca; fi; npm ci
COPY . .
ARG APP_NAME="CafÃ© Nube"
ARG VITE_API_BASE=/api
ARG VITE_BASE_PATH=/
ENV VITE_APP_NAME=$APP_NAME
ENV VITE_API_BASE=$VITE_API_BASE
ENV VITE_BASE_PATH=$VITE_BASE_PATH
RUN npm test && npm run build
FROM nginx:1.28-alpine
ENV CAFE_BACKEND=backend
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
