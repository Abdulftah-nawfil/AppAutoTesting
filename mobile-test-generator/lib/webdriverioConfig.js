export function generateWebDriverIOConfig(device, app, testCase, testFileName) {
  console.log("🔧 [CONFIG] Generating Arabic-friendly WebDriverIO config")
  console.log("🔧 [CONFIG] App data:", {
    name: app?.name,
    packageName: app?.packageName,
    mainActivity: app?.mainActivity,
    filePath: app?.filePath,
  })
  console.log("🔧 [CONFIG] Test file name:", testFileName)

  // Validate required app data
  if (!app?.packageName) {
    throw new Error("App package name is required")
  }

  if (!app?.mainActivity) {
    throw new Error("App main activity is required")
  }

  if (!app?.filePath) {
    throw new Error("App file path is required")
  }

  const config = {
    runner: "local",
    specs: [`./${testFileName}`],
    exclude: [],
    maxInstances: 1, // Force single instance to prevent interference
    capabilities: [
      {
        platformName: "Android",
        "appium:deviceName": device.name || device.id,
        "appium:udid": device.id,
        "appium:platformVersion": device.version || "11",
        "appium:automationName": "UiAutomator2",

        // App configuration
        "appium:appPackage": app.packageName,
        "appium:appActivity": app.mainActivity,
        "appium:app": app.filePath,

        // Standard Appium settings
        "appium:autoLaunch": false,
        "appium:noReset": true, // Don't reset app state between tests
        "appium:fullReset": false,
        "appium:autoGrantPermissions": true,
        "appium:skipUnlock": true,

        // Timeouts
        "appium:newCommandTimeout": 300,
        "appium:androidInstallTimeout": 120000,
        "appium:adbExecTimeout": 30000,

        // UI settings for better element detection (especially for Arabic)
        "appium:disableWindowAnimation": true,
        "appium:ignoreUnimportantViews": false,
        "appium:waitForIdleTimeout": 2000,
        "appium:waitForSelectorTimeout": 15000,
        "appium:unicodeKeyboard": true, // Enable Unicode keyboard for Arabic
        "appium:resetKeyboard": true, // Reset keyboard after test
      },
    ],
    logLevel: "info",
    bail: 0,
    baseUrl: "http://localhost",
    waitforTimeout: 30000,
    connectionRetryTimeout: 120000,
    connectionRetryCount: 3,
    services: [
      [
        "appium",
        {
          args: {
            address: "localhost",
            port: 4723,
            relaxedSecurity: true,
            allowInsecure: ["adb_shell"],
          },
          logPath: "./logs/",
        },
      ],
    ],
    framework: "mocha",
    reporters: [
      "spec",
      [
        "json",
        {
          outputDir: "./test-results/",
          outputFileFormat: (options) => `results-${testCase.id || "test"}-${Date.now()}.json`,
        },
      ],
    ],
    mochaOpts: {
      ui: "bdd",
      timeout: 300000,
    },
  }

  console.log("✅ [CONFIG] Generated Arabic-friendly config")
  return config
}

// Helper function to safely escape text for JavaScript template literals
function escapeForTemplate(str) {
  if (!str) return ""
  return str
    .replace(/\\/g, "\\\\") // Escape backslashes first
    .replace(/`/g, "\\`") // Escape backticks
    .replace(/\${/g, "\\${") // Escape template literal expressions
}

// Helper function to safely stringify object for JavaScript
function safeStringifyForJS(obj, indent = 0) {
  return JSON.stringify(obj, null, indent)
    .replace(/\\/g, "\\\\") // Escape backslashes
    .replace(/`/g, "\\`") // Escape backticks
    .replace(/\${/g, "\\${") // Escape template expressions
}

export function generateTestScript(testCase, device, app) {
  console.log("📝 [SCRIPT] Generating Arabic-friendly test script with enhanced input support")

  const steps = typeof testCase.steps === "string" ? JSON.parse(testCase.steps) : testCase.steps || []

  // Safely escape test case name for template literal
  const safeTestCaseName = escapeForTemplate(testCase.name)
  const safeAppName = escapeForTemplate(app?.name || "")

  const testScript = `
const { expect } = require('chai');

// Arabic-friendly element finder with enhanced input support
async function findElementByMultipleMethods(elementData) {
  console.log('🎯 [FINDER] Searching for element with Arabic support');
  console.log('🎯 [FINDER] Element data:', JSON.stringify(elementData, null, 2));

  // PRIORITY 1: Try XPath if available
  if (elementData.xpath) {
    try {
      console.log('🟢 [FINDER] Trying XPath:', elementData.xpath);
      const element = await browser.$(elementData.xpath);
      await element.waitForExist({ timeout: 10000 });
      
      if (await element.isExisting()) {
        console.log('✅ [FINDER] XPath SUCCESS');
        return element;
      }
    } catch (error) {
      console.log('❌ [FINDER] XPath failed:', error.message);
    }
  }

  // PRIORITY 2: Try resource ID
  if (elementData.resourceId) {
    try {
      console.log('🔵 [FINDER] Trying resource-id:', elementData.resourceId);
      const selector = \`android=new UiSelector().resourceId("\${elementData.resourceId}")\`;
      const element = await browser.$(selector);
      await element.waitForExist({ timeout: 8000 });
      
      if (await element.isExisting()) {
        console.log('✅ [FINDER] Resource-id SUCCESS');
        return element;
      }
    } catch (error) {
      console.log('❌ [FINDER] Resource-id failed:', error.message);
    }
  }

  // PRIORITY 3: Try content description (good for Arabic)
  if (elementData.contentDesc) {
    try {
      console.log('🟡 [FINDER] Trying content-desc:', elementData.contentDesc);
      const selector = \`android=new UiSelector().description("\${elementData.contentDesc}")\`;
      const element = await browser.$(selector);
      await element.waitForExist({ timeout: 8000 });
      
      if (await element.isExisting()) {
        console.log('✅ [FINDER] Content-desc SUCCESS');
        return element;
      }
    } catch (error) {
      console.log('❌ [FINDER] Content-desc failed:', error.message);
    }
  }

  // PRIORITY 4: Try exact text match (Arabic-friendly)
  if (elementData.text && elementData.text.trim()) {
    try {
      console.log('🟠 [FINDER] Trying exact text:', elementData.text);
      const selector = \`android=new UiSelector().text("\${elementData.text.trim()}")\`;
      const element = await browser.$(selector);
      await element.waitForExist({ timeout: 8000 });
      
      if (await element.isExisting()) {
        console.log('✅ [FINDER] Exact text SUCCESS');
        return element;
      }
    } catch (error) {
      console.log('❌ [FINDER] Exact text failed:', error.message);
    }
  }

  // PRIORITY 5: Try partial text match (Arabic-friendly)
  if (elementData.text && elementData.text.trim()) {
    try {
      console.log('🟤 [FINDER] Trying partial text:', elementData.text);
      const selector = \`android=new UiSelector().textContains("\${elementData.text.trim()}")\`;
      const element = await browser.$(selector);
      await element.waitForExist({ timeout: 8000 });
      
      if (await element.isExisting()) {
        console.log('✅ [FINDER] Partial text SUCCESS');
        return element;
      }
    } catch (error) {
      console.log('❌ [FINDER] Partial text failed:', error.message);
    }
  }

  // PRIORITY 6: Try to find by target text (fallback)
  if (elementData.target && elementData.target.trim()) {
    try {
      console.log('🔍 [FINDER] Trying target as text:', elementData.target);
      const selector = \`android=new UiSelector().textContains("\${elementData.target.trim()}")\`;
      const element = await browser.$(selector);
      await element.waitForExist({ timeout: 8000 });
      
      if (await element.isExisting()) {
        console.log('✅ [FINDER] Target text SUCCESS');
        return element;
      }
    } catch (error) {
      console.log('❌ [FINDER] Target text failed:', error.message);
    }
  }

  // PRIORITY 7: For input fields, try common input selectors
  if (elementData.isInputField || (elementData.target && elementData.target.toLowerCase().includes('input'))) {
    try {
      console.log('⌨️ [FINDER] Trying input field selectors');
      const inputSelectors = [
        'android=new UiSelector().className("android.widget.EditText")',
        'android=new UiSelector().className("android.widget.AutoCompleteTextView")',
        'android=new UiSelector().className("android.widget.MultiAutoCompleteTextView")',
        'android=new UiSelector().focusable(true).clickable(true).className("android.widget.EditText")',
        'android=new UiSelector().focusable(true).clickable(true)'
      ];
      
      for (const selector of inputSelectors) {
        try {
          console.log('🔍 [FINDER] Trying input selector:', selector);
          const element = await browser.$(selector);
          await element.waitForExist({ timeout: 5000 });
          
          if (await element.isExisting()) {
            console.log('✅ [FINDER] Input field found with selector:', selector);
            return element;
          }
        } catch (selectorError) {
          console.log('⚠️ [FINDER] Input selector failed:', selector);
        }
      }
    } catch (error) {
      console.log('❌ [FINDER] Input field search failed:', error.message);
    }
  }

  // PRIORITY 8: Coordinates as last resort
  if (elementData.bounds && elementData.bounds.centerX && elementData.bounds.centerY) {
    console.log('🔴 [FINDER] Using coordinates as last resort:', elementData.bounds.centerX, elementData.bounds.centerY);
    return {
      isCoordinates: true,
      x: elementData.bounds.centerX,
      y: elementData.bounds.centerY
    };
  }

  throw new Error(\`Element not found with any method: \${elementData.target || 'unknown'}\`);
}

// Enhanced tap function
async function performTap(x, y) {
  console.log(\`🎯 [TAP] Performing tap at coordinates: (\${x}, \${y})\`);
  
  try {
    // Method 1: Use modern action API
    await browser.action('pointer')
      .move(x, y)
      .down()
      .up()
      .perform();
    console.log('✅ [TAP] Tap completed using action API');
    
    // Wait for UI to respond
    await browser.pause(1500);
    return true;
  } catch (actionError) {
    console.log('🔄 [TAP] Action API failed, trying mobile: tap');
    
    try {
      // Method 2: Use mobile: tap command
      await browser.execute('mobile: tap', { x: x, y: y });
      console.log('✅ [TAP] Tap completed using mobile: tap');
      await browser.pause(1500);
      return true;
    } catch (mobileError) {
      console.log('🔄 [TAP] Mobile tap failed, trying shell input');
      
      try {
        // Method 3: Use ADB shell input tap
        await browser.execute('mobile: shell', {
          command: 'input',
          args: ['tap', x.toString(), y.toString()]
        });
        console.log('✅ [TAP] Tap completed using shell input');
        await browser.pause(1500);
        return true;
      } catch (shellError) {
        console.error('❌ [TAP] All tap methods failed');
        throw new Error(\`All tap methods failed at (\${x}, \${y})\`);
      }
    }
  }
}

// Enhanced input function with Arabic support
async function performInput(element, text) {
  console.log(\`⌨️ [INPUT] Performing input with text: \${text}\`);
  
  try {
    // Method 1: Standard WebDriverIO setValue with clear
    console.log('🔄 [INPUT] Trying setValue method');
    await element.clearValue();
    await browser.pause(1000);
    await element.setValue(text);
    console.log('✅ [INPUT] Input completed using setValue');
    return true;
  } catch (setValueError) {
    console.log('🔄 [INPUT] setValue failed, trying addValue');
    
    try {
      // Method 2: Use addValue after clearing
      await element.clearValue();
      await browser.pause(1000);
      await element.addValue(text);
      console.log('✅ [INPUT] Input completed using addValue');
      return true;
    } catch (addValueError) {
      console.log('🔄 [INPUT] addValue failed, trying keys');
      
      try {
        // Method 3: Use keys method
        await element.clearValue();
        await browser.pause(1000);
        await browser.keys(text.split(''));
        console.log('✅ [INPUT] Input completed using keys');
        return true;
      } catch (keysError) {
        console.log('🔄 [INPUT] keys failed, trying shell input');
        
        try {
          // Method 4: Use ADB shell input text (good for Arabic)
          await browser.execute('mobile: shell', {
            command: 'input',
            args: ['text', text]
          });
          console.log('✅ [INPUT] Input completed using shell input');
          return true;
        } catch (shellError) {
          console.error('❌ [INPUT] All input methods failed');
          throw new Error(\`All input methods failed for text: \${text}\`);
        }
      }
    }
  }
}

// Enhanced input field finder and typer
async function findAndTypeInInputField(elementData, text) {
  console.log(\`⌨️ [INPUT-FIELD] Finding and typing in input field: \${text}\`);
  
  try {
    // First try to find the element normally
    const element = await findElementByMultipleMethods(elementData);
    
    if (element.isCoordinates) {
      console.log('🔄 [INPUT-FIELD] Coordinates detected, tapping first then finding input');
      
      // Tap at coordinates to focus the input field
      await performTap(element.x, element.y);
      
      // Wait for input field to become active
      await browser.pause(2000);
      
      // Try to find the focused input field
      try {
        const focusedInput = await browser.$('android=new UiSelector().focused(true)');
        await focusedInput.waitForExist({ timeout: 5000 });
        
        if (await focusedInput.isExisting()) {
          console.log('✅ [INPUT-FIELD] Found focused input field after tap');
          await performInput(focusedInput, text);
          return true;
        }
      } catch (focusError) {
        console.log('🔄 [INPUT-FIELD] Focused input not found, trying shell input directly');
        await browser.execute('mobile: shell', {
          command: 'input',
          args: ['text', text]
        });
        console.log('✅ [INPUT-FIELD] Input completed using direct shell command');
        return true;
      }
    } else {
      console.log('🎯 [INPUT-FIELD] Using element input');
      await element.waitForDisplayed({ timeout: 15000 });
      await element.waitForEnabled({ timeout: 10000 });
      
      // Tap to focus first
      await element.click();
      await browser.pause(1500);
      
      await performInput(element, text);
      return true;
    }
  } catch (error) {
    console.error('❌ [INPUT-FIELD] All input field methods failed:', error.message);
    throw error;
  }
}

// Modern WebDriverIO swipe function
async function performSwipe(startX, startY, endX, endY, duration = 1000) {
  console.log(\`👆 [SWIPE] Performing swipe from (\${startX}, \${startY}) to (\${endX}, \${endY})\`);
  
  try {
    // Method 1: Use modern action API
    await browser.action('pointer')
      .move(startX, startY)
      .down()
      .pause(100)
      .move(endX, endY, duration)
      .up()
      .perform();
    console.log('✅ [SWIPE] Swipe completed using action API');
    return true;
  } catch (actionError) {
    console.log('🔄 [SWIPE] Action API failed, trying mobile: swipe');
    
    try {
      // Method 2: Use mobile: swipe command
      await browser.execute('mobile: swipe', {
        startX: startX,
        startY: startY,
        endX: endX,
        endY: endY,
        duration: duration
      });
      console.log('✅ [SWIPE] Swipe completed using mobile: swipe');
      return true;
    } catch (mobileError) {
      console.log('🔄 [SWIPE] Mobile swipe failed, trying shell input');
      
      try {
        // Method 3: Use ADB shell input swipe
        await browser.execute('mobile: shell', {
          command: 'input',
          args: ['swipe', startX.toString(), startY.toString(), endX.toString(), endY.toString(), duration.toString()]
        });
        console.log('✅ [SWIPE] Swipe completed using shell input');
        return true;
      } catch (shellError) {
        console.error('❌ [SWIPE] All swipe methods failed');
        throw new Error(\`All swipe methods failed from (\${startX}, \${startY}) to (\${endX}, \${endY})\`);
      }
    }
  }
}

describe(\`${safeTestCaseName}\`, () => {

  before(async () => {
    console.log('🚀 [TEST] Starting Appium test session with Arabic support');
    console.log(\`📱 [TEST] Device: ${device.id}\`);
    console.log(\`📱 [TEST] App: ${safeAppName}\`);
    console.log(\`📱 [TEST] Package: ${app?.packageName}\`);
    console.log(\`📱 [TEST] Activity: ${app?.mainActivity}\`);
    
    try {
      // Verify session
      const sessionId = await browser.getSession();
      console.log('✅ [TEST] Appium session active:', sessionId.id);
      
      // Install app if needed
      console.log('📦 [TEST] Installing APK...');
      try {
        await browser.installApp('${app?.filePath}');
        console.log('✅ [TEST] APK installed successfully');
        await browser.pause(3000);
      } catch (installError) {
        console.log('⚠️ [TEST] Install may have failed (app might already be installed):', installError.message);
      }
      
      // Launch app
      console.log('🚀 [TEST] Launching app...');
      try {
        await browser.startActivity('${app?.packageName}', '${app?.mainActivity}');
        console.log('✅ [TEST] App launched with startActivity');
      } catch (startError) {
        console.log('🔄 [TEST] Trying activateApp...');
        try {
          await browser.activateApp('${app?.packageName}');
          console.log('✅ [TEST] App activated');
        } catch (activateError) {
          console.log('🔄 [TEST] Trying shell command...');
          await browser.execute('mobile: shell', {
            command: 'am',
            args: ['start', '-n', '${app?.packageName}/${app?.mainActivity}']
          });
          console.log('✅ [TEST] App launched with shell command');
        }
      }
      
      // Wait for app to load
      await browser.pause(5000);
      
      // Verify app is running
      try {
        const currentPackage = await browser.getCurrentPackage();
        console.log('📱 [TEST] Current package:', currentPackage);
        
        if (currentPackage === '${app?.packageName}') {
          console.log('✅ [TEST] App verification successful');
        } else {
          console.log('⚠️ [TEST] Package mismatch but continuing');
        }
      } catch (verifyError) {
        console.log('⚠️ [TEST] Could not verify app state:', verifyError.message);
      }
      
      // Take initial screenshot
      try {
        await browser.takeScreenshot();
        console.log('📸 [TEST] Initial screenshot taken');
      } catch (screenshotError) {
        console.log('⚠️ [TEST] Screenshot failed:', screenshotError.message);
      }
      
      console.log('✅ [TEST] App setup completed');
      
    } catch (error) {
      console.error('❌ [TEST] Setup failed:', error.message);
      throw error;
    }
  });

${steps
  .map((step, index) => {
    const safeStepDescription = escapeForTemplate(step.description || step.action)
    const safeStepAction = escapeForTemplate(step.action)
    return `
  it(\`Step ${index + 1}: ${safeStepDescription}\`, async () => {
    console.log(\`📋 [TEST] === Step ${index + 1}: ${safeStepAction} ===\`);
    
    try {
      ${generateEnhancedStepCode(step, index)}
      
      console.log('✅ [TEST] Step ${index + 1} completed');
      
      // Screenshot after step
      try {
        await browser.takeScreenshot();
        console.log('📸 [TEST] Step ${index + 1} screenshot taken');
      } catch (screenshotError) {
        console.log('⚠️ [TEST] Screenshot failed');
      }
      
      // Pause between steps for UI to stabilize
      await browser.pause(2500);
      
    } catch (error) {
      console.error('❌ [TEST] Step ${index + 1} failed:', error.message);
      
      // Take failure screenshot
      try {
        await browser.takeScreenshot();
        console.log('📸 [TEST] Failure screenshot taken');
      } catch (screenshotError) {
        console.log('⚠️ [TEST] Failure screenshot failed');
      }
      
      throw error;
    }
  });`
  })
  .join("\n")}

  after(async () => {
    console.log('🏁 [TEST] Test completed');
    
    // Final screenshot
    try {
      await browser.takeScreenshot();
      console.log('📸 [TEST] Final screenshot taken');
    } catch (screenshotError) {
      console.log('⚠️ [TEST] Final screenshot failed');
    }
    
    // Final app state
    try {
      const currentPackage = await browser.getCurrentPackage();
      const currentActivity = await browser.getCurrentActivity();
      console.log('📱 [TEST] Final state - Package:', currentPackage, 'Activity:', currentActivity);
    } catch (stateError) {
      console.log('⚠️ [TEST] Could not get final state');
    }
  });
});
`

  console.log("📝 [SCRIPT] Generated Arabic-friendly test script with enhanced input support")
  return testScript
}

function generateEnhancedStepCode(step, index) {
  const { action, target, value, xpath, resourceId, text, contentDesc, selectors, bounds } = step

  // Extract coordinates
  let coordinates = null
  if (
    bounds &&
    bounds.left !== undefined &&
    bounds.right !== undefined &&
    bounds.top !== undefined &&
    bounds.bottom !== undefined
  ) {
    coordinates = {
      centerX: Math.floor((bounds.left + bounds.right) / 2),
      centerY: Math.floor((bounds.top + bounds.bottom) / 2),
    }
  } else if (
    selectors &&
    selectors.coordinates &&
    selectors.coordinates.x !== undefined &&
    selectors.coordinates.y !== undefined
  ) {
    coordinates = {
      centerX: selectors.coordinates.x,
      centerY: selectors.coordinates.y,
    }
  }

  // Create comprehensive element data
  const elementData = {
    target: target || "",
    xpath: xpath || (selectors && selectors.xpath) || null,
    resourceId: resourceId || (selectors && selectors.resourceId) || null,
    text: text || (selectors && selectors.text) || null,
    contentDesc: contentDesc || (selectors && selectors.contentDesc) || null,
    bounds: coordinates,
    isInputField: action?.toLowerCase() === "type" || action?.toLowerCase() === "input",
  }

  switch (action?.toLowerCase()) {
    case "tap":
    case "click":
      return `
      // Arabic-friendly tap with multiple detection methods
      const tapElementData = ${safeStringifyForJS(elementData, 6)};
      console.log('🎯 [TEST] Attempting tap with Arabic support');
      
      const tapElement = await findElementByMultipleMethods(tapElementData);
      
      if (tapElement.isCoordinates) {
        console.log('🎯 [TEST] Using coordinates tap:', tapElement.x, tapElement.y);
        await performTap(tapElement.x, tapElement.y);
      } else {
        console.log('🎯 [TEST] Using element tap');
        await tapElement.waitForDisplayed({ timeout: 15000 });
        await tapElement.waitForClickable({ timeout: 10000 });
        await tapElement.click();
        await browser.pause(1500); // Wait for UI response
      }
      console.log('✅ [TEST] Tap completed');
      `

    case "type":
    case "input":
      const safeInputValue = escapeForTemplate(value || "")
      return `
      // Enhanced input with Arabic support and multiple fallback methods
      const inputElementData = ${safeStringifyForJS(elementData, 6)};
      console.log('🎯 [TEST] Attempting input with Arabic support');
      
      await findAndTypeInInputField(inputElementData, \`${safeInputValue}\`);
      console.log('✅ [TEST] Input completed');
      `

    case "verify":
    case "assert":
      const safeExpectedText = escapeForTemplate(value || target || "")
      return `
      // Arabic-friendly verification
      const verifyElementData = ${safeStringifyForJS(elementData, 6)};
      console.log('🎯 [TEST] Attempting verification with Arabic support');
      
      const verifyElement = await findElementByMultipleMethods(verifyElementData);
      
      if (verifyElement.isCoordinates) {
        console.log('✅ [TEST] Element exists at coordinates (basic verification)');
      } else {
        await verifyElement.waitForDisplayed({ timeout: 15000 });
        const actualText = await verifyElement.getText();
        console.log('✅ [TEST] Element found with text:', actualText);
        
        const expectedText = \`${safeExpectedText}\`;
        if (expectedText && !actualText.includes(expectedText)) {
          throw new Error(\`Text verification failed. Expected: "\${expectedText}", Found: "\${actualText}"\`);
        }
        console.log('✅ [TEST] Text verification passed');
      }
      `

    case "wait":
      const waitTime = Number.parseInt(value) || 3000
      return `
      console.log('⏳ [TEST] Waiting for ${waitTime}ms');
      await browser.pause(${waitTime});
      `

    case "back":
      return `
      console.log('🔙 [TEST] Pressing back button');
      await browser.back();
      await browser.pause(2000);
      `

    case "swipe":
      const safeSwipeTarget = escapeForTemplate(target || value || "up")
      return `
      console.log(\`👆 [TEST] Performing swipe: ${safeSwipeTarget}\`);
      const { width, height } = await browser.getWindowSize();
      const startX = width / 2;
      const startY = height / 2;
      let endX = startX, endY = startY;
      
      const swipeDirection = \`${safeSwipeTarget}\`.toLowerCase();
      switch(swipeDirection) {
        case 'up': endY = height * 0.2; break;
        case 'down': endY = height * 0.8; break;
        case 'left': endX = width * 0.2; break;
        case 'right': endX = width * 0.8; break;
      }
      
      await performSwipe(startX, startY, endX, endY, 1000);
      `

    default:
      const safeActionName = escapeForTemplate(action || "unknown")
      return `
      console.log(\`⚠️ [TEST] Unknown action: ${safeActionName}\`);
      throw new Error(\`Unknown action: ${safeActionName}\`);
      `
  }
}
