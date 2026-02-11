#!/bin/bash

echo "🔧 Starting complete App schema fix..."

# Stop the development server if running
echo "⏹️ Stopping any running development servers..."
pkill -f "next dev" || true
pkill -f "npm run dev" || true

# Backup the current database
echo "💾 Creating database backup..."
cp prisma/dev.db prisma/dev.db.backup.$(date +%Y%m%d_%H%M%S) 2>/dev/null || echo "No existing database to backup"

# Generate Prisma client with new schema
echo "🔄 Generating Prisma client..."
npx prisma generate

# Push schema changes to database
echo "📤 Pushing schema changes to database..."
npx prisma db push --force-reset

# Run the data migration script
echo "📝 Running data migration..."
node scripts/fix-app-schema-complete.js

# Generate Prisma client again to ensure everything is in sync
echo "🔄 Final Prisma client generation..."
npx prisma generate

# Verify the database
echo "🔍 Verifying database structure..."
npx prisma db pull

echo "✅ Complete App schema fix completed!"
echo "🚀 You can now restart your development server with: npm run dev"
