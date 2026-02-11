#!/bin/bash

echo "🚀 Setting up Mobile Testing Platform..."

# Check Node.js version
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Check for required tools
echo "🔍 Checking required tools..."

# Check ADB (Android)
if command -v adb &> /dev/null; then
    echo "✅ ADB found: $(adb version | head -n1)"
else
    echo "⚠️  ADB not found. Android testing will not work."
    echo "   Install Android SDK and add platform-tools to PATH"
fi

# Check Xcode (macOS only)
if [[ "$OSTYPE" == "darwin"* ]]; then
    if command -v xcrun &> /dev/null; then
        echo "✅ Xcode tools found"
    else
        echo "⚠️  Xcode tools not found. iOS testing will not work."
        echo "   Run: xcode-select --install"
    fi
fi

# Check Appium
if command -v appium &> /dev/null; then
    echo "✅ Appium found: $(appium --version)"
else
    echo "⚠️  Appium not found. Installing globally..."
    npm install -g appium@next
    appium driver install uiautomator2
    if [[ "$OSTYPE" == "darwin"* ]]; then
        appium driver install xcuitest
    fi
fi

# Check PostgreSQL
if command -v psql &> /dev/null; then
    echo "✅ PostgreSQL found"
else
    echo "⚠️  PostgreSQL not found. Please install PostgreSQL."
    if [[ "$OSTYPE" == "darwin"* ]]; then
        echo "   Run: brew install postgresql && brew services start postgresql"
    else
        echo "   Install PostgreSQL for your system"
    fi
fi

# Check Redis
if command -v redis-cli &> /dev/null; then
    echo "✅ Redis found"
else
    echo "⚠️  Redis not found. Please install Redis."
    if [[ "$OSTYPE" == "darwin"* ]]; then
        echo "   Run: brew install redis && brew services start redis"
    else
        echo "   Install Redis for your system"
    fi
fi

# Create directories
echo "📁 Creating directories..."
mkdir -p uploads temp logs

# Set up environment file
if [ ! -f .env.local ]; then
    echo "📝 Creating .env.local file..."
    cat > .env.local << EOF
# File Storage
UPLOAD_DIR=./uploads
TEMP_DIR=./temp

# Database
DATABASE_URL=postgresql://testuser:testpass@localhost:5432/mobile_testing_platform

# Redis
REDIS_URL=redis://localhost:6379

# Appium
APPIUM_HOST=localhost
APPIUM_PORT=4723

# Android SDK (adjust path for your system)
ANDROID_HOME=$HOME/Library/Android/sdk

# Security
JWT_SECRET=$(openssl rand -base64 32)

# Optional settings
MAX_FILE_SIZE=100MB
LOG_LEVEL=info
EOF
    echo "✅ .env.local created"
else
    echo "✅ .env.local already exists"
fi

# Set permissions
chmod 755 uploads temp logs

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Start PostgreSQL and create database:"
echo "   createdb mobile_testing_platform"
echo ""
echo "2. Run database migrations:"
echo "   npx prisma migrate dev"
echo ""
echo "3. Start the services:"
echo "   npm run appium:start  # Terminal 1"
echo "   npm run worker:start  # Terminal 2"
echo "   npm run dev          # Terminal 3"
echo ""
echo "4. Open http://localhost:3000"
echo ""
echo "📚 Check SETUP_REQUIREMENTS.md for detailed instructions"
