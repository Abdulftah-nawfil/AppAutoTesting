#!/bin/bash

echo "🔧 Fixing database permissions..."

# Get the current directory
CURRENT_DIR=$(pwd)
DB_PATH="$CURRENT_DIR/prisma/dev.db"
PRISMA_DIR="$CURRENT_DIR/prisma"

echo "📁 Current directory: $CURRENT_DIR"
echo "📁 Prisma directory: $PRISMA_DIR"
echo "📁 Database path: $DB_PATH"

# Create prisma directory if it doesn't exist
if [ ! -d "$PRISMA_DIR" ]; then
    echo "📁 Creating prisma directory..."
    mkdir -p "$PRISMA_DIR"
fi

# Check if database file exists
if [ -f "$DB_PATH" ]; then
    echo "📊 Database file exists"
    echo "📊 Current permissions:"
    ls -la "$DB_PATH"
    
    # Fix permissions
    echo "🔧 Fixing database file permissions..."
    chmod 664 "$DB_PATH"
    
    # Check if there are any journal files and fix their permissions too
    if [ -f "$DB_PATH-journal" ]; then
        echo "🔧 Fixing journal file permissions..."
        chmod 664 "$DB_PATH-journal"
    fi
    
    if [ -f "$DB_PATH-wal" ]; then
        echo "🔧 Fixing WAL file permissions..."
        chmod 664 "$DB_PATH-wal"
    fi
    
    if [ -f "$DB_PATH-shm" ]; then
        echo "🔧 Fixing SHM file permissions..."
        chmod 664 "$DB_PATH-shm"
    fi
else
    echo "❌ Database file does not exist at: $DB_PATH"
fi

# Fix prisma directory permissions
echo "🔧 Fixing prisma directory permissions..."
chmod 755 "$PRISMA_DIR"

# Check current user and group
echo "👤 Current user: $(whoami)"
echo "👥 Current groups: $(groups)"

# Show final permissions
echo "✅ Final permissions:"
ls -la "$PRISMA_DIR/"

echo "🎉 Database permissions fixed!"
