FROM node:24-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3001
ENV HOST=0.0.0.0
ENV WEREWOLF_DB_PATH=/app/data/werewolf.db

RUN mkdir -p /app/data

EXPOSE 3001
CMD ["npm", "start"]
