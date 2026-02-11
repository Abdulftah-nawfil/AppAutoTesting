export class TestCodeGenerator {
  static generateAppiumCode(testCase, platform) {
    const isAndroid = platform.toLowerCase() === "apk"

    const baseSetup = isAndroid ? this.generateAndroidSetup() : this.generateIOSSetup()
    const testSteps = this.generateTestSteps(testCase.steps, isAndroid)

    return `${baseSetup}

describe('${testCase.title}', () => {
  it('${testCase.description}', async () => {
    ${testSteps}
  })
})

${this.generateTeardown()}`
  }

  static generateAndroidSetup() {
    return `const { remote } = require('webdriverio')

const capabilities = {
  platformName: 'Android',
  'appium:deviceName': 'Android Emulator',
  'appium:app': '/path/to/your/app.apk',
  'appium:automationName': 'UiAutomator2',
  'appium:newCommandTimeout': 300
}

let driver

beforeAll(async () => {
  driver = await remote({
    protocol: 'http',
    hostname: 'localhost',
    port: 4723,
    path: '/wd/hub',
    capabilities
  })
})`
  }

  static generateIOSSetup() {
    return `const { remote } = require('webdriverio')

const capabilities = {
  platformName: 'iOS',
  'appium:deviceName': 'iPhone Simulator',
  'appium:app': '/path/to/your/app.ipa',
  'appium:automationName': 'XCUITest',
  'appium:newCommandTimeout': 300
}

let driver

beforeAll(async () => {
  driver = await remote({
    protocol: 'http',
    hostname: 'localhost',
    port: 4723,
    path: '/wd/hub',
    capabilities
  })
})`
  }

  static generateTestSteps(steps, isAndroid) {
    return steps
      .map((step, index) => {
        if (step.toLowerCase().includes("launch")) {
          return `    // ${step}\n    await driver.pause(3000) // Wait for app to load`
        } else if (step.toLowerCase().includes("tap") || step.toLowerCase().includes("click")) {
          const elementId = this.extractElementId(step)
          return `    // ${step}\n    const element${index} = await driver.$('${this.generateSelector(elementId, isAndroid)}')\n    await element${index}.click()`
        } else if (step.toLowerCase().includes("enter") || step.toLowerCase().includes("input")) {
          const text = this.extractInputText(step)
          return `    // ${step}\n    const inputElement${index} = await driver.$('${this.generateInputSelector(step, isAndroid)}')\n    await inputElement${index}.setValue('${text}')`
        } else if (step.toLowerCase().includes("verify") || step.toLowerCase().includes("check")) {
          return `    // ${step}\n    const verifyElement${index} = await driver.$('${this.generateVerifySelector(step, isAndroid)}')\n    await expect(verifyElement${index}).toBeDisplayed()`
        } else {
          return `    // ${step}\n    await driver.pause(1000)`
        }
      })
      .join("\n\n")
  }

  static generateTeardown() {
    return `
afterAll(async () => {
  if (driver) {
    await driver.deleteSession()
  }
})`
  }

  static extractElementId(step) {
    const match = step.match(/$$([^)]+)$$/)
    return match ? match[1] : "button"
  }

  static extractInputText(step) {
    const match = step.match(/"([^"]+)"/)
    return match ? match[1] : "test input"
  }

  static generateSelector(elementId, isAndroid) {
    if (isAndroid) {
      return `android=new UiSelector().resourceId("${elementId}")`
    } else {
      return `~${elementId}`
    }
  }

  static generateInputSelector(step, isAndroid) {
    if (step.toLowerCase().includes("email")) {
      return isAndroid
        ? 'android=new UiSelector().className("android.widget.EditText").textContains("email")'
        : "~email_field"
    } else if (step.toLowerCase().includes("password")) {
      return isAndroid
        ? 'android=new UiSelector().className("android.widget.EditText").textContains("password")'
        : "~password_field"
    } else {
      return isAndroid ? 'android=new UiSelector().className("android.widget.EditText")' : "XCUIElementTypeTextField"
    }
  }

  static generateVerifySelector(step, isAndroid) {
    if (step.toLowerCase().includes("welcome") || step.toLowerCase().includes("dashboard")) {
      return isAndroid ? 'android=new UiSelector().textContains("Welcome")' : "~welcome_text"
    } else {
      return isAndroid ? 'android=new UiSelector().className("android.widget.TextView")' : "XCUIElementTypeStaticText"
    }
  }

  static generateCypressCode(testCase) {
    return `describe('${testCase.title}', () => {
  it('${testCase.description}', () => {
    ${testCase.steps
      .map((step, index) => {
        if (step.toLowerCase().includes("visit") || step.toLowerCase().includes("launch")) {
          return `    // ${step}\n    cy.visit('/')`
        } else if (step.toLowerCase().includes("click") || step.toLowerCase().includes("tap")) {
          return `    // ${step}\n    cy.get('[data-testid="button"]').click()`
        } else if (step.toLowerCase().includes("type") || step.toLowerCase().includes("enter")) {
          const text = this.extractInputText(step)
          return `    // ${step}\n    cy.get('[data-testid="input"]').type('${text}')`
        } else if (step.toLowerCase().includes("verify") || step.toLowerCase().includes("should")) {
          return `    // ${step}\n    cy.get('[data-testid="element"]').should('be.visible')`
        } else {
          return `    // ${step}\n    cy.wait(1000)`
        }
      })
      .join("\n\n")}
  })
})`
  }

  static generatePlaywrightCode(testCase) {
    return `import { test, expect } from '@playwright/test'

test('${testCase.title}', async ({ page }) => {
  ${testCase.steps
    .map((step, index) => {
      if (step.toLowerCase().includes("visit") || step.toLowerCase().includes("launch")) {
        return `  // ${step}\n  await page.goto('/')`
      } else if (step.toLowerCase().includes("click") || step.toLowerCase().includes("tap")) {
        return `  // ${step}\n  await page.click('[data-testid="button"]')`
      } else if (step.toLowerCase().includes("fill") || step.toLowerCase().includes("enter")) {
        const text = this.extractInputText(step)
        return `  // ${step}\n  await page.fill('[data-testid="input"]', '${text}')`
      } else if (step.toLowerCase().includes("verify") || step.toLowerCase().includes("expect")) {
        return `  // ${step}\n  await expect(page.locator('[data-testid="element"]')).toBeVisible()`
      } else {
        return `  // ${step}\n  await page.waitForTimeout(1000)`
      }
    })
    .join("\n\n")}
})`
  }
}

export default TestCodeGenerator
