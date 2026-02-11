"use client"

import { useState } from "react"

export default function RealUIExtractor({ onUIExtracted, onTestsGenerated }) {
  const [uploadedFile, setUploadedFile] = useState(null)
  const [userPrompt, setUserPrompt] = useState("")
  const [isExtracting, setIsExtracting] = useState(false)
  const [isGeneratingTests, setIsGeneratingTests] = useState(false)
  const [isExecutingTests, setIsExecutingTests] = useState(false)
  const [currentStep, setCurrentStep] = useState("")
  const [progress, setProgress] = useState(0)
  const [extractedUI, setExtractedUI] = useState(null)
  const [generatedTests, setGeneratedTests] = useState(null)
  const [testResults, setTestResults] = useState(null)

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setUploadedFile(e.target.files[0])
    }
  }

  const extractRealUI = async () => {
    if (!uploadedFile) {
      alert("Please upload an APK file first")
      return
    }

    setIsExtracting(true)
    setProgress(0)

    try {
      const formData = new FormData()
      formData.append("file", uploadedFile)

      // Progress simulation
      const progressSteps = [
        { message: "Starting Appium server...", progress: 10 },
        { message: "Checking connected devices...", progress: 20 },
        { message: "Extracting package information...", progress: 30 },
        { message: "Installing APK on device...", progress: 50 },
        { message: "Creating WebDriver session...", progress: 70 },
        { message: "Extracting real UI structure...", progress: 90 },
        { message: "Saving UI structure...", progress: 100 },
      ]

      // Start API call
      const responsePromise = fetch("/api/extract-real-ui", {
        method: "POST",
        body: formData,
      })

      // Simulate progress
      for (const step of progressSteps) {
        setCurrentStep(step.message)
        setProgress(step.progress)
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }

      const response = await responsePromise
      const data = await response.json()

      if (data.success) {
        setExtractedUI(data)
        setCurrentStep("UI extraction completed successfully!")
        onUIExtracted?.(data)
      } else {
        throw new Error(data.error || "UI extraction failed")
      }
    } catch (error) {
      console.error("UI extraction error:", error)
      setCurrentStep(`Error: ${error.message}`)
      alert(`Error: ${error.message}`)
    } finally {
      setIsExtracting(false)
    }
  }

  const generateAITests = async () => {
    if (!extractedUI || !userPrompt.trim()) {
      alert("Please extract UI first and provide test requirements")
      return
    }

    setIsGeneratingTests(true)
    setCurrentStep("Generating AI test cases from real UI structure...")

    try {
      const response = await fetch("/api/generate-ai-tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uiStructure: extractedUI.uiStructure,
          userPrompt: userPrompt.trim(),
          packageInfo: extractedUI.packageInfo,
          deviceInfo: extractedUI.deviceInfo,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setGeneratedTests(data)
        setCurrentStep("AI test cases generated successfully!")
        onTestsGenerated?.(data)
      } else {
        throw new Error(data.error || "Test generation failed")
      }
    } catch (error) {
      console.error("Test generation error:", error)
      setCurrentStep(`Error: ${error.message}`)
      alert(`Error: ${error.message}`)
    } finally {
      setIsGeneratingTests(false)
    }
  }

  const executeTests = async () => {
    if (!generatedTests || !extractedUI) {
      alert("Please generate tests first")
      return
    }

    setIsExecutingTests(true)
    setCurrentStep("Executing tests on real device...")

    try {
      const response = await fetch("/api/execute-tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testCases: generatedTests.testCases,
          packageInfo: extractedUI.packageInfo,
          deviceInfo: extractedUI.deviceInfo,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setTestResults(data)
        setCurrentStep("Test execution completed!")
      } else {
        throw new Error(data.error || "Test execution failed")
      }
    } catch (error) {
      console.error("Test execution error:", error)
      setCurrentStep(`Error: ${error.message}`)
      alert(`Error: ${error.message}`)
    } finally {
      setIsExecutingTests(false)
    }
  }

  const resetAll = () => {
    setUploadedFile(null)
    setUserPrompt("")
    setExtractedUI(null)
    setGeneratedTests(null)
    setTestResults(null)
    setProgress(0)
    setCurrentStep("")
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Real Mobile App Test Automation</h1>
        <p className="text-lg text-gray-600">Upload APK → Extract Real UI → Generate AI Tests → Execute on Device</p>
      </div>

      {/* Step 1: Upload APK */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <span className="bg-blue-500 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm">
            1
          </span>
          Upload APK File
        </h2>

        <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
          <input type="file" accept=".apk" onChange={handleFileChange} className="hidden" id="apk-upload" />
          <label htmlFor="apk-upload" className="cursor-pointer">
            <div className="text-gray-600">
              <svg className="mx-auto h-12 w-12 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              <p className="text-lg font-medium">Click to upload APK file</p>
              <p className="text-sm text-gray-500">Only .apk files are supported</p>
            </div>
          </label>
        </div>

        {uploadedFile && (
          <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-green-800 font-medium">✓ {uploadedFile.name}</p>
            <p className="text-green-600 text-sm">{(uploadedFile.size / 1024 / 1024).toFixed(2)} MB</p>
          </div>
        )}
      </div>

      {/* Step 2: Extract Real UI */}
      {uploadedFile && (
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <span className="bg-green-500 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm">
              2
            </span>
            Extract Real UI Structure
          </h2>

          {isExtracting ? (
            <div className="space-y-4">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500 mx-auto mb-4"></div>
                <p className="text-gray-700">{currentStep}</p>
                <div className="w-full bg-gray-200 rounded-full h-2 mt-4">
                  <div
                    className="bg-green-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <p className="text-sm text-gray-500 mt-2">{progress}% complete</p>
              </div>
            </div>
          ) : extractedUI ? (
            <div className="space-y-4">
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <h3 className="font-semibold text-green-800 mb-2">✓ UI Structure Extracted Successfully</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Total Elements:</span> {extractedUI.uiStructure.totalElements}
                  </div>
                  <div>
                    <span className="font-medium">Clickable:</span> {extractedUI.uiStructure.clickableElements}
                  </div>
                  <div>
                    <span className="font-medium">Input Fields:</span> {extractedUI.uiStructure.inputElements}
                  </div>
                  <div>
                    <span className="font-medium">Buttons:</span> {extractedUI.uiStructure.buttonElements}
                  </div>
                </div>
                <p className="text-green-700 text-sm mt-2">
                  Package: {extractedUI.packageInfo.packageName} | Device: {extractedUI.deviceInfo.id}
                </p>
              </div>
            </div>
          ) : (
            <button
              onClick={extractRealUI}
              className="w-full py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              Extract Real UI Structure
            </button>
          )}
        </div>
      )}

      {/* Step 3: Generate AI Tests */}
      {extractedUI && (
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <span className="bg-purple-500 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm">
              3
            </span>
            Generate AI Test Cases
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Test Requirements</label>
              <textarea
                value={userPrompt}
                onChange={(e) => setUserPrompt(e.target.value)}
                placeholder="Describe what you want to test. For example:
- Test login functionality with valid and invalid credentials
- Test form validation and error handling
- Test navigation between screens
- Test core app functionality"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
                rows={4}
              />
            </div>

            {isGeneratingTests ? (
              <div className="text-center py-4">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500 mx-auto mb-2"></div>
                <p className="text-gray-700">{currentStep}</p>
              </div>
            ) : generatedTests ? (
              <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                <h3 className="font-semibold text-purple-800 mb-2">✓ AI Test Cases Generated</h3>
                <p className="text-purple-700">
                  Generated {generatedTests.testCases?.length || 0} test cases covering{" "}
                  {generatedTests.summary?.coverageAreas?.length || 0} areas
                </p>
              </div>
            ) : (
              <button
                onClick={generateAITests}
                disabled={!userPrompt.trim()}
                className="w-full py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Generate AI Test Cases
              </button>
            )}
          </div>
        </div>
      )}

      {/* Step 4: Execute Tests */}
      {generatedTests && (
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <span className="bg-red-500 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm">
              4
            </span>
            Execute Tests on Device
          </h2>

          {isExecutingTests ? (
            <div className="text-center py-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500 mx-auto mb-2"></div>
              <p className="text-gray-700">{currentStep}</p>
            </div>
          ) : testResults ? (
            <div className="space-y-4">
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <h3 className="font-semibold text-blue-800 mb-2">✓ Test Execution Completed</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Total Tests:</span> {testResults.summary.totalTests}
                  </div>
                  <div className="text-green-600">
                    <span className="font-medium">Passed:</span> {testResults.summary.passed}
                  </div>
                  <div className="text-red-600">
                    <span className="font-medium">Failed:</span> {testResults.summary.failed}
                  </div>
                  <div className="text-yellow-600">
                    <span className="font-medium">Errors:</span> {testResults.summary.errors}
                  </div>
                </div>
              </div>

              {/* Test Results Details */}
              <div className="space-y-2">
                {testResults.results.map((result, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-lg border ${
                      result.status === "passed"
                        ? "bg-green-50 border-green-200"
                        : result.status === "failed"
                          ? "bg-red-50 border-red-200"
                          : "bg-yellow-50 border-yellow-200"
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-medium">{result.title}</span>
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${
                          result.status === "passed"
                            ? "bg-green-100 text-green-800"
                            : result.status === "failed"
                              ? "bg-red-100 text-red-800"
                              : "bg-yellow-100 text-yellow-800"
                        }`}
                      >
                        {result.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{result.message}</p>
                    <p className="text-xs text-gray-500">Duration: {result.duration}ms</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <button
              onClick={executeTests}
              className="w-full py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              Execute Tests on Real Device
            </button>
          )}
        </div>
      )}

      {/* Reset Button */}
      {(extractedUI || generatedTests || testResults) && (
        <div className="text-center">
          <button
            onClick={resetAll}
            className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Start New Test Session
          </button>
        </div>
      )}
    </div>
  )
}
