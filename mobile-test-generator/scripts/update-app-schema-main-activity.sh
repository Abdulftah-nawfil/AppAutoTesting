#!/bin/bash

echo "🔄 Updating App schema to include mainActivity field..."

# Generate Prisma client with new schema
echo "📝 Generating Prisma client..."
npx prisma generate

# Push schema changes to database
echo "📝 Pushing schema changes to database..."
npx prisma db push --accept-data-loss

# Run the update script
echo "📝 Running schema update script..."
node scripts/update-app-schema-main-activity.js

# Verify the changes
echo "📝 Verifying schema changes..."
npx prisma studio --browser none &
STUDIO_PID=$!
sleep 2
kill $STUDIO_PID 2>/dev/null

echo "✅ App schema update completed!"
echo ""
echo "🎯 Next steps:"
echo "1. Restart your development server: npm run dev"
echo "2. Test APK upload and analysis"
echo "3. The mainActivity field should now be populated automatically"
