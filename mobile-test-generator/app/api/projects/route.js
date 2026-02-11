import { NextResponse } from "next/server"
import prisma from "../../../lib/database.js"

export async function GET() {
  try {
    console.log("Fetching projects...")
    const projects = await prisma.project.findMany({
      include: {
        _count: {
          select: {
            apps: true,
            testCases: true,
            testRuns: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    console.log(`Found ${projects.length} projects`)
    return NextResponse.json({ success: true, projects })
  } catch (error) {
    console.error("Error fetching projects:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch projects: " + error.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const data = await request.json()
    console.log("Creating project with data:", data)

    if (!data.name || !data.name.trim()) {
      return NextResponse.json({ success: false, error: "Project name is required" }, { status: 400 })
    }

    const project = await prisma.project.create({
      data: {
        name: data.name.trim(),
        description: data.description?.trim() || "",
      },
    })

    console.log("Project created successfully:", project.id)
    return NextResponse.json({ success: true, project })
  } catch (error) {
    console.error("Error creating project:", error)
    return NextResponse.json({ success: false, error: "Failed to create project: " + error.message }, { status: 500 })
  }
}
