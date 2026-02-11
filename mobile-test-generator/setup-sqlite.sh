#!/bin/bash

echo "=== Updating Database Schema ==="

# Generate new Prisma client
echo "Generating Prisma client..."
npx prisma generate

# Push schema changes to database
echo "Updating database schema..."
npx prisma db push --force-reset

echo "Schema update complete!"
echo "Now try creating a test case again."
