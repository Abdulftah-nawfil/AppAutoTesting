#!/bin/bash

echo "🧪 Testing complete Appium setup..."

# 1. Check Appium installation
echo "1️⃣ Checking Appium installation..."
if command -v appium &> /dev/null; then
    echo "✅ Appium is installed: $(appium --version)"
else
    echo "❌ Appium not found. Installing..."
    npm install -g appium@latest
fi

# 2. Check drivers
echo "2️⃣ Checking drivers..."
DRIVERS=$(appium driver list --installed)
echo "$DRIVERS"

if echo "$DRIVERS" | grep -q "uiautomator2@"; then
    echo "✅ UiAutomator2 driver is installed"
else
    echo "❌ UiAutomator2 driver missing"
    exit 1
fi

# 3. Check ADB
echo "3️⃣ Checking ADB..."
if command -v adb &> /dev/null; then
    echo "✅ ADB is available: $(adb --version | head -1)"
    echo "📱 Connected devices:"
    adb devices
else
    echo "❌ ADB not found"
    exit 1
fi

# 4. Check if Appium server is running
echo "4️⃣ Checking Appium server..."
if curl -s http://localhost:4723/status > /dev/null; then
    echo "✅ Appium server is running"
else
    echo "⚠️ Appium server is not running"
    echo "💡 Start it with: npm run appium:start"
fi

echo ""
echo "🎯 Setup verification complete!"
echo "📋 To run tests:"
echo "1. Start Appium: npm run appium:start"
echo "2. Connect device or start emulator"
echo "3. Upload APK and create test cases"
echo "4. Run tests and get real results!"
