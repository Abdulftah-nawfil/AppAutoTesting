#!/bin/bash

# Colors for better readability
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}=== Mobile Test Generator Setup ===${NC}"
echo -e "${BLUE}This script will set up your database and prepare the application${NC}"
echo ""

# Check if PostgreSQL is installed
if ! command -v psql &> /dev/null; then
    echo -e "${RED}PostgreSQL is not installed. Please install it first.${NC}"
    exit 1
fi

# Check if Appium is installed
if ! command -v appium &> /dev/null; then
    echo -e "${RED}Appium is not installed. Installing it now...${NC}"
    npm install -g appium
    npm install -g appium-doctor
    echo -e "${GREEN}Appium installed${NC}"
else
    echo -e "${GREEN}Appium is already installed${NC}"
fi

# Create .env.local file
echo -e "${BLUE}Creating environment file...${NC}"
cat > .env.local << EOL
# Database Configuration
DATABASE_URL="postgresql://abdulfatah@localhost:5432/mobile_testing_platform"

# Application Configuration
UPLOAD_DIR="./uploads"
TEMP_DIR="./temp"
APPIUM_HOST="localhost"
APPIUM_PORT="4723"
REDIS_URL="redis://localhost:6379"
EOL
echo -e "${GREEN}Created .env.local file${NC}"

# Create necessary directories
echo -e "${BLUE}Creating necessary directories...${NC}"
mkdir -p uploads temp logs workers
echo -e "${GREEN}Created directories${NC}"

# Install dependencies
echo -e "${BLUE}Installing dependencies...${NC}"
npm install
echo -e "${GREEN}Dependencies installed${NC}"

# Generate Prisma client
echo -e "${BLUE}Generating Prisma client...${NC}"
npx prisma generate
echo -e "${GREEN}Prisma client generated${NC}"

# Push schema to database
echo -e "${BLUE}Creating database tables...${NC}"
npx prisma db push
echo -e "${GREEN}Database tables created${NC}"

# Verify database setup
echo -e "${BLUE}Verifying database setup...${NC}"
psql -U abdulfatah -d mobile_testing_platform -c "\dt"

echo ""
echo -e "${GREEN}=== Setup Complete! ===${NC}"
echo -e "${GREEN}You can now start the application with:${NC}"
echo -e "${BLUE}npm run dev${NC}"
echo -e "${GREEN}Start Appium server with:${NC}"
echo -e "${BLUE}npm run appium:start${NC}"
echo -e "${GREEN}Start test worker with:${NC}"
echo -e "${BLUE}npm run worker:start${NC}"
