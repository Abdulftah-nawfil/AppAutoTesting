"use client"

import { useState } from "react"

export default function AITestResults({ testData, onRunTest, onReset }) {
  const [selectedTests, setSelectedTests] = useState(new Set())
  const [expandedTest, setExpandedTest] = useState(null)
  const [runningTests, setRunningTests] = useState(new Set())
  const [testResults, setTestResults] = useState({})

  const { testCases, aiSummary, extractedData, userPrompt } = testData

  const toggleTestSelection = (testId) => {
    setSelectedTests((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(testId)) {
        newSet.delete(testId)
      } else {
        newSet.add(testId)
      }
      return newSet
    })
  }

  const selectAllTests = () => {
    setSelectedTests(new Set(testCases.map((test) => test.id)))
  }

  const deselectAllTests = () => {
    setSelectedTests(new Set())
  }

  const runSelectedTests = async () => {
    const testsToRun = testCases.filter((test) => selectedTests.has(test.id))

    for (const test of testsToRun) {
      await runSingleTest(test)
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }

  const runSingleTest = async (testCase) => {
    setRunningTests((prev) => new Set([...prev, testCase.id]))

    try {
      const result = await onRunTest(testCase)
      setTestResults((prev) => ({
        ...prev,
        [testCase.id]: {
          status: result.success ? "passed" : "failed",
          message: result.message,
          duration: result.duration,
          timestamp: new Date().toISOString(),
        },
      }))
    } catch (error) {
      setTestResults((prev) => ({
        ...prev,
        [testCase.id]: {
          status: "error",
          message: error.message,
          timestamp: new Date().toISOString(),
        },
      }))
    } finally {
      setRunningTests((prev) => {
        const newSet = new Set(prev)
        newSet.delete(testCase.id)
        return newSet
      })
    }
  }

  const downloadTestCode = (testCase) => {
    const code = testCase.appiumCode || "// No code generated"
    const blob = new Blob([code], { type: "text/javascript" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${testCase.title.replace(/\s+/g, "_").toLowerCase()}.js`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const downloadAllTests = () => {
    const allCode = testCases
      .map((test) => `// ${test.title}\n// ${test.description}\n\n${test.appiumCode}\n\n`)
      .join("\n")

    const blob = new Blob([allCode], { type: "text/javascript" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${extractedData.appInfo.fileName.replace(/\.(apk|ipa)$/, "")}_all_tests.js`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const getPriorityColor = (priority) => {
    switch (priority) {
      case "High":
        return "bg-red-100 text-red-800 border-red-200"
      case "Medium":
        return "bg-yellow-100 text-yellow-800 border-yellow-200"
      case "Low":
        return "bg-green-100 text-green-800 border-green-200"
      default:
        return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const getResultIcon = (result) => {
    if (!result) return "○"
    switch (result.status) {
      case "passed":
        return "✓"
      case "failed":
        return "✗"
      case "error":
        return "⚠"
      default:
        return "○"
    }
  }

  const getResultColor = (result) => {
    if (!result) return "text-gray-400"
    switch (result.status) {
      case "passed":
        return "text-green-600"
      case "failed":
        return "text-red-600"
      case "error":
        return "text-yellow-600"
      default:
        return "text-gray-400"
    }
  }

  const getGenerationMethodBadge = () => {
    const method = aiSummary?.generatedBy || "ai"

    switch (method) {
      case "google":
        return <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">Google AI</span>
      case "openai":
        return <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">OpenAI</span>
      case "intelligent-fallback":
        return (
          <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-medium">
            Smart Fallback
          </span>
        )
      default:
        return (
          <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded-full text-xs font-medium">AI Generated</span>
        )
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl font-bold text-gray-900">AI-Generated Test Cases</h2>
              {getGenerationMethodBadge()}
            </div>
            <p className="text-gray-600">
              {testCases.length} intelligent test cases generated for{" "}
              <span className="font-medium">{extractedData.appInfo.fileName}</span>
            </p>
            {testData.warning && (
              <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-amber-800 text-sm">
                ⚠️ {testData.warning}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={downloadAllTests}
              className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              Download All
            </button>
            <button
              onClick={onReset}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:shadow-lg transition-all duration-200"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Generate New Tests
            </button>
          </div>
        </div>
      </div>

      {/* AI Summary */}
      {aiSummary && (
        <div className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-purple-900 mb-4 flex items-center gap-2">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
              />
            </svg>
            AI Analysis Summary
            {aiSummary.generatedBy === "intelligent-fallback" && (
              <span className="text-sm bg-purple-100 text-purple-700 px-2 py-1 rounded-full">
                Quota-Free Generation
              </span>
            )}
          </h3>

          <div className="grid md:grid-cols-3 gap-4 mb-4">
            <div className="bg-white rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-purple-600">{aiSummary.totalTests}</div>
              <div className="text-sm text-gray-600">Test Cases Generated</div>
            </div>
            <div className="bg-white rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">{aiSummary.coverageAreas?.length || 0}</div>
              <div className="text-sm text-gray-600">Coverage Areas</div>
            </div>
            <div className="bg-white rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-green-600">
                {extractedData.uiAnalysis?.complexityScore || "N/A"}
              </div>
              <div className="text-sm text-gray-600">App Complexity</div>
            </div>
          </div>

          {aiSummary.coverageAreas && (
            <div className="mb-4">
              <h4 className="font-medium text-purple-900 mb-2">Coverage Areas:</h4>
              <div className="flex flex-wrap gap-2">
                {aiSummary.coverageAreas.map((area, index) => (
                  <span key={index} className="px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm">
                    {area}
                  </span>
                ))}
              </div>
            </div>
          )}

          {aiSummary.recommendations && (
            <div>
              <h4 className="font-medium text-purple-900 mb-2">AI Recommendations:</h4>
              <ul className="space-y-1">
                {aiSummary.recommendations.map((rec, index) => (
                  <li key={index} className="text-purple-800 text-sm flex items-start gap-2">
                    <span className="text-purple-600 mt-1">•</span>
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {aiSummary.generatedBy === "intelligent-fallback" && (
            <div className="mt-4 p-3 bg-purple-100 rounded-lg">
              <p className="text-sm text-purple-800">
                <strong>💡 Smart Fallback:</strong> These test cases were generated using our intelligent fallback
                system when AI quota was exceeded. The tests are still comprehensive and production-ready!
              </p>
            </div>
          )}
        </div>
      )}

      {/* User Prompt Display */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
        <h3 className="font-semibold text-blue-900 mb-2">Your Test Requirements:</h3>
        <p className="text-blue-800 italic">"{userPrompt}"</p>
      </div>

      {/* Test Controls */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="text-gray-700">
              Selected: {selectedTests.size} of {testCases.length}
            </span>
            <div className="flex gap-2">
              <button
                onClick={selectAllTests}
                className="px-3 py-1 text-sm border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
              >
                Select All
              </button>
              <button
                onClick={deselectAllTests}
                className="px-3 py-1 text-sm border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
              >
                Deselect All
              </button>
            </div>
          </div>

          <button
            onClick={runSelectedTests}
            disabled={selectedTests.size === 0 || runningTests.size > 0}
            className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Run Selected Tests ({selectedTests.size})
          </button>
        </div>
      </div>

      {/* Test Cases */}
      <div className="space-y-4">
        {testCases.map((testCase, index) => {
          const isRunning = runningTests.has(testCase.id)
          const result = testResults[testCase.id]
          const isSelected = selectedTests.has(testCase.id)
          const isExpanded = expandedTest === testCase.id

          return (
            <div
              key={testCase.id}
              className={`bg-white rounded-xl shadow-lg overflow-hidden transition-all ${
                isSelected ? "ring-2 ring-blue-500" : ""
              }`}
            >
              <div className="p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 flex-1">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleTestSelection(testCase.id)}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 mt-1"
                    />

                    <span className={`text-lg font-mono ${getResultColor(result)}`}>
                      {isRunning ? "◐" : getResultIcon(result)}
                    </span>

                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-gray-900">{testCase.title}</h3>
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium border ${getPriorityColor(testCase.priority)}`}
                        >
                          {testCase.priority}
                        </span>
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                          {testCase.category}
                        </span>
                        {testCase.aiGenerated && (
                          <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded-full text-xs font-medium">
                            AI Generated
                          </span>
                        )}
                      </div>
                      <p className="text-gray-600 mb-3">{testCase.description}</p>
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span className="flex items-center gap-1">
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                            />
                          </svg>
                          Est. {testCase.estimatedTime}
                        </span>
                        <span className="flex items-center gap-1">
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                            />
                          </svg>
                          Test #{index + 1}
                        </span>
                        {result && (
                          <span className={`text-xs ${getResultColor(result)}`}>
                            {result.message} {result.duration && `(${result.duration}ms)`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setExpandedTest(isExpanded ? null : testCase.id)}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      {isExpanded ? "Collapse" : "View Details"}
                    </button>
                    <button
                      onClick={() => runSingleTest(testCase)}
                      disabled={isRunning}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isRunning ? "Running..." : "Run Test"}
                    </button>
                  </div>
                </div>

                {isRunning && (
                  <div className="mt-4 flex items-center gap-2 text-sm text-blue-600">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                    Executing test on device...
                  </div>
                )}

                {isExpanded && (
                  <div className="mt-6 pt-6 border-t border-gray-200 space-y-6">
                    {/* Test Steps */}
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                        <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                          />
                        </svg>
                        Test Steps
                      </h4>
                      <ol className="space-y-2">
                        {testCase.steps.map((step, stepIndex) => (
                          <li key={stepIndex} className="flex items-start gap-3">
                            <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-800 rounded-full flex items-center justify-center text-sm font-medium">
                              {stepIndex + 1}
                            </span>
                            <span className="text-gray-700 leading-relaxed">{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    {/* Expected Result */}
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                        <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        Expected Result
                      </h4>
                      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                        <p className="text-green-800 leading-relaxed">{testCase.expectedResult}</p>
                      </div>
                    </div>

                    {/* Appium Code */}
                    {testCase.appiumCode && (
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                          <svg
                            className="h-5 w-5 text-purple-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
                            />
                          </svg>
                          Generated Appium Code
                        </h4>
                        <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
                          <pre className="text-green-400 text-sm">
                            <code>{testCase.appiumCode}</code>
                          </pre>
                        </div>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3 pt-4 border-t border-gray-100">
                      <button
                        onClick={() => downloadTestCode(testCase)}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                          />
                        </svg>
                        Download Code
                      </button>
                      <button className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors">
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z"
                          />
                        </svg>
                        Share Test
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {testCases.length === 0 && (
        <div className="bg-white rounded-xl shadow-lg p-12 text-center">
          <svg className="h-16 w-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9.172 16.172a4 4 0 015.656 0M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No test cases generated</h3>
          <p className="text-gray-600">Please try generating tests again with different requirements.</p>
        </div>
      )}
    </div>
  )
}
