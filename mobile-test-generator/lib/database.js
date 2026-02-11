import { PrismaClient } from "@prisma/client"

const globalForPrisma = globalThis

const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: ["error", "warn"],
  })

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma

// Test database connection
export async function testConnection() {
  try {
    await prisma.$connect()
    console.log("✅ Database connected successfully")
    return true
  } catch (error) {
    console.error("❌ Database connection failed:", error)
    return false
  }
}

// Initialize database tables if they don't exist
export async function initializeDatabase() {
  try {
    // Test basic operations
    await prisma.project.findMany({ take: 1 })
    console.log("✅ Database tables are ready")
    return true
  } catch (error) {
    console.error("❌ Database initialization failed:", error)
    console.log("💡 Please run: npx prisma migrate dev")
    return false
  }
}

export default prisma
