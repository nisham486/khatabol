FROM node:20-alpine

WORKDIR /app

# Copy package manifests first for layer caching
COPY package*.json ./
RUN npm install --omit=dev

# Copy application source and initial data directory
COPY . .

# Ensure data directory exists and is writable
RUN mkdir -p /app/data

EXPOSE 3000

ENV PORT=3000
ENV NODE_ENV=production

CMD ["npm", "start"]
