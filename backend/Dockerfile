FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
# Where uploaded profile pictures go. Created and owned by the node user so it can be written to, and
# mounted as a volume by docker-compose so the pictures survive container rebuilds.
RUN mkdir -p /app/uploads && chown node:node /app/uploads
ENV NODE_ENV=production PORT=8080 UPLOAD_DIR=/app/uploads
EXPOSE 8080
USER node
CMD ["node", "src/server.js"]
