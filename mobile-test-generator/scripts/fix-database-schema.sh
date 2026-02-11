#!/bin/bash

echo "🔧 Fixing database schema and foreign keys..."

# Generate Prisma client
echo "📦 Generating Prisma client..."
npx prisma generate

# Push schema changes to database
echo "🗄️ Pushing schema changes to database..."
npx prisma db push --force-reset

# Run the foreign key fix script
echo "🔧 Running foreign key fix script..."
node scripts/fix-foreign-keys-prisma.js

echo "✅ Database schema fix completed!"
