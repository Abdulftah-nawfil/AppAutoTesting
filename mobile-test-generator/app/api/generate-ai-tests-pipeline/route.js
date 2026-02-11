import { NextResponse } from "next/server"
import GoogleAIService from "../../../utils/googleAIService"

export async function POST(request) {
  try {
    const { uiStructure, appInfo, userPrompt, extractionId } = await request.json()

    if (!uiStructure || !userPrompt || !appInfo) {
      return NextResponse.json({ success: false, error: "Missing required data for test generation" }, { status: 400 })
    }

    console.log(`Generating AI tests for extraction: ${extractionId}`)

    // Initialize Google AI service
    const aiService = new GoogleAIService()

    // Generate test cases using the enhanced prompt
    const aiResponse = await aiService.generateTestCases(uiStructure, userPrompt, appInfo)

    // Enhance test cases with real element information
    const enhancedTestCases =
      aiResponse.testCases?.map((testCase) => ({
        ...testCase,
        extractionId,
        realUIBased: true,
        platform: appInfo.platform,
        packageName: appInfo.packageName,
        generatedAt: new Date().toISOString(),
      })) || []

    return NextResponse.json({
      success: true,
      testCases: enhancedTestCases,
      analysis: {
        uiComplexity: uiStructure.elementCount > 50 ? "High" : uiStructure.elementCount > 20 ? "Medium" : "Low",
        testingRecommendations: [
          "Test with real UI elements extracted from app",
          "Focus on interactive elements identified",
          "Validate navigation flows between screens",
          "Test input validation with real form fields",
        ],
        coverageAreas: this.extractCoverageAreas(uiStructure, userPrompt),
        extractionMethod: "custom-pipeline",
      },
      metadata: {
        extractionId,
        uiElementCount: uiStructure.elementCount,
        interactiveElementCount: uiStructure.interactiveElementCount,
        screensAnalyzed: uiStructure.totalScreensFound,
        generatedBy: "google-ai-pipeline",
      },
    })
  } catch (error) {
    console.error("Pipeline test generation error:", error)
    return NextResponse.json(
      {
        success: false,
        error: `Test generation failed: ${error.message}`,
        details: error.stack,
      },
      { status: 500 },
    )
  }
}

function extractCoverageAreas(uiStructure, userPrompt) {
  const areas = []
  const prompt = userPrompt.toLowerCase()

  // Analyze UI structure
  if (uiStructure.currentScreen?.elements?.some((e) => e.editable || e.className?.includes("EditText"))) {
    areas.push("Form Validation")
  }

  if (uiStructure.currentScreen?.elements?.some((e) => e.clickable && e.className?.includes("Button"))) {
    areas.push("Button Interactions")
  }

  if (uiStructure.totalScreensFound > 1) {
    areas.push("Navigation Testing")
  }

  // Analyze user prompt
  if (prompt.includes("login") || prompt.includes("auth")) areas.push("Authentication")
  if (prompt.includes("form") || prompt.includes("input")) areas.push("Input Validation")
  if (prompt.includes("navigation") || prompt.includes("menu")) areas.push("Navigation")
  if (prompt.includes("ui") || prompt.includes("interface")) areas.push("UI Testing")

  areas.push("Functional Testing") // Always include basic functional testing

  return [...new Set(areas)] // Remove duplicates
}
