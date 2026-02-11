# Mobile Testing Platform - Setup Requirements

## 🚀 Complete Setup Guide

### 1. System Prerequisites

**Operating System:**
- macOS: Full support (Android + iOS)
- Linux/Windows: Android only

**Hardware:**
- RAM: 8GB minimum, 16GB+ recommended
- Storage: 50GB+ free space
- CPU: Multi-core processor

### 2. Required Software

**Node.js:**
\`\`\`bash
# Install Node.js 18+
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
nvm install 18 && nvm use 18
\`\`\`

**Android Development:**
\`\`\`bash
# Download Android Studio or SDK tools
# Set environment variables:
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/platform-tools
export PATH=$PATH:$ANDROID_HOME/build-tools/33.0.0

# Install required packages
sdkmanager "platform-tools" "build-tools;33.0.0"
\`\`\`

**iOS Development (macOS only):**
\`\`\`bash
# Install Xcode from App Store
xcode-select --install
\`\`\`

**Database & Queue:**
\`\`\`bash
# PostgreSQL
brew install postgresql
brew services start postgresql

# Redis
brew install redis  
brew services start redis
\`\`\`

**Mobile Testing Tools:**
\`\`\`bash
# Appium
npm install -g appium@next
appium driver install uiautomator2
appium driver install xcuitest  # macOS only
\`\`\`

### 3. Environment Variables

Create `.env.local` file:
\`\`\`env
UPLOAD_DIR=./uploads
TEMP_DIR=./temp
DATABASE_URL=postgresql://testuser:testpass@localhost:5432/mobile_testing_platform
REDIS_URL=redis://localhost:6379
APPIUM_HOST=localhost
APPIUM_PORT=4723
ANDROID_HOME=/Users/yourusername/Library/Android/sdk
JWT_SECRET=your-super-secret-jwt-key-here
\`\`\`

### 4. Quick Setup

\`\`\`bash
# 1. Install dependencies
npm install

# 2. Setup database
createdb mobile_testing_platform
npx prisma migrate dev

# 3. Create directories
mkdir -p uploads temp logs

# 4. Start services
npm run appium:start  # Terminal 1
npm run worker:start  # Terminal 2  
npm run dev          # Terminal 3
