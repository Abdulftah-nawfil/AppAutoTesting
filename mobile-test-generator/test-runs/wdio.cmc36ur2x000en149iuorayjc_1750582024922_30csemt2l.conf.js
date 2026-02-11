exports.config = {
  "runner": "local",
  "specs": [
    "./Recorded_Test___6_19_2025__11_38_26_AM_cmc36ur2x000en149iuorayjc_1750582024922_30csemt2l.js"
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
      "appium:appPackage": "ly.mendammi.app.dev",
      "appium:appActivity": "ly.mendammi.app.MainActivity",
      "appium:app": "/Users/abdulfatah/AutomationTesting/AutoAppTesting/mobile-test-generator/uploads/cmc36rdda0003n1491fjksz9f/1750325767590_mendami-app-v-1.0.0+264-release.apk",
      "appium:autoLaunch": false,
      "appium:noReset": false,
      "appium:fullReset": false,
      "appium:autoGrantPermissions": true,
      "appium:skipUnlock": true,
      "appium:newCommandTimeout": 300,
      "appium:androidInstallTimeout": 120000,
      "appium:adbExecTimeout": 30000,
      "appium:disableWindowAnimation": true,
      "appium:ignoreUnimportantViews": false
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