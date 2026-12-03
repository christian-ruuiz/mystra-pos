FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_BACKEND=https://api.mystra.pro/api/v1
ARG VITE_BACKEND_SOCKET_IO=https://api.mystra.pro
ARG VITE_BACKEND_IMAGES_BASE_URL=https://api.mystra.pro
ARG VITE_FRONTEND_DOMAIN=https://pos.mystra.pro
ARG VITE_STRIPE_PRODUCT_SUBSCRIPTION_KEY=""

ENV VITE_BACKEND=$VITE_BACKEND
ENV VITE_BACKEND_SOCKET_IO=$VITE_BACKEND_SOCKET_IO
ENV VITE_BACKEND_IMAGES_BASE_URL=$VITE_BACKEND_IMAGES_BASE_URL
ENV VITE_FRONTEND_DOMAIN=$VITE_FRONTEND_DOMAIN
ENV VITE_STRIPE_PRODUCT_SUBSCRIPTION_KEY=$VITE_STRIPE_PRODUCT_SUBSCRIPTION_KEY

RUN npm run build

FROM nginx:alpine

COPY default.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
