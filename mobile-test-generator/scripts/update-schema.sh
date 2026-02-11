#!/bin/bash

echo "🔄 Updating database schema..."

# Run the SQL migration
sqlite3 prisma/dev.db < scripts/update-device-schema.sql

echo "✅ Database schema updated"

# Regenerate Prisma client
echo "🔄 Regenerating Prisma client..."
npx prisma generate

echo "✅ Prisma client regenerated"

# Verify the schema
echo "🔍 Verifying schema..."
node scripts/verify-schema.js

echo "✅ Schema update complete"
