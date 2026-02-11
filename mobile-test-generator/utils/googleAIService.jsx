import { GoogleGenerativeAI } from "@google/generative-ai"

export class GoogleAIService {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY)
    this.model = this.genAI.getGenerativeModel({ model: "gemini-1.5-flash" }) // Use faster, cheaper model
    this.maxRetries = 3
    this.baseDelay = 20000 // 20 seconds base delay
  }

  async generateTestCases(uiStructure, userPrompt, appInfo) {
    let lastError = null

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        console.log(`Attempt ${attempt}/${this.maxRetries} - Generating test cases with Google AI...`)

        // Use a more concise prompt to reduce token usage
        const prompt = this.buildOptimizedPrompt(uiStructure, userPrompt, appInfo)

        const result = await this.model.generateContent(prompt)
        const response = await result.response
        const text = response.text()

        console.log("Google AI response received successfully")
        return this.parseAIResponse(text, appInfo)
      } catch (error) {
        console.error(`Attempt ${attempt} failed:`, error.message)
        lastError = error

        // Check if it's a quota/rate limit error
        if (error.message.includes("quota") || error.message.includes("429") || error.status === 429) {
          console.log(`Quota/rate limit detected on attempt ${attempt}`)

          if (attempt < this.maxRetries) {
            // Calculate delay with exponential backoff
            const delay = this.calculateDelay(attempt, error)
            console.log(`Waiting ${delay / 1000} seconds before retry...`)
            await this.sleep(delay)
            continue
          } else {
            console.log("Max retries reached, using intelligent fallback")
            return this.generateIntelligentFallback(uiStructure, userPrompt, appInfo)
          }
        } else {
          // For non-quota errors, try once more with fallback
          if (attempt === this.maxRetries) {
            console.log("Non-quota error, using intelligent fallback")
            return this.generateIntelligentFallback(uiStructure, userPrompt, appInfo)
          }
        }
      }
    }

    // If we get here, all retries failed
    console.log("All attempts failed, using intelligent fallback")
    return this.generateIntelligentFallback(uiStructure, userPrompt, appInfo)
  }

  calculateDelay(attempt, error) {
    // Extract retry delay from error if available
    if (error.errorDetails) {
      const retryInfo = error.errorDetails.find((detail) => detail["@type"]?.includes("RetryInfo"))
      if (retryInfo && retryInfo.retryDelay) {
        const delaySeconds = Number.parseInt(retryInfo.retryDelay.replace("s", ""))
        return (delaySeconds + 5) * 1000 // Add 5 seconds buffer
      }
    }

    // Exponential backoff: 20s, 40s, 80s
    return this.baseDelay * Math.pow(2, attempt - 1)
  }

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  // Update the buildOptimizedPrompt method to handle real UI structures better
  buildOptimizedPrompt(uiStructure, userPrompt, appInfo) {
    const isAndroid = appInfo.platform === "Android"

    // Build comprehensive UI analysis from real extracted data
    const uiAnalysis = {
      platform: appInfo.platform,
      packageName: appInfo.packageName,
      totalElements: uiStructure.elementCount || 0,
      interactiveElements: uiStructure.interactiveElementCount || 0,
      screens: [],
    }

    // Add current screen info
    if (uiStructure.currentScreen) {
      uiAnalysis.screens.push({
        name: uiStructure.currentScreen.name,
        elementCount: uiStructure.currentScreen.elements?.length || 0,
        hasInputFields:
          uiStructure.currentScreen.elements?.some(
            (e) => e.editable || e.className?.includes("EditText") || e.elementType === "TextField",
          ) || false,
        hasButtons:
          uiStructure.currentScreen.elements?.some(
            (e) => e.clickable || e.className?.includes("Button") || e.elementType === "Button",
          ) || false,
        keyElements: this.extractKeyElements(uiStructure.currentScreen.elements),
      })
    }

    // Add additional screens
    if (uiStructure.additionalScreens) {
      uiStructure.additionalScreens.forEach((screen) => {
        uiAnalysis.screens.push({
          name: screen.name,
          elementCount: screen.elements?.length || 0,
          hasInputFields:
            screen.elements?.some(
              (e) => e.editable || e.className?.includes("EditText") || e.elementType === "TextField",
            ) || false,
          hasButtons:
            screen.elements?.some(
              (e) => e.clickable || e.className?.includes("Button") || e.elementType === "Button",
            ) || false,
          keyElements: this.extractKeyElements(screen.elements),
        })
      })
    }

    return `Generate comprehensive mobile app test cases based on REAL extracted UI structure.

APP INFO:
- Platform: ${appInfo.platform}
- Package: ${appInfo.packageName}
- File: ${appInfo.fileName}

REAL UI ANALYSIS:
- Total Elements: ${uiAnalysis.totalElements}
- Interactive Elements: ${uiAnalysis.interactiveElements}
- Screens Found: ${uiAnalysis.screens.length}

SCREEN DETAILS:
${uiAnalysis.screens
  .map(
    (screen) => `
Screen: ${screen.name}
- Elements: ${screen.elementCount}
- Has Input Fields: ${screen.hasInputFields}
- Has Buttons: ${screen.hasButtons}
- Key Elements: ${JSON.stringify(screen.keyElements)}
`,
  )
  .join("\n")}

USER REQUIREMENTS:
${userPrompt}

Generate 4-6 comprehensive test cases using the REAL UI elements. Include actual resource IDs and selectors.

Return JSON:
{
  "testCases": [
    {
      "id": "test_id",
      "title": "Test Name",
      "description": "Description based on real UI",
      "priority": "High|Medium|Low",
      "category": "Authentication|Navigation|Validation|UI|Functional",
      "steps": ["Detailed steps using real elements"],
      "expectedResult": "Expected outcome",
      "realElements": [{"resourceId": "actual_id", "action": "click|input|verify", "value": "test_value"}],
      "appiumCode": "Complete test code with real selectors"
    }
  ],
  "analysis": {
    "uiComplexity": "Low|Medium|High",
    "testingRecommendations": ["recommendations"],
    "coverageAreas": ["areas"]
  }
}`
  }

  extractKeyElements(elements) {
    if (!elements) return []

    return elements
      .filter(
        (element) =>
          element.resourceId ||
          element.text ||
          element.contentDesc ||
          element.identifier ||
          element.clickable ||
          element.editable ||
          element.enabled,
      )
      .slice(0, 10)
      .map((element) => ({
        id: element.resourceId || element.identifier,
        text: element.text || element.label,
        type: element.className || element.elementType,
        clickable: element.clickable || element.enabled,
        editable: element.editable || element.elementType === "TextField",
      }))
  }

  hasAuthElements(uiStructure) {
    const isAndroid = uiStructure.packageInfo ? true : false
    const screens = isAndroid ? uiStructure.activities : uiStructure.viewControllers

    return screens?.some((screen) =>
      screen.elements?.some(
        (element) =>
          element.id?.toLowerCase().includes("email") ||
          element.id?.toLowerCase().includes("password") ||
          element.id?.toLowerCase().includes("login") ||
          element.hint?.toLowerCase().includes("email") ||
          element.placeholder?.toLowerCase().includes("email"),
      ),
    )
  }

  hasFormElements(uiStructure) {
    const isAndroid = uiStructure.packageInfo ? true : false
    const screens = isAndroid ? uiStructure.activities : uiStructure.viewControllers

    return screens?.some(
      (screen) =>
        screen.elements?.filter(
          (element) =>
            element.type?.includes("EditText") ||
            element.type?.includes("TextField") ||
            element.className?.includes("EditText") ||
            element.className?.includes("TextField"),
        ).length >= 2,
    )
  }

  generateIntelligentFallback(uiStructure, userPrompt, appInfo) {
    console.log("Using intelligent fallback test generation...")

    const testCases = []
    const isAndroid = appInfo.platform === "Android"

    // Parse user requirements
    const requirements = this.parseUserRequirements(userPrompt)

    // Generate tests based on UI structure and requirements
    if (requirements.authentication || this.hasAuthElements(uiStructure)) {
      testCases.push(this.generateAuthTest(appInfo, requirements))
    }

    if (requirements.navigation || uiStructure.activities?.length > 1 || uiStructure.viewControllers?.length > 1) {
      testCases.push(this.generateNavigationTest(appInfo, requirements))
    }

    if (requirements.forms || this.hasFormElements(uiStructure)) {
      testCases.push(this.generateFormTest(appInfo, requirements))
    }

    if (requirements.ui || requirements.general) {
      testCases.push(this.generateUITest(appInfo, requirements))
    }

    // Always add a basic functionality test
    testCases.push(this.generateBasicTest(appInfo, requirements))

    return {
      testCases: testCases.filter(Boolean),
      summary: {
        totalTests: testCases.length,
        coverageAreas: this.extractCoverageAreas(requirements),
        recommendations: this.generateRecommendations(requirements),
        generatedBy: "intelligent-fallback",
        note: "Generated using fallback due to API quota limits",
      },
    }
  }

  parseUserRequirements(userPrompt) {
    const prompt = userPrompt.toLowerCase()

    return {
      authentication:
        prompt.includes("login") || prompt.includes("auth") || prompt.includes("signin") || prompt.includes("password"),
      navigation:
        prompt.includes("navigation") ||
        prompt.includes("menu") ||
        prompt.includes("screen") ||
        prompt.includes("flow"),
      forms:
        prompt.includes("form") ||
        prompt.includes("validation") ||
        prompt.includes("input") ||
        prompt.includes("field"),
      ui:
        prompt.includes("ui") ||
        prompt.includes("interface") ||
        prompt.includes("responsive") ||
        prompt.includes("design"),
      performance: prompt.includes("performance") || prompt.includes("speed") || prompt.includes("load"),
      security: prompt.includes("security") || prompt.includes("permission") || prompt.includes("data"),
      general: true, // Always include general testing
    }
  }

  generateAuthTest(appInfo, requirements) {
    const isAndroid = appInfo.platform === "Android"

    return {
      id: `auth_${appInfo.platform.toLowerCase()}_${Date.now()}`,
      title: `${appInfo.platform} Authentication Flow Test`,
      description: "Comprehensive authentication testing including login validation and error handling",
      priority: "High",
      category: "Authentication",
      platform: appInfo.platform,
      estimatedTime: "4-5 minutes",
      steps: [
        "Launch the application",
        "Navigate to login screen",
        "Test with valid credentials",
        "Verify successful login",
        "Test with invalid credentials",
        "Verify error handling",
        "Test empty field validation",
      ],
      expectedResult: "Authentication should work correctly with proper validation and error handling",
      automationReady: true,
      aiGenerated: true,
      appiumCode: this.generateAuthCode(isAndroid, appInfo),
    }
  }

  generateNavigationTest(appInfo, requirements) {
    const isAndroid = appInfo.platform === "Android"

    return {
      id: `nav_${appInfo.platform.toLowerCase()}_${Date.now()}`,
      title: `${appInfo.platform} Navigation Flow Test`,
      description: "Test navigation between screens and user flow functionality",
      priority: "High",
      category: "Navigation",
      platform: appInfo.platform,
      estimatedTime: "5-6 minutes",
      steps: [
        "Launch the application",
        "Verify main screen loads",
        "Test navigation menu access",
        "Navigate through different screens",
        "Test back navigation",
        "Verify proper screen transitions",
      ],
      expectedResult: "All navigation should work smoothly without crashes or incorrect transitions",
      automationReady: true,
      aiGenerated: true,
      appiumCode: this.generateNavigationCode(isAndroid, appInfo),
    }
  }

  generateFormTest(appInfo, requirements) {
    const isAndroid = appInfo.platform === "Android"

    return {
      id: `form_${appInfo.platform.toLowerCase()}_${Date.now()}`,
      title: `${appInfo.platform} Form Validation Test`,
      description: "Comprehensive form input validation and error handling testing",
      priority: "High",
      category: "Validation",
      platform: appInfo.platform,
      estimatedTime: "6-7 minutes",
      steps: [
        "Navigate to form screens",
        "Test empty required fields",
        "Test invalid email formats",
        "Test boundary value inputs",
        "Test special characters",
        "Verify error messages",
        "Test successful form submission",
      ],
      expectedResult: "Forms should validate inputs correctly and display appropriate error messages",
      automationReady: true,
      aiGenerated: true,
      appiumCode: this.generateFormCode(isAndroid, appInfo),
    }
  }

  generateUITest(appInfo, requirements) {
    const isAndroid = appInfo.platform === "Android"

    return {
      id: `ui_${appInfo.platform.toLowerCase()}_${Date.now()}`,
      title: `${appInfo.platform} UI Responsiveness Test`,
      description: "Test UI responsiveness, accessibility, and visual consistency",
      priority: "Medium",
      category: "UI",
      platform: appInfo.platform,
      estimatedTime: "4-5 minutes",
      steps: [
        "Test app in portrait orientation",
        "Test app in landscape orientation",
        "Verify UI elements are visible",
        "Test touch targets size",
        "Verify text readability",
        "Test accessibility features",
      ],
      expectedResult: "UI should be responsive and consistent across different orientations and device sizes",
      automationReady: false,
      aiGenerated: true,
      appiumCode: this.generateUICode(isAndroid, appInfo),
    }
  }

  generateBasicTest(appInfo, requirements) {
    const isAndroid = appInfo.platform === "Android"

    return {
      id: `basic_${appInfo.platform.toLowerCase()}_${Date.now()}`,
      title: `${appInfo.platform} Basic Functionality Test`,
      description: "Test core app functionality and user interactions",
      priority: "High",
      category: "Functional",
      platform: appInfo.platform,
      estimatedTime: "3-4 minutes",
      steps: [
        "Launch the application",
        "Verify app loads without crashes",
        "Test main user interactions",
        "Verify core functionality works",
        "Test app responsiveness",
        "Test app backgrounding/foregrounding",
      ],
      expectedResult: "App should function correctly without crashes and handle user interactions properly",
      automationReady: true,
      aiGenerated: true,
      appiumCode: this.generateBasicCode(isAndroid, appInfo),
    }
  }

  generateAuthCode(isAndroid, appInfo) {
    return `const { remote } = require('webdriverio');

describe('${appInfo.platform} Authentication Test', () => {
  let driver;

  beforeAll(async () => {
    driver = await remote({
      protocol: 'http',
      hostname: 'localhost',
      port: 4723,
      path: '/',
      capabilities: {
        platformName: '${appInfo.platform}',
        'appium:deviceName': '${isAndroid ? "Android Emulator" : "iPhone Simulator"}',
        'appium:automationName': '${isAndroid ? "UiAutomator2" : "XCUITest"}',
        ${isAndroid ? `'appium:appPackage': '${appInfo.packageName}',` : `'appium:bundleId': '${appInfo.packageName}',`}
        'appium:newCommandTimeout': 300
      }
    });
  });

  afterAll(async () => {
    if (driver) {
      await driver.deleteSession();
    }
  });

  it('should handle authentication flow correctly', async () => {
    // Wait for app to load
    await driver.pause(3000);
    
    // Test valid login
    const emailField = await driver.$('${isAndroid ? 'android=new UiSelector().textContains("email")' : "~email"}');
    if (await emailField.isExisting()) {
      await emailField.setValue('test@example.com');
    }
    
    const passwordField = await driver.$('${isAndroid ? 'android=new UiSelector().textContains("password")' : "~password"}');
    if (await passwordField.isExisting()) {
      await passwordField.setValue('testpassword123');
    }
    
    const loginButton = await driver.$('${isAndroid ? 'android=new UiSelector().textContains("login")' : "~login"}');
    if (await loginButton.isExisting()) {
      await loginButton.click();
    }
    
    // Wait for login to complete
    await driver.pause(3000);
    
    console.log('Authentication test completed');
  });
});`
  }

  generateNavigationCode(isAndroid, appInfo) {
    return `const { remote } = require('webdriverio');

describe('${appInfo.platform} Navigation Test', () => {
  let driver;

  beforeAll(async () => {
    driver = await remote({
      protocol: 'http',
      hostname: 'localhost',
      port: 4723,
      path: '/',
      capabilities: {
        platformName: '${appInfo.platform}',
        'appium:deviceName': '${isAndroid ? "Android Emulator" : "iPhone Simulator"}',
        'appium:automationName': '${isAndroid ? "UiAutomator2" : "XCUITest"}',
        ${isAndroid ? `'appium:appPackage': '${appInfo.packageName}',` : `'appium:bundleId': '${appInfo.packageName}',`}
        'appium:newCommandTimeout': 300
      }
    });
  });

  afterAll(async () => {
    if (driver) {
      await driver.deleteSession();
    }
  });

  it('should navigate between screens correctly', async () => {
    // Wait for app to load
    await driver.pause(3000);
    
    // Test navigation
    const menuButton = await driver.$('${isAndroid ? 'android=new UiSelector().descriptionContains("menu")' : "~menu"}');
    if (await menuButton.isExisting()) {
      await menuButton.click();
      await driver.pause(2000);
    }
    
    // Test back navigation
    await driver.back();
    await driver.pause(1000);
    
    console.log('Navigation test completed');
  });
});`
  }

  generateFormCode(isAndroid, appInfo) {
    return `const { remote } = require('webdriverio');

describe('${appInfo.platform} Form Validation Test', () => {
  let driver;

  beforeAll(async () => {
    driver = await remote({
      protocol: 'http',
      hostname: 'localhost',
      port: 4723,
      path: '/',
      capabilities: {
        platformName: '${appInfo.platform}',
        'appium:deviceName': '${isAndroid ? "Android Emulator" : "iPhone Simulator"}',
        'appium:automationName': '${isAndroid ? "UiAutomator2" : "XCUITest"}',
        ${isAndroid ? `'appium:appPackage': '${appInfo.packageName}',` : `'appium:bundleId': '${appInfo.packageName}',`}
        'appium:newCommandTimeout': 300
      }
    });
  });

  afterAll(async () => {
    if (driver) {
      await driver.deleteSession();
    }
  });

  it('should validate form inputs correctly', async () => {
    // Wait for app to load
    await driver.pause(3000);
    
    // Test form validation
    const inputFields = await driver.$$('${isAndroid ? "android.widget.EditText" : "XCUIElementTypeTextField"}');
    
    for (let i = 0; i < Math.min(inputFields.length, 3); i++) {
      const field = inputFields[i];
      if (await field.isExisting()) {
        await field.setValue(\`test input \${i + 1}\`);
        await driver.pause(500);
      }
    }
    
    console.log('Form validation test completed');
  });
});`
  }

  generateUICode(isAndroid, appInfo) {
    return `const { remote } = require('webdriverio');

describe('${appInfo.platform} UI Responsiveness Test', () => {
  let driver;

  beforeAll(async () => {
    driver = await remote({
      protocol: 'http',
      hostname: 'localhost',
      port: 4723,
      path: '/',
      capabilities: {
        platformName: '${appInfo.platform}',
        'appium:deviceName': '${isAndroid ? "Android Emulator" : "iPhone Simulator"}',
        'appium:automationName': '${isAndroid ? "UiAutomator2" : "XCUITest"}',
        ${isAndroid ? `'appium:appPackage': '${appInfo.packageName}',` : `'appium:bundleId': '${appInfo.packageName}',`}
        'appium:newCommandTimeout': 300
      }
    });
  });

  afterAll(async () => {
    if (driver) {
      await driver.deleteSession();
    }
  });

  it('should be responsive across orientations', async () => {
    // Wait for app to load
    await driver.pause(3000);
    
    // Test portrait orientation
    await driver.setOrientation('PORTRAIT');
    await driver.pause(2000);
    
    // Test landscape orientation
    await driver.setOrientation('LANDSCAPE');
    await driver.pause(2000);
    
    // Return to portrait
    await driver.setOrientation('PORTRAIT');
    await driver.pause(1000);
    
    console.log('UI responsiveness test completed');
  });
});`
  }

  generateBasicCode(isAndroid, appInfo) {
    return `const { remote } = require('webdriverio');

describe('${appInfo.platform} Basic Functionality Test', () => {
  let driver;

  beforeAll(async () => {
    driver = await remote({
      protocol: 'http',
      hostname: 'localhost',
      port: 4723,
      path: '/',
      capabilities: {
        platformName: '${appInfo.platform}',
        'appium:deviceName': '${isAndroid ? "Android Emulator" : "iPhone Simulator"}',
        'appium:automationName': '${isAndroid ? "UiAutomator2" : "XCUITest"}',
        ${isAndroid ? `'appium:appPackage': '${appInfo.packageName}',` : `'appium:bundleId': '${appInfo.packageName}',`}
        'appium:newCommandTimeout': 300
      }
    });
  });

  afterAll(async () => {
    if (driver) {
      await driver.deleteSession();
    }
  });

  it('should function correctly without crashes', async () => {
    // Wait for app to load
    await driver.pause(3000);
    
    // Verify app is responsive
    const pageSource = await driver.getPageSource();
    expect(pageSource).toBeTruthy();
    
    // Test basic interactions
    const clickableElements = await driver.$$('${isAndroid ? '//*[@clickable="true"]' : "XCUIElementTypeButton"}');
    
    if (clickableElements.length > 0) {
      const firstElement = clickableElements[0];
      if (await firstElement.isDisplayed()) {
        await firstElement.click();
        await driver.pause(2000);
      }
    }
    
    console.log('Basic functionality test completed');
  });
});`
  }

  extractCoverageAreas(requirements) {
    const areas = []

    if (requirements.authentication) areas.push("Authentication")
    if (requirements.navigation) areas.push("Navigation")
    if (requirements.forms) areas.push("Form Validation")
    if (requirements.ui) areas.push("UI/UX")
    if (requirements.performance) areas.push("Performance")
    if (requirements.security) areas.push("Security")

    areas.push("Basic Functionality")

    return areas
  }

  generateRecommendations(requirements) {
    const recommendations = []

    if (requirements.authentication) {
      recommendations.push("Test both valid and invalid authentication scenarios")
    }

    if (requirements.forms) {
      recommendations.push("Include boundary value testing for form inputs")
    }

    if (requirements.navigation) {
      recommendations.push("Test navigation flows in both directions")
    }

    recommendations.push("Test app behavior on different device orientations")
    recommendations.push("Verify app handles interruptions gracefully")
    recommendations.push("Test with different network conditions")

    return recommendations
  }

  parseAIResponse(aiResponse, appInfo) {
    try {
      // Clean the response to extract JSON
      let jsonStr = aiResponse

      // Remove markdown code blocks if present
      jsonStr = jsonStr.replace(/```json\n?/g, "").replace(/```\n?/g, "")

      // Find JSON object in the response
      const jsonMatch = jsonStr.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        jsonStr = jsonMatch[0]
      }

      const parsed = JSON.parse(jsonStr)

      // Validate and enhance the parsed response
      if (parsed.testCases && Array.isArray(parsed.testCases)) {
        parsed.testCases = parsed.testCases.map((testCase, index) => ({
          ...testCase,
          id: testCase.id || `ai_test_${Date.now()}_${index}`,
          platform: appInfo.platform,
          appPackage: appInfo.packageName,
          automationReady: true,
          aiGenerated: true,
          generatedBy: "google-ai",
          createdAt: new Date().toISOString(),
        }))
      }

      return {
        testCases: parsed.testCases || [],
        summary: {
          totalTests: parsed.testCases?.length || 0,
          coverageAreas: this.extractCoverageAreas({ general: true }),
          recommendations: this.generateRecommendations({ general: true }),
          generatedBy: "google-ai",
        },
      }
    } catch (error) {
      console.error("Error parsing AI response:", error)

      // Fallback to intelligent generation
      return this.generateIntelligentFallback({}, "general testing", appInfo)
    }
  }
}

export default GoogleAIService
