#!/bin/bash

echo "🔧 Setting up UIAutomatorViewer for mobile testing..."

# Check if ADB is available
if ! command -v adb &> /dev/null; then
    echo "❌ ADB not found. Please install Android SDK and add to PATH"
    exit 1
fi

echo "✅ ADB found: $(which adb)"

# Check for connected devices
echo "📱 Checking connected devices..."
adb devices -l

# Check if UIAutomatorViewer is available
if [ -n "$ANDROID_HOME" ]; then
    UIAUTOMATOR_PATH=$(find $ANDROID_HOME -name "uiautomatorviewer*" 2>/dev/null | head -1)
    
    if [ -z "$UIAUTOMATOR_PATH" ]; then
        echo "⚠️ UIAutomatorViewer not found in Android SDK"
        echo "💡 You can still use the web-based viewer in the App Inspector"
    else
        echo "✅ UIAutomatorViewer found: $UIAUTOMATOR_PATH"
    fi
else
    echo "⚠️ ANDROID_HOME not set"
    echo "💡 You can still use the web-based viewer in the App Inspector"
fi

# Create screenshots directory
mkdir -p public/screenshots
mkdir -p public/ui-dumps

echo "📁 Created directories for screenshots and UI dumps"

# Test ADB connection
echo "🔍 Testing ADB connection..."
DEVICES_OUTPUT=$(adb devices | grep -v "List of devices" | grep -E "device|emulator" | grep -v "offline")

if [ -z "$DEVICES_OUTPUT" ]; then
    echo "❌ No devices connected. Please connect a device or start an emulator"
    exit 1
fi

echo "✅ Found connected device(s):"
echo "$DEVICES_OUTPUT"

# Get first device ID (properly parsed)
DEVICE_ID=$(echo "$DEVICES_OUTPUT" | head -1 | awk '{print $1}')
echo "📱 Testing with device: $DEVICE_ID"

# Test screenshot
echo "📸 Testing screenshot capture..."
SCREENSHOT_CMD="adb -s $DEVICE_ID exec-out screencap -p > public/screenshots/test.png"
if eval $SCREENSHOT_CMD; then
    if [ -f "public/screenshots/test.png" ] && [ -s "public/screenshots/test.png" ]; then
        echo "✅ Screenshot test successful"
        rm public/screenshots/test.png
    else
        echo "❌ Screenshot test failed - empty file"
    fi
else
    echo "❌ Screenshot test failed - command error"
fi

# Test UI dump
echo "🔍 Testing UI dump..."
UI_DUMP_CMD1="adb -s $DEVICE_ID shell uiautomator dump /sdcard/ui_dump_test.xml"
UI_DUMP_CMD2="adb -s $DEVICE_ID pull /sdcard/ui_dump_test.xml public/ui-dumps/test.xml"
UI_DUMP_CMD3="adb -s $DEVICE_ID shell rm /sdcard/ui_dump_test.xml"

if eval $UI_DUMP_CMD1 && eval $UI_DUMP_CMD2; then
    if [ -f "public/ui-dumps/test.xml" ] && [ -s "public/ui-dumps/test.xml" ]; then
        echo "✅ UI dump test successful"
        rm public/ui-dumps/test.xml
        eval $UI_DUMP_CMD3 2>/dev/null
    else
        echo "❌ UI dump test failed - empty file"
    fi
else
    echo "❌ UI dump test failed - command error"
fi

# Install required npm packages for XML parsing
echo "📦 Installing required packages..."
npm install xml2js

echo ""
echo "🎯 UIAutomatorViewer setup complete!"
echo ""
echo "📋 Device Information:"
echo "Device ID: $DEVICE_ID"
echo "Status: Ready for testing"
echo ""
echo "📋 Next steps:"
echo "1. Start Appium server: npm run appium:start"
echo "2. Start your app: npm run dev"
echo "3. Go to 'App Inspector' tab"
echo "4. Click 'Show UIAutomatorViewer'"
echo "5. Interact with your device screen"
echo ""
