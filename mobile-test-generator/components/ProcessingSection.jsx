"use client"

import { useState } from "react"

const ProcessingSection = () => {
  const [extractionMethod, setExtractionMethod] = useState("ai")

  return (
    <div className="p-6 bg-white shadow rounded-lg">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">Processing Options</h2>

      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">Extraction Method</label>
        <select
          value={extractionMethod}
          onChange={(e) => setExtractionMethod(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        >
          <option value="ai">AI-Based Analysis (No setup required)</option>
          <option value="local-appium">Local Appium (Real device testing)</option>
          <option value="docker">Docker Container (Isolated environment)</option>
        </select>
      </div>

      {extractionMethod === "ai" && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h4 className="font-semibold text-blue-900 mb-2">🧠 AI-Based Analysis</h4>
          <p className="text-blue-800 text-sm mb-3">
            Leveraging advanced AI algorithms to analyze your app's UI and generate test code.
          </p>

          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
              <span>No device or emulator setup</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
              <span>Fast and efficient analysis</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
              <span>Production-ready test code</span>
            </div>
          </div>
        </div>
      )}

      {extractionMethod === "docker" && (
        <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <h4 className="font-semibold text-yellow-900 mb-2">🐳 Docker Container Extraction</h4>
          <p className="text-yellow-800 text-sm mb-3">
            Running UI extraction in an isolated Docker container for consistent results.
          </p>

          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
              <span>Isolated environment</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
              <span>Consistent results</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
              <span>Production-ready test code</span>
            </div>
          </div>
        </div>
      )}

      {extractionMethod === "local-appium" && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <h4 className="font-semibold text-green-900 mb-2">🚀 Local Appium Extraction</h4>
          <p className="text-green-800 text-sm mb-3">
            Using your local Appium installation for real device testing and UI extraction.
          </p>

          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              <span>Real device/emulator testing</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              <span>Actual UI hierarchy extraction</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              <span>Production-ready test code</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProcessingSection
