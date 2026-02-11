FROM node:18-alpine

# Install system dependencies
RUN apk add --no-cache \
    openjdk11-jre \
    android-tools \
    curl \
    bash

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies
RUN npm ci --only=production

# Copy application code
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Create directories
RUN mkdir -p uploads temp logs

# Set permissions
RUN chmod 755 uploads temp logs

# Expose ports
EXPOSE 3000 4723

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/api/health || exit 1

# Start command
CMD ["npm", "start"]
