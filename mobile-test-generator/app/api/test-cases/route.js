import { NextResponse } from "next/server"
import prisma from "../../../lib/database.js"

export async function GET(request) {
  try {
    console.log("GET /api/test-cases called")

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId")

    console.log("Project ID:", projectId)

    if (!projectId) {
      return NextResponse.json({ success: false, error: "Project ID is required" }, { status: 400 })
    }

    // Check if project exists
    const project = await prisma.project.findUnique({
      where: { id: projectId },
    })

    if (!project) {
      return NextResponse.json({ success: false, error: "Project not found" }, { status: 404 })
    }

    const testCases = await prisma.testCase.findMany({
      where: { projectId },
      include: {
        app: true,
      },
      orderBy: { createdAt: "desc" },
    })

    console.log("Found test cases:", testCases.length)

    // Parse steps from JSON strings
    const testCasesWithParsedSteps = testCases.map((testCase) => ({
      ...testCase,
      steps: testCase.steps ? JSON.parse(testCase.steps) : [],
    }))

    return NextResponse.json({ success: true, testCases: testCasesWithParsedSteps })
  } catch (error) {
    console.error("Error fetching test cases:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch test cases: " + error.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    console.log("POST /api/test-cases called")

    const body = await request.json()
    const { projectId, appId, name, description, steps } = body

    console.log("Creating test case:", { projectId, appId, name, stepsCount: steps?.length })

    if (!projectId || !appId || !name || !steps || steps.length === 0) {
      return NextResponse.json(
        { success: false, error: "Missing required fields: projectId, appId, name, steps" },
        { status: 400 },
      )
    }

    // Validate that the app exists
    const app = await prisma.app.findUnique({
      where: { id: appId },
    })

    if (!app) {
      return NextResponse.json({ success: false, error: "App not found" }, { status: 404 })
    }

    // Create test case
    const testCase = await prisma.testCase.create({
      data: {
        projectId,
        appId,
        name,
        description: description || "",
        steps: JSON.stringify(steps),
      },
      include: {
        app: true,
      },
    })

    console.log("Test case created:", testCase.id)

    // Parse steps back to object for response
    const testCaseWithParsedSteps = {
      ...testCase,
      steps: JSON.parse(testCase.steps),
    }

    return NextResponse.json({
      success: true,
      message: "Test case created successfully",
      testCase: testCaseWithParsedSteps,
    })
  } catch (error) {
    console.error("Error creating test case:", error)
    return NextResponse.json({ success: false, error: "Failed to create test case: " + error.message }, { status: 500 })
  }
}
