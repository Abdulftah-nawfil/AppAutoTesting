const { execSync } = require("child_process")
const fs = require("fs")
const path = require("path")

console.log("🚀 Setting up database...")

// Check if .env.local exists
const envPath = path.join(process.cwd(), ".env.local")
if (!fs.existsSync(envPath)) {
  console.log("📝 Creating .env.local file...")
  const envContent = `# Database
DATABASE_URL="postgresql://username:password@localhost:5432/mobile_test_generator"

# Optional: For development, you can use a local SQLite database instead
# DATABASE_URL="file:./dev.db"

# Other environment variables
UPLOAD_DIR="./uploads"
TEMP_DIR="./temp"
APPIUM_HOST="localhost"
APPIUM_PORT="4723"
`

  fs.writeFileSync(envPath, envContent)
  console.log("✅ .env.local created. Please update DATABASE_URL with your database credentials.")
  console.log("")
  console.log("For quick setup, you can use SQLite by uncommenting the SQLite DATABASE_URL line.")
  process.exit(0)
}

try {
  console.log("📦 Generating Prisma client...")
  execSync("npx prisma generate", { stdio: "inherit" })

  console.log("🗄️ Pushing database schema...")
  execSync("npx prisma db push", { stdio: "inherit" })

  console.log("✅ Database setup complete!")
  console.log("")
  console.log("You can now start the development server with: npm run dev")
} catch (error) {
  console.error("❌ Database setup failed:", error.message)
  console.log("")
  console.log("Please make sure:")
  console.log("1. Your database is running")
  console.log("2. DATABASE_URL in .env.local is correct")
  console.log("3. You have the necessary permissions")
  process.exit(1)
}
