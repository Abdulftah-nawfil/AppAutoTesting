#!/bin/bash

echo "🚀 Setting up Appium with required drivers..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

echo "📦 Installing Appium globally..."
npm install -g appium@latest

echo "🔧 Installing UiAutomator2 driver for Android..."
appium driver install uiautomator2

echo "🍎 Installing XCUITest driver for iOS..."
appium driver install xcuitest

echo "📱 Installing Espresso driver for Android (alternative)..."
appium driver install espresso

echo "🔍 Listing installed drivers..."
appium driver list --installed

echo "🔧 Installing Appium Doctor for diagnostics..."
npm install -g appium-doctor

echo "🏥 Running Appium Doctor to check setup..."
appium-doctor --android

echo "✅ Appium setup complete!"
echo ""
echo "📋 Next steps:"
echo "1. Start Appium server: npm run appium:start"
echo "2. Connect Android device or start emulator"
echo "3. Run tests from the UI"
echo ""
echo "🔧 Troubleshooting:"
echo "- Run 'appium driver list --installed' to verify drivers"
echo "- Run 'appium-doctor --android' to check Android setup"
echo "- Run 'adb devices' to verify device connection"
