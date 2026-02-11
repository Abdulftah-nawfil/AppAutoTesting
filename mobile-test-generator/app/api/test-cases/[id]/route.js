import { NextResponse } from "next/server"
import prisma from "../../../../lib/database.js"

export async function PUT(request, { params }) {
  try {
    console.log("PUT /api/test-cases/[id] called")

    const { id } = params
    const body = await request.json()
    const { projectId, appId, name, description, steps } = body

    console.log("Updating test case:", { id, projectId, appId, name, stepsCount: steps?.length })

    if (!projectId || !appId || !name || !steps || steps.length === 0) {
      return NextResponse.json(
        { success: false, error: "Missing required fields: projectId, appId, name, steps" },
        { status: 400 },
      )
    }

    // Check if test case exists
    const existingTestCase = await prisma.testCase.findUnique({
      where: { id },
    })

    if (!existingTestCase) {
      return NextResponse.json({ success: false, error: "Test case not found" }, { status: 404 })
    }

    // Validate that the app exists
    const app = await prisma.app.findUnique({
      where: { id: appId },
    })

    if (!app) {
      return NextResponse.json({ success: false, error: "App not found" }, { status: 404 })
    }

    // Update test case
    const testCase = await prisma.testCase.update({
      where: { id },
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

    console.log("Test case updated:", testCase.id)

    // Parse steps back to object for response
    const testCaseWithParsedSteps = {
      ...testCase,
      steps: JSON.parse(testCase.steps),
    }

    return NextResponse.json({
      success: true,
      message: "Test case updated successfully",
      testCase: testCaseWithParsedSteps,
    })
  } catch (error) {
    console.error("Error updating test case:", error)
    return NextResponse.json({ success: false, error: "Failed to update test case: " + error.message }, { status: 500 })
  }
}

export async function DELETE(request, { params }) {
  try {
    console.log("DELETE /api/test-cases/[id] called")

    const { id } = params

    console.log("Deleting test case:", id)

    // Check if test case exists
    const existingTestCase = await prisma.testCase.findUnique({
      where: { id },
    })

    if (!existingTestCase) {
      return NextResponse.json({ success: false, error: "Test case not found" }, { status: 404 })
    }

    // Delete test case
    await prisma.testCase.delete({
      where: { id },
    })

    console.log("Test case deleted:", id)

    return NextResponse.json({
      success: true,
      message: "Test case deleted successfully",
    })
  } catch (error) {
    console.error("Error deleting test case:", error)
    return NextResponse.json({ success: false, error: "Failed to delete test case: " + error.message }, { status: 500 })
  }
}
