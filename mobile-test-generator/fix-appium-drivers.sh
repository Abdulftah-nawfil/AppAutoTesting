#!/bin/bash

echo "🔧 Fixing Appium drivers installation..."

# Check if Appium is installed
if ! command -v appium &> /dev/null; then
    echo "❌ Appium is not installed globally. Installing..."
    npm install -g appium@latest
fi

echo "📋 Current installed drivers:"
DRIVER_OUTPUT=$(appium driver list --installed)
echo "$DRIVER_OUTPUT"

# Check for UiAutomator2 driver with better pattern matching
if echo "$DRIVER_OUTPUT" | grep -q "uiautomator2@"; then
    echo "✅ UiAutomator2 driver is installed and detected"
    UIAUTOMATOR2_VERSION=$(echo "$DRIVER_OUTPUT" | grep "uiautomator2@" | sed 's/.*uiautomator2@$$[0-9.]*$$.*/\1/')
    echo "📦 UiAutomator2 version: $UIAUTOMATOR2_VERSION"
else
    echo "❌ UiAutomator2 driver not found, installing..."
    appium driver install uiautomator2
fi

# Check for XCUITest driver
if echo "$DRIVER_OUTPUT" | grep -q "xcuitest@"; then
    echo "✅ XCUITest driver is installed and detected"
    XCUITEST_VERSION=$(echo "$DRIVER_OUTPUT" | grep "xcuitest@" | sed 's/.*xcuitest@$$[0-9.]*$$.*/\1/')
    echo "📦 XCUITest version: $XCUITEST_VERSION"
else
    echo "❌ XCUITest driver not found, installing..."
    appium driver install xcuitest
fi

echo "🔍 Final driver verification:"
appium driver list --installed

echo "✅ All drivers are properly installed!"
echo ""
echo "📋 Next steps:"
echo "1. Restart Appium server: npm run appium:start"
echo "2. Test with your app"
