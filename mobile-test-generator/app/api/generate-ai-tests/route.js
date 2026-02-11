import { NextResponse } from "next/server"
import { GoogleGenerativeAI } from "@google/generative-ai"

export async function POST(request) {
  try {
    const { uiStructure, userPrompt, packageInfo, deviceInfo } = await request.json()

    if (!uiStructure) {
      return NextResponse.json({ success: false, error: "UI structure is required" }, { status: 400 })
    }

    console.log("🤖 Generating AI test cases...")

    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY)
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" })

    const aiPrompt = `
You are an expert mobile test automation engineer. Generate comprehensive test cases for a mobile app.

APP INFORMATION:
- Package: ${packageInfo?.packageName || "Unknown"}
- Platform: ${packageInfo?.platform || "Android"}
- Device: ${deviceInfo?.deviceId || "Unknown"}

UI STRUCTURE:
${JSON.stringify(uiStructure, null, 2)}

USER REQUEST:
${userPrompt || "Generate comprehensive test cases covering the app's main functionality"}

Generate 3-5 comprehensive test cases that cover the app's functionality. Each test case should include realistic steps that can be automated.

Return ONLY a valid JSON response with this exact structure:
{
  "testCases": [
    {
      "name": "Test Case Name",
      "description": "Detailed description of what this test validates",
      "priority": "High|Medium|Low",
      "category": "Authentication|Navigation|Validation|Functional|UI",
      "expectedResult": "Expected outcome when test passes",
      "steps": [
        {
          "action": "tap|input|swipe|wait|verify",
          "target": "Element identifier (text, resourceId, or description)",
          "value": "Input value if action is input",
          "description": "What this step does"
        }
      ]
    }
  ]
}

Focus on realistic, actionable test steps based on the actual UI elements found.
`

    const result = await model.generateContent(aiPrompt)
    const response = await result.response
    let text = response.text()

    console.log("🤖 AI response received")

    // Clean the response to extract JSON
    text = text.replace(/```json\n?/g, "").replace(/```\n?/g, "")

    // Parse the AI response
    let parsedResponse
    try {
      parsedResponse = JSON.parse(text)
    } catch (parseError) {
      console.error("Failed to parse AI response:", parseError)
      return NextResponse.json({
        success: false,
        error: "Failed to parse AI response: " + parseError.message,
      })
    }

    // Validate response
    if (!parsedResponse.testCases || !Array.isArray(parsedResponse.testCases)) {
      return NextResponse.json({
        success: false,
        error: "Invalid response format from AI",
      })
    }

    // Enhance test cases with metadata
    const enhancedTestCases = parsedResponse.testCases.map((testCase, index) => ({
      ...testCase,
      id: `ai_test_${Date.now()}_${index}`,
      platform: packageInfo?.platform || "Android",
      appPackage: packageInfo?.packageName || "Unknown",
      automationReady: true,
      aiGenerated: true,
      generatedBy: "gemini-ai",
      createdAt: new Date().toISOString(),
    }))

    console.log(`✅ Generated ${enhancedTestCases.length} AI test cases`)

    return NextResponse.json({
      success: true,
      testCases: enhancedTestCases,
      count: enhancedTestCases.length,
    })
  } catch (error) {
    console.error("❌ AI test generation error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}
