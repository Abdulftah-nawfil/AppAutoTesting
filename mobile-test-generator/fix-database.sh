#!/bin/bash

echo "🔄 Fixing database schema..."

# Set environment variables
export DATABASE_URL="postgresql://abdulfatah@localhost:5432/mobile_testing_platform"

# Generate Prisma client
echo "📦 Generating Prisma client..."
npx prisma generate

# Reset database and apply schema
echo "🗄️ Resetting database..."
npx prisma db push --force-reset

# Verify tables
echo "✅ Verifying database tables..."
psql -U abdulfatah -d mobile_testing_platform -c "\dt"

echo "🎉 Database setup complete!"
echo ""
echo "Now you can start the application:"
echo "npm run dev"
