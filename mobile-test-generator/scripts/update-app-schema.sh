#!/bin/bash

echo "🔄 Updating App table schema..."
sqlite3 prisma/dev.db < scripts/update-app-schema.sql

echo "🔄 Regenerating Prisma client..."
npx prisma generate

echo "✅ App schema updated"
