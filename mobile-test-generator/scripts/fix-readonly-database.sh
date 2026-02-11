#!/bin/bash

echo "🔧 Fixing readonly database issue..."

# Step 1: Fix permissions
echo "🔧 Step 1: Fixing file permissions..."
./scripts/fix-database-permissions.sh

# Step 2: Stop any running processes that might be using the database
echo "🛑 Step 2: Checking for processes using the database..."
if command -v lsof &> /dev/null; then
    echo "🔍 Checking for open database files..."
    lsof prisma/dev.db 2>/dev/null || echo "✅ No processes using database file"
fi

# Step 3: Recreate database
echo "🏗️ Step 3: Recreating database..."
node scripts/recreate-database.js

# Step 4: Verify fix
echo "✅ Step 4: Verifying database works..."
node scripts/fix-foreign-keys-prisma.js

echo "🎉 Readonly database fix completed!"
