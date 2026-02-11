export class WebDriverIOTestGenerator {
  generateTestScript(testCase, elements) {
    const { name, steps } = testCase

    return `const { expect } = require('chai');

describe('${name}', () => {
  it('should execute test steps successfully', async () => {
    console.log('🎬 Starting test: ${name}');
    
    // Wait for app to load
    await browser.pause(3000);
    
    ${steps.map((step, index) => this.generateStepCode(step, index + 1)).join("\n    ")}
    
    console.log('✅ Test completed successfully');
  });
});

${this.generateHelperFunctions()}
`
  }

  generateStepCode(step, stepNumber) {
    const { action, target, value, element } = step

    console.log(`📋 Generating step ${stepNumber}: ${action} on "${target}"`)

    switch (action.toLowerCase()) {
      case "tap":
      case "click":
        return this.generateTapCode(element, stepNumber)

      case "type":
      case "input":
        return this.generateTypeCode(element, value, stepNumber)

      case "swipe":
        return this.generateSwipeCode(element, value, stepNumber)

      case "wait":
        const waitTime = Number.parseInt(value) || 3000
        return `
    // Step ${stepNumber}: Wait ${waitTime}ms
    console.log('⏳ Step ${stepNumber}: Waiting ${waitTime}ms');
    await browser.pause(${waitTime});`

      case "verify":
      case "assert":
        return this.generateVerifyCode(element, value, stepNumber)

      default:
        return `
    // Step ${stepNumber}: ${action} (not implemented)
    console.log('⚠️ Step ${stepNumber}: Action "${action}" not implemented');`
    }
  }

  generateTapCode(element, stepNumber) {
    if (!element) {
      return `
    // Step ${stepNumber}: Tap (no element data)
    console.log('❌ Step ${stepNumber}: No element data for tap');`
    }

    const selectors = this.generateSelectorStrategiesWithPriority(element)

    return `
    // Step ${stepNumber}: Tap element (Priority: XPath → UiSelector → Coordinates)
    console.log('🎯 Step ${stepNumber}: Tapping element');
    const element${stepNumber} = await findElementWithPriority(${JSON.stringify(selectors)});
    await element${stepNumber}.click();
    await browser.pause(1000);`
  }

  generateTypeCode(element, text, stepNumber) {
    if (!element || !text) {
      return `
    // Step ${stepNumber}: Type (missing data)
    console.log('❌ Step ${stepNumber}: Missing element or text data');`
    }

    const selectors = this.generateSelectorStrategiesWithPriority(element)

    return `
    // Step ${stepNumber}: Type text (Priority: XPath → UiSelector → Coordinates)
    console.log('⌨️ Step ${stepNumber}: Typing text: "${text}"');
    const element${stepNumber} = await findElementWithPriority(${JSON.stringify(selectors)});
    await element${stepNumber}.click(); // Focus first
    await browser.pause(500);
    await element${stepNumber}.clearValue();
    await element${stepNumber}.setValue('${text.replace(/'/g, "\\'")}');
    await browser.pause(1000);`
  }

  generateSwipeCode(element, direction, stepNumber) {
    return `
    // Step ${stepNumber}: Swipe ${direction || "up"}
    console.log('👆 Step ${stepNumber}: Swiping ${direction || "up"}');
    const { width, height } = await browser.getWindowSize();
    const startX = width / 2;
    const startY = height * 0.8;
    const endX = width / 2;
    const endY = height * 0.2;
    await browser.touchAction([
      { action: 'press', x: startX, y: startY },
      { action: 'wait', ms: 1000 },
      { action: 'moveTo', x: endX, y: endY },
      { action: 'release' }
    ]);
    await browser.pause(1000);`
  }

  generateVerifyCode(element, expectedText, stepNumber) {
    if (!element) {
      return `
    // Step ${stepNumber}: Verify (no element data)
    console.log('❌ Step ${stepNumber}: No element data for verification');`
    }

    const selectors = this.generateSelectorStrategiesWithPriority(element)

    return `
    // Step ${stepNumber}: Verify element (Priority: XPath → UiSelector → Coordinates)
    console.log('✅ Step ${stepNumber}: Verifying element');
    const element${stepNumber} = await findElementWithPriority(${JSON.stringify(selectors)});
    const actualText = await element${stepNumber}.getText();
    expect(actualText).to.include('${expectedText || element.text || ""}');`
  }

  generateSelectorStrategiesWithPriority(element) {
    const strategies = []

    // Priority 1: XPath
    if (element.xpath) {
      strategies.push({
        priority: 1,
        strategy: "xpath",
        selector: element.xpath,
        description: "XPath",
      })
    }

    // Priority 2: UiSelector (Android UI Automator)
    if (element.selectors?.androidUIAutomator) {
      strategies.push({
        priority: 2,
        strategy: "android uiautomator",
        selector: element.selectors.androidUIAutomator,
        description: "UiSelector",
      })
    }

    // Priority 3: Coordinates (fallback)
    if (element.bounds) {
      const centerX = Math.floor((element.bounds.left + element.bounds.right) / 2)
      const centerY = Math.floor((element.bounds.top + element.bounds.bottom) / 2)
      strategies.push({
        priority: 3,
        strategy: "coordinates",
        selector: { x: centerX, y: centerY },
        description: "Coordinates",
      })
    }

    // Sort by priority
    return strategies.sort((a, b) => a.priority - b.priority)
  }

  generateHelperFunctions() {
    return `
// Helper function to find element with priority: XPath → UiSelector → Coordinates
async function findElementWithPriority(strategies) {
  console.log('🔍 Finding element with priority order: XPath → UiSelector → Coordinates');
  
  // Sort strategies by priority (should already be sorted)
  const sortedStrategies = strategies.sort((a, b) => a.priority - b.priority);
  
  for (let i = 0; i < sortedStrategies.length; i++) {
    const strategy = sortedStrategies[i];
    console.log(\`🎯 Priority \${strategy.priority}: Trying \${strategy.description}\`);
    
    try {
      if (strategy.strategy === 'coordinates') {
        // Handle coordinate-based interaction
        console.log(\`📍 Using coordinates: (\${strategy.selector.x}, \${strategy.selector.y})\`);
        await browser.touchAction({
          action: 'tap',
          x: strategy.selector.x,
          y: strategy.selector.y
        });
        return { 
          click: async () => {
            await browser.touchAction({
              action: 'tap',
              x: strategy.selector.x,
              y: strategy.selector.y
            });
          }, 
          getText: async () => '', 
          setValue: async (text) => {
            await browser.touchAction({
              action: 'tap',
              x: strategy.selector.x,
              y: strategy.selector.y
            });
            await browser.pause(500);
            await browser.keys(['Control', 'a']);
            await browser.keys('Delete');
            await browser.keys(text);
          }, 
          clearValue: async () => {
            await browser.keys(['Control', 'a']);
            await browser.keys('Delete');
          }
        };
      } else {
        const selectorString = strategy.strategy + ':' + strategy.selector;
        console.log(\`🔍 Trying selector: \${selectorString}\`);
        const element = await browser.\$(selectorString);
        if (await element.isExisting()) {
          console.log(\`✅ Found element using: \${strategy.description}\`);
          return element;
        }
      }
    } catch (error) {
      console.log(\`❌ Priority \${strategy.priority} (\${strategy.description}) failed: \${error.message}\`);
    }
  }
  
  throw new Error('Element not found with any priority strategy (XPath → UiSelector → Coordinates)');
}
`
  }
}

export default WebDriverIOTestGenerator
