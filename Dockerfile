# One container: builds the website, then the Node server serves both the API and the website.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci
COPY . .
# Render passes environment variables to the build only if they are declared here.
ARG VITE_CONTACT_WHATSAPP=
ENV VITE_CONTACT_WHATSAPP=$VITE_CONTACT_WHATSAPP
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production DB_FILE=/data/kfh.db UPLOAD_DIR=/data/uploads PORT=3001
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --omit=dev
COPY server/src server/src
COPY server/data server/data
COPY --from=build /app/client/dist client/dist
RUN mkdir -p /data/uploads
EXPOSE 3001
CMD ["node", "server/src/index.js"]
