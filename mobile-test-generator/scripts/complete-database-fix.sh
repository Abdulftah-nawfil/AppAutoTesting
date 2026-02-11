#!/bin/bash

echo "🔧 Starting complete database fix..."

# Step 1: Install dependencies
echo "📦 Installing dependencies..."
npm install

# Step 2: Generate Prisma client
echo "🔄 Generating Prisma client..."
npx prisma generate

# Step 3: Run the database rebuild
echo "🏗️ Rebuilding database..."
node scripts/rebuild-database.js

# Step 4: Verify the fix
echo "✅ Verifying database..."
node scripts/fix-foreign-keys-prisma.js

echo "🎉 Complete database fix finished!"
