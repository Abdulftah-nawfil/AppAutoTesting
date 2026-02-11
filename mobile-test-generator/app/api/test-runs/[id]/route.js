import { NextResponse } from "next/server"
import prisma from "../../../../lib/database.js"

export async function GET(request, { params }) {
  try {
    const { id } = params

    console.log("📊 Fetching test run:", id)

    const testRun = await prisma.testRun.findUnique({
      where: { id },
      include: {
        testCase: {
          include: {
            app: true,
          },
        },
        device: true,
      },
    })

    if (!testRun) {
      return NextResponse.json({ success: false, error: "Test run not found" }, { status: 404 })
    }

    console.log("📊 Found test run:", testRun.id, "Status:", testRun.status)

    // Parse JSON fields safely
    let parsedTestRun
    try {
      parsedTestRun = {
        ...testRun,
        result: testRun.result ? JSON.parse(testRun.result) : null,
        screenshots: testRun.screenshots ? JSON.parse(testRun.screenshots) : null,
      }
    } catch (parseError) {
      console.error("Error parsing test run data:", parseError)
      parsedTestRun = {
        ...testRun,
        result: { error: "Failed to parse result data" },
        screenshots: null,
      }
    }

    return NextResponse.json({ success: true, testRun: parsedTestRun })
  } catch (error) {
    console.error("❌ Error fetching test run:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch test run: " + error.message }, { status: 500 })
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = params

    console.log("🗑️ Deleting test run:", id)

    const testRun = await prisma.testRun.findUnique({
      where: { id },
    })

    if (!testRun) {
      return NextResponse.json({ success: false, error: "Test run not found" }, { status: 404 })
    }

    await prisma.testRun.delete({
      where: { id },
    })

    console.log("✅ Test run deleted successfully:", id)

    return NextResponse.json({ success: true, message: "Test run deleted successfully" })
  } catch (error) {
    console.error("❌ Error deleting test run:", error)
    return NextResponse.json({ success: false, error: "Failed to delete test run: " + error.message }, { status: 500 })
  }
}
