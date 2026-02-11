#!/bin/bash

echo "🚀 Setting up database from scratch..."

# Remove existing database
if [ -f "prisma/dev.db" ]; then
    echo "🗑️ Removing existing database..."
    rm prisma/dev.db
fi

# Remove existing migrations
if [ -d "prisma/migrations" ]; then
    echo "🗑️ Removing existing migrations..."
    rm -rf prisma/migrations
fi

# Create initial migration
echo "📝 Creating initial migration..."
npx prisma migrate dev --name init --create-only

# Apply the migration
echo "⚡ Applying migration..."
npx prisma migrate dev

# Generate Prisma client
echo "🔄 Generating Prisma client..."
npx prisma generate

# Verify the setup
echo "🔍 Verifying database setup..."
node scripts/verify-setup-cjs.js

echo "✅ Database setup complete!"
echo ""
echo "🎯 Next steps:"
echo "1. Run 'npm run dev' to start the development server"
echo "2. Open http://localhost:3000 in your browser"
echo "3. Create a new project and upload an APK file"
echo ""
