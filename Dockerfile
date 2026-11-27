FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Next.js evaluates route modules while collecting build metadata.
# Real connection values are supplied to the running container by Compose.
ENV INFLUX_URL=http://influxdb:8086 \
    INFLUX_TOKEN=build-placeholder \
    INFLUX_ORG=build-placeholder \
    INFLUX_BUCKET=build-placeholder
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
EXPOSE 3000
CMD ["npm", "run", "start"]
