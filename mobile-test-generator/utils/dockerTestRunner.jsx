import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export class DockerTestRunner {
  constructor() {
    this.containerName = "mobile-test-runner"
    this.imageName = "budtmo/docker-android:emulator_11.0"
    this.appiumPort = 4723
    this.vncPort = 6080
    this.progressCallback = null
  }

  setProgressCallback(callback) {
    this.progressCallback = callback
  }

  updateProgress(step, progress) {
    if (this.progressCallback) {
      this.progressCallback(step, progress)
    }
  }

  async isDockerRunning() {
    try {
      await execAsync("docker --version")
      return true
    } catch (error) {
      console.error("Docker not available:", error)
      return false
    }
  }

  async getContainerStatus() {
    try {
      const { stdout } = await execAsync(`docker ps -a --filter name=${this.containerName} --format "{{.Status}}"`)
      const status = stdout.trim()

      if (status.includes("Up")) {
        return { status: "running", message: "Container is running" }
      } else if (status.includes("Exited")) {
        return { status: "stopped", message: "Container exists but stopped" }
      } else {
        return { status: "not_found", message: "Container not found" }
      }
    } catch (error) {
      return { status: "error", message: error.message }
    }
  }

  async pullDockerImage() {
    try {
      this.updateProgress("Pulling Docker image (first time only)...", 10)

      // Check if image exists
      const { stdout } = await execAsync(`docker images ${this.imageName} --format "{{.Repository}}"`)

      if (!stdout.trim()) {
        console.log("Pulling Docker image...")
        await execAsync(`docker pull ${this.imageName}`)
        this.updateProgress("Docker image downloaded successfully", 20)
      } else {
        this.updateProgress("Docker image already available", 20)
      }

      return true
    } catch (error) {
      console.error("Error pulling Docker image:", error)
      throw new Error(`Failed to pull Docker image: ${error.message}`)
    }
  }

  async startContainer() {
    try {
      this.updateProgress("Checking Docker status...", 5)

      const dockerAvailable = await this.isDockerRunning()
      if (!dockerAvailable) {
        throw new Error("Docker is not running. Please start Docker Desktop.")
      }

      // Pull image if needed
      await this.pullDockerImage()

      const status = await this.getContainerStatus()
      this.updateProgress("Checking container status...", 25)

      if (status.status === "running") {
        this.updateProgress("Container already running", 100)
        return { success: true, message: "Container already running" }
      }

      if (status.status === "stopped") {
        this.updateProgress("Starting existing container...", 30)
        await execAsync(`docker start ${this.containerName}`)
      } else {
        this.updateProgress("Creating new container...", 30)

        // Remove any existing container with same name
        try {
          await execAsync(`docker rm -f ${this.containerName}`)
        } catch (e) {
          // Ignore if container doesn't exist
        }

        // Create and start new container
        const dockerCommand = `docker run -d --name ${this.containerName} \
          -p ${this.appiumPort}:4723 \
          -p ${this.vncPort}:6080 \
          --privileged \
          -e DEVICE="Samsung Galaxy S10" \
          -e APPIUM=true \
          -e CONNECT_TO_GRID=true \
          -e APPIUM_HOST="0.0.0.0" \
          -e APPIUM_PORT=4723 \
          -e SELENIUM_HOST="0.0.0.0" \
          -e SELENIUM_PORT=4444 \
          -e AUTO_RECORD=true \
          budtmo/docker-android:emulator_11.0`

        await execAsync(dockerCommand)
        this.updateProgress("Container created, waiting for startup...", 40)
      }

      // Wait for container to be ready
      await this.waitForContainer()
      this.updateProgress("Container ready!", 100)

      return { success: true, message: "Container started successfully" }
    } catch (error) {
      console.error("Error starting container:", error)
      return { success: false, message: error.message }
    }
  }

  async waitForContainer(maxWaitTime = 180000) {
    const startTime = Date.now()
    let progress = 40

    while (Date.now() - startTime < maxWaitTime) {
      try {
        progress = Math.min(95, progress + 5)
        this.updateProgress("Waiting for Android emulator to start...", progress)

        // Check if Appium is responding
        const { stdout } = await execAsync(
          `docker exec ${this.containerName} curl -s http://localhost:4723/wd/hub/status`,
        )
        const status = JSON.parse(stdout)

        if (status.value && status.value.ready) {
          this.updateProgress("Appium server ready!", 100)
          return true
        }
      } catch (error) {
        // Continue waiting
        console.log("Waiting for container to be ready...")
      }

      await new Promise((resolve) => setTimeout(resolve, 10000))
    }

    throw new Error("Container failed to start within timeout period")
  }

  async installApp(appPath) {
    try {
      this.updateProgress("Installing APK in emulator...", 60)

      // Copy app to container
      const containerAppPath = "/tmp/app.apk"
      await execAsync(`docker cp "${appPath}" ${this.containerName}:${containerAppPath}`)

      // Wait for emulator to be ready
      await execAsync(`docker exec ${this.containerName} adb wait-for-device`)

      // Install app using adb
      await execAsync(`docker exec ${this.containerName} adb install -r ${containerAppPath}`)

      this.updateProgress("APK installed successfully", 70)
      return { success: true, message: "App installed successfully" }
    } catch (error) {
      console.error("Error installing app:", error)
      return { success: false, message: error.message }
    }
  }

  async extractUIStructure(appPath, packageName) {
    try {
      this.updateProgress("Starting UI extraction process...", 50)

      // Install the app first
      const installResult = await this.installApp(appPath)
      if (!installResult.success) {
        throw new Error(`Failed to install app: ${installResult.message}`)
      }

      this.updateProgress("Extracting package name from APK...", 75)

      // Extract package name from APK
      const actualPackageName = await this.extractPackageName(appPath)

      this.updateProgress("Launching app and extracting UI...", 80)

      // Create extraction script
      const extractionScript = this.generateExtractionScript(actualPackageName)
      const scriptPath = "/tmp/extract_ui.js"

      // Install required dependencies in container
      await execAsync(`docker exec ${this.containerName} npm install webdriverio xml2js`)

      // Write script to container
      await execAsync(`docker exec ${this.containerName} sh -c 'cat > ${scriptPath} << "EOF"
${extractionScript}
EOF'`)

      this.updateProgress("Running UI extraction script...", 90)

      // Run extraction script
      const { stdout, stderr } = await execAsync(`docker exec ${this.containerName} node ${scriptPath}`)

      if (stderr && stderr.includes("Error")) {
        throw new Error(`Extraction script error: ${stderr}`)
      }

      // Parse the extracted UI data
      let uiData
      try {
        uiData = JSON.parse(stdout)
      } catch (parseError) {
        console.error("Failed to parse UI data:", stdout)
        throw new Error(`Failed to parse extracted UI data: ${parseError.message}`)
      }

      this.updateProgress("UI extraction completed!", 100)

      return {
        success: true,
        data: uiData,
        message: "UI structure extracted successfully",
      }
    } catch (error) {
      console.error("Error extracting UI structure:", error)
      return {
        success: false,
        message: error.message,
      }
    }
  }

  async extractPackageName(apkPath) {
    try {
      // Use aapt to extract package name
      const { stdout } = await execAsync(
        `docker exec ${this.containerName} aapt dump badging /tmp/app.apk | grep package`,
      )
      const match = stdout.match(/name='([^']+)'/)
      return match ? match[1] : "com.example.app"
    } catch (error) {
      console.warn("Could not extract package name, using default")
      return "com.example.app"
    }
  }

  generateExtractionScript(packageName) {
    return `
const { remote } = require('webdriverio');
const xml2js = require('xml2js');

(async () => {
  const opts = {
    path: '/wd/hub',
    port: 4723,
    capabilities: {
      platformName: 'Android',
      deviceName: 'emulator-5554',
      appPackage: '${packageName}',
      appActivity: '.MainActivity',
      automationName: 'UiAutomator2',
      noReset: false,
      fullReset: false
    }
  };

  let driver;
  try {
    driver = await remote(opts);
    
    // Wait for app to load
    await driver.pause(5000);

    // Get page source
    const pageSource = await driver.getPageSource();
    
    // Parse XML and extract elements
    const parser = new xml2js.Parser();
    const result = await parser.parseStringPromise(pageSource);
    const elements = [];
    
    function extractElements(node, depth = 0) {
      if (node.$) {
        const attrs = node.$;
        const element = {
          type: attrs.class || 'Unknown',
          text: attrs.text || '',
          resourceId: attrs['resource-id'] || '',
          contentDesc: attrs['content-desc'] || '',
          clickable: attrs.clickable === 'true',
          enabled: attrs.enabled === 'true',
          bounds: attrs.bounds || '',
          depth: depth
        };
        
        // Only include meaningful elements
        if (element.type !== 'Unknown' && (element.text || element.resourceId || element.contentDesc)) {
          elements.push(element);
        }
      }
      
      if (node.node && Array.isArray(node.node)) {
        node.node.forEach(child => extractElements(child, depth + 1));
      }
    }
    
    if (result.hierarchy) {
      extractElements(result.hierarchy);
    }

    // Analyze UI structure
    const analysis = {
      totalElements: elements.length,
      clickableElements: elements.filter(el => el.clickable).length,
      textElements: elements.filter(el => el.text).length,
      hasLoginElements: elements.some(el => 
        el.resourceId.toLowerCase().includes('email') || 
        el.resourceId.toLowerCase().includes('password') || 
        el.resourceId.toLowerCase().includes('login') ||
        el.text.toLowerCase().includes('login') ||
        el.text.toLowerCase().includes('sign in')
      ),
      hasFormElements: elements.some(el => 
        el.type.includes('EditText') || 
        (el.type.includes('Button') && el.clickable)
      ),
      inputFields: elements.filter(el => el.type.includes('EditText')),
      buttons: elements.filter(el => el.type.includes('Button') && el.clickable),
      textViews: elements.filter(el => el.type.includes('TextView') && el.text)
    };

    // Output structured data
    const uiStructure = {
      appInfo: {
        packageName: '${packageName}',
        platform: 'Android',
        extractedAt: new Date().toISOString(),
        method: 'docker_appium_extraction'
      },
      screens: [{
        name: 'MainScreen',
        elements: elements,
        analysis: analysis
      }],
      summary: {
        extractionSuccess: true,
        elementsFound: elements.length,
        interactiveElements: analysis.clickableElements,
        detectedFeatures: {
          hasLogin: analysis.hasLoginElements,
          hasForms: analysis.hasFormElements,
          hasNavigation: analysis.clickableElements > 0
        }
      }
    };

    console.log(JSON.stringify(uiStructure, null, 2));
    
  } catch (error) {
    console.error(JSON.stringify({ 
      error: error.message,
      extractionSuccess: false,
      appInfo: {
        packageName: '${packageName}',
        platform: 'Android',
        extractedAt: new Date().toISOString(),
        method: 'docker_appium_extraction'
      }
    }));
  } finally {
    if (driver) {
      await driver.deleteSession();
    }
  }
})();
`
  }

  async runTestCase(testCase, appInfo) {
    try {
      this.updateProgress(`Running test: ${testCase.title}`, 10)

      // Generate test script
      const testScript = this.generateTestScript(testCase, appInfo)
      const scriptPath = "/tmp/run_test.js"

      // Write test script to container
      await execAsync(`docker exec ${this.containerName} sh -c 'cat > ${scriptPath} << "EOF"
${testScript}
EOF'`)

      this.updateProgress("Executing test script...", 50)

      // Run test script
      const startTime = Date.now()
      const { stdout, stderr } = await execAsync(`docker exec ${this.containerName} node ${scriptPath}`)
      const duration = Date.now() - startTime

      this.updateProgress("Test execution completed", 100)

      // Parse test result
      let result
      try {
        result = JSON.parse(stdout)
      } catch (error) {
        result = {
          success: false,
          message: `Failed to parse test result: ${stdout}`,
          error: stderr,
        }
      }

      return {
        ...result,
        duration,
        testId: testCase.id,
      }
    } catch (error) {
      console.error("Error running test case:", error)
      return {
        success: false,
        message: error.message,
        duration: 0,
        testId: testCase.id,
      }
    }
  }

  generateTestScript(testCase, appInfo) {
    return `
const { remote } = require('webdriverio');

(async () => {
  const opts = {
    path: '/wd/hub',
    port: 4723,
    capabilities: {
      platformName: 'Android',
      deviceName: 'emulator-5554',
      appPackage: '${appInfo.packageName}',
      appActivity: '.MainActivity',
      automationName: 'UiAutomator2',
      noReset: true
    }
  };

  let driver;
  let testResult = {
    success: false,
    message: 'Test not executed',
    steps: []
  };

  try {
    driver = await remote(opts);
    await driver.pause(3000);

    // Execute test steps based on test case category
    switch ('${testCase.category}') {
      case 'Authentication':
        testResult = await executeLoginTest(driver);
        break;
      case 'Navigation':
        testResult = await executeNavigationTest(driver);
        break;
      case 'Validation':
        testResult = await executeFormTest(driver);
        break;
      default:
        testResult = await executeGenericTest(driver);
        break;
    }

    console.log(JSON.stringify(testResult));

  } catch (error) {
    console.log(JSON.stringify({
      success: false,
      message: error.message,
      steps: []
    }));
  } finally {
    if (driver) {
      await driver.deleteSession();
    }
  }

  async function executeLoginTest(driver) {
    const steps = [];
    try {
      // Look for email field
      const emailSelectors = [
        'android=new UiSelector().resourceId("*email*")',
        'android=new UiSelector().className("android.widget.EditText").instance(0)',
        'android=new UiSelector().textContains("email")'
      ];

      let emailField = null;
      for (const selector of emailSelectors) {
        try {
          emailField = await driver.$(selector);
          if (await emailField.isExisting()) {
            steps.push({ action: 'Found email field', selector, success: true });
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (emailField && await emailField.isExisting()) {
        await emailField.setValue('test@example.com');
        steps.push({ action: 'Enter email', value: 'test@example.com', success: true });
        await driver.pause(1000);
      }

      // Look for password field
      const passwordSelectors = [
        'android=new UiSelector().resourceId("*password*")',
        'android=new UiSelector().className("android.widget.EditText").instance(1)',
        'android=new UiSelector().textContains("password")'
      ];

      let passwordField = null;
      for (const selector of passwordSelectors) {
        try {
          passwordField = await driver.$(selector);
          if (await passwordField.isExisting()) {
            steps.push({ action: 'Found password field', selector, success: true });
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (passwordField && await passwordField.isExisting()) {
        await passwordField.setValue('testpassword123');
        steps.push({ action: 'Enter password', value: '***', success: true });
        await driver.pause(1000);
      }

      // Look for login button
      const loginSelectors = [
        'android=new UiSelector().resourceId("*login*")',
        'android=new UiSelector().textContains("Login")',
        'android=new UiSelector().textContains("Sign In")',
        'android=new UiSelector().className("android.widget.Button")'
      ];

      let loginButton = null;
      for (const selector of loginSelectors) {
        try {
          loginButton = await driver.$(selector);
          if (await loginButton.isExisting()) {
            steps.push({ action: 'Found login button', selector, success: true });
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (loginButton && await loginButton.isExisting()) {
        await loginButton.click();
        steps.push({ action: 'Click login button', success: true });
        await driver.pause(3000);
      }

      return {
        success: true,
        message: 'Login test completed successfully',
        steps
      };

    } catch (error) {
      return {
        success: false,
        message: \`Login test failed: \${error.message}\`,
        steps
      };
    }
  }

  async function executeNavigationTest(driver) {
    const steps = [];
    try {
      // Get all clickable elements
      const clickableElements = await driver.$$('android=new UiSelector().clickable(true)');
      steps.push({ action: 'Found clickable elements', count: clickableElements.length, success: true });

      let successfulClicks = 0;
      for (let i = 0; i < Math.min(3, clickableElements.length); i++) {
        try {
          const element = clickableElements[i];
          const text = await element.getText();
          
          await element.click();
          steps.push({ action: 'Click element', text: text || 'No text', success: true });
          await driver.pause(2000);
          
          // Navigate back
          await driver.back();
          steps.push({ action: 'Navigate back', success: true });
          await driver.pause(1000);
          
          successfulClicks++;
        } catch (e) {
          steps.push({ action: 'Click failed', error: e.message, success: false });
        }
      }

      return {
        success: successfulClicks > 0,
        message: \`Navigation test completed. \${successfulClicks} successful navigations.\`,
        steps
      };

    } catch (error) {
      return {
        success: false,
        message: \`Navigation test failed: \${error.message}\`,
        steps
      };
    }
  }

  async function executeFormTest(driver) {
    const steps = [];
    try {
      // Find all EditText fields
      const editTexts = await driver.$$('android=new UiSelector().className("android.widget.EditText")');
      steps.push({ action: 'Found input fields', count: editTexts.length, success: true });

      let successfulInputs = 0;
      for (let i = 0; i < editTexts.length; i++) {
        try {
          const field = editTexts[i];
          await field.setValue(\`Test input \${i + 1}\`);
          steps.push({ action: 'Fill input field', index: i + 1, success: true });
          await driver.pause(500);
          successfulInputs++;
        } catch (e) {
          steps.push({ action: 'Fill input failed', index: i + 1, error: e.message, success: false });
        }
      }

      return {
        success: successfulInputs > 0,
        message: \`Form test completed. \${successfulInputs} fields filled successfully.\`,
        steps
      };

    } catch (error) {
      return {
        success: false,
        message: \`Form test failed: \${error.message}\`,
        steps
      };
    }
  }

  async function executeGenericTest(driver) {
    const steps = [];
    try {
      // Basic app responsiveness test
      const pageSource = await driver.getPageSource();
      steps.push({ action: 'Get page source', length: pageSource.length, success: true });

      // Try to interact with the app
      await driver.pause(2000);
      steps.push({ action: 'Wait for app', success: true });

      return {
        success: true,
        message: 'Generic test completed successfully',
        steps
      };

    } catch (error) {
      return {
        success: false,
        message: \`Generic test failed: \${error.message}\`,
        steps
      };
    }
  }
})();
`
  }

  async getContainerLogs() {
    try {
      const { stdout } = await execAsync(`docker logs ${this.containerName} --tail 50`)
      return { success: true, logs: stdout }
    } catch (error) {
      return { success: false, message: error.message }
    }
  }

  async getVNCUrl() {
    const status = await this.getContainerStatus()
    if (status.status === "running") {
      return `http://localhost:${this.vncPort}`
    }
    return null
  }

  async stopContainer() {
    try {
      await execAsync(`docker stop ${this.containerName}`)
      return { success: true, message: "Container stopped successfully" }
    } catch (error) {
      return { success: false, message: error.message }
    }
  }

  async removeContainer() {
    try {
      await execAsync(`docker rm -f ${this.containerName}`)
      return { success: true, message: "Container removed successfully" }
    } catch (error) {
      return { success: false, message: error.message }
    }
  }
}

export default DockerTestRunner
