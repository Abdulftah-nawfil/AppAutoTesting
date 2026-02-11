#!/bin/bash

# Colors for better readability
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}=== Fixing PostgreSQL Permissions ===${NC}"

# Check if database exists and create if not
echo -e "${BLUE}Checking database existence...${NC}"
DB_EXISTS=$(psql -U abdulfatah -lqt | cut -d \| -f 1 | grep -w mobile_testing_platform)

if [ -z "$DB_EXISTS" ]; then
    echo -e "${BLUE}Creating database...${NC}"
    createdb -U abdulfatah mobile_testing_platform
    echo -e "${GREEN}Database created${NC}"
else
    echo -e "${GREEN}Database already exists${NC}"
fi

# Grant permissions
echo -e "${BLUE}Granting permissions...${NC}"
psql -U abdulfatah -d mobile_testing_platform -c "
    GRANT ALL PRIVILEGES ON DATABASE mobile_testing_platform TO abdulfatah;
    GRANT ALL PRIVILEGES ON SCHEMA public TO abdulfatah;
    GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO abdulfatah;
    GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO abdulfatah;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO abdulfatah;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO abdulfatah;
"

echo -e "${GREEN}Permissions granted${NC}"

# Update .env.local with correct connection string
echo -e "${BLUE}Updating environment file...${NC}"
cat > .env.local << EOL
# Database Configuration
DATABASE_URL="postgresql://abdulfatah@localhost:5432/mobile_testing_platform?schema=public"

# Application Configuration
UPLOAD_DIR="./uploads"
TEMP_DIR="./temp"
APPIUM_HOST="localhost"
APPIUM_PORT="4723"
REDIS_URL="redis://localhost:6379"
EOL

echo -e "${GREEN}Environment file updated${NC}"

# Generate Prisma client and push schema
echo -e "${BLUE}Setting up Prisma...${NC}"
npx prisma generate
npx prisma db push --force-reset

echo -e "${GREEN}Database setup complete!${NC}"
