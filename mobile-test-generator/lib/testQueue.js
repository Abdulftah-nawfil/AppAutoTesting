import { Queue } from "bullmq"
import IORedis from "ioredis"

// Get Redis connection string from environment or use default
const redisUrl = process.env.REDIS_URL || "redis://localhost:6379"

// Create Redis connection
const connection = new IORedis(redisUrl)

// Create queue
export const testQueue = new Queue("test-execution", { connection })

export class TestQueueManager {
  constructor() {
    this.queue = testQueue
  }

  async addTestJob(testRunId, testCase, device, app) {
    try {
      const job = await this.queue.add(
        "execute-test",
        {
          testRunId,
          testCase,
          device,
          app,
          timestamp: new Date().toISOString(),
        },
        {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 2000,
          },
        },
      )

      console.log(`Test job added: ${job.id}`)
      return job
    } catch (error) {
      console.error("Error adding test job:", error)
      throw error
    }
  }

  async getJobStatus(jobId) {
    try {
      const job = await this.queue.getJob(jobId)
      if (!job) return null

      return {
        id: job.id,
        status: await job.getState(),
        progress: job.progress,
        data: job.data,
        returnvalue: job.returnvalue,
        failedReason: job.failedReason,
      }
    } catch (error) {
      console.error("Error getting job status:", error)
      return null
    }
  }

  async getQueueStats() {
    try {
      const waiting = await this.queue.getWaiting()
      const active = await this.queue.getActive()
      const completed = await this.queue.getCompleted()
      const failed = await this.queue.getFailed()

      return {
        waiting: waiting.length,
        active: active.length,
        completed: completed.length,
        failed: failed.length,
      }
    } catch (error) {
      console.error("Error getting queue stats:", error)
      return { waiting: 0, active: 0, completed: 0, failed: 0 }
    }
  }
}

export default TestQueueManager
