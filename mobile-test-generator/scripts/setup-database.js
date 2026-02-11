const { execSync } = require("child_process")
const fs = require("fs")
const path = require("path")

console.log("🚀 Setting up Mobile Test Generator Database...")

// Create necessary directories
const dirs = ["uploads", "temp", "logs"]
dirs.forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
    console.log(`📁 Created directory: ${dir}`)
  }
})

try {
  console.log("📦 Installing dependencies...")
  execSync("npm install", { stdio: "inherit" })

  console.log("🔧 Generating Prisma client...")
  execSync("npx prisma generate", { stdio: "inherit" })

  console.log("🗄️ Pushing database schema...")
  execSync("npx prisma db push", { stdio: "inherit" })

  console.log("✅ Database setup complete!")
  console.log("")
  console.log("Your database now has the following tables:")
  console.log("- projects")
  console.log("- apps")
  console.log("- test_cases")
  console.log("- test_runs")
  console.log("- devices")
  console.log("")
  console.log("🚀 You can now start the development server with: npm run dev")
} catch (error) {
  console.error("❌ Setup failed:", error.message)
  console.log("")
  console.log("Troubleshooting:")
  console.log("1. Make sure PostgreSQL is running")
  console.log("2. Verify your DATABASE_URL in .env.local")
  console.log("3. Check database permissions")
  process.exit(1)
}
