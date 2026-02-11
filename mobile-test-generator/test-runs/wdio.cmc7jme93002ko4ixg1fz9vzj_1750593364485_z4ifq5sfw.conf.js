exports.config = {
  "runner": "local",
  "specs": [
    "./Recorded_Test___6_22_2025__12_46_55_PM_cmc7jme93002ko4ixg1fz9vzj_1750593364485_z4ifq5sfw.js"
  ],
  "exclude": [],
  "maxInstances": 1,
  "capabilities": [
    {
      "platformName": "Android",
      "appium:deviceName": "sdk_gphone64_arm64",
      "appium:udid": "emulator-5554",
      "appium:platformVersion": "15",
      "appium:automationName": "UiAutomator2",
      "appium:appPackage": "ly.farhat.app",
      "appium:appActivity": "ly.farhat.app.MainActivity",
      "appium:app": "/Users/abdulfatah/AutomationTesting/AutoAppTesting/mobile-test-generator/uploads/cmc3dqj6y002z3ynk0sznlgxq/1750337490187_Farhat 1.64.0+285.RC.12-release.apk",
      "appium:autoLaunch": false,
      "appium:noReset": true,
      "appium:fullReset": false,
      "appium:autoGrantPermissions": true,
      "appium:skipUnlock": true,
      "appium:newCommandTimeout": 300,
      "appium:androidInstallTimeout": 120000,
      "appium:adbExecTimeout": 30000,
      "appium:disableWindowAnimation": true,
      "appium:ignoreUnimportantViews": false,
      "appium:waitForIdleTimeout": 2000,
      "appium:waitForSelectorTimeout": 15000,
      "appium:unicodeKeyboard": true,
      "appium:resetKeyboard": true
    }
  ],
  "logLevel": "info",
  "bail": 0,
  "baseUrl": "http://localhost",
  "waitforTimeout": 30000,
  "connectionRetryTimeout": 120000,
  "connectionRetryCount": 3,
  "services": [
    [
      "appium",
      {
        "args": {
          "address": "localhost",
          "port": 4723,
          "relaxedSecurity": true,
          "allowInsecure": [
            "adb_shell"
          ]
        },
        "logPath": "./logs/"
      }
    ]
  ],
  "framework": "mocha",
  "reporters": [
    "spec",
    [
      "json",
      {
        "outputDir": "./test-results/"
      }
    ]
  ],
  "mochaOpts": {
    "ui": "bdd",
    "timeout": 300000
  }
};