import { TestQueueManager } from "./testQueue.js"

class EnhancedTestQueueManager extends TestQueueManager {
  constructor() {
    super()
    this.executionStatus = new Map()
  }

  async addSequentialTestExecution(testCaseIds, deviceId, projectId) {
    try {
      console.log("🔄 Adding sequential test execution to queue:", {
        testCaseIds,
        deviceId,
        projectId,
      })

      const executionId = `seq_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

      // Add each test case as a separate job with sequence information
      const jobs = []

      for (let i = 0; i < testCaseIds.length; i++) {
        const testCaseId = testCaseIds[i]

        const job = await this.queue.add(
          "execute-sequential-test",
          {
            executionId,
            testCaseId,
            deviceId,
            projectId,
            sequenceIndex: i,
            totalInSequence: testCaseIds.length,
            timestamp: new Date().toISOString(),
          },
          {
            attempts: 3,
            backoff: {
              type: "exponential",
              delay: 2000,
            },
            delay: i * 5000, // Delay each job by 5 seconds to ensure sequential execution
          },
        )

        jobs.push(job)
      }

      // Track the execution
      this.executionStatus.set(executionId, {
        totalJobs: testCaseIds.length,
        completedJobs: 0,
        failedJobs: 0,
        startTime: new Date(),
        jobs: jobs.map((j) => j.id),
        status: "running",
      })

      console.log(`✅ Sequential execution queued: ${executionId} with ${jobs.length} jobs`)
      return { executionId, jobs }
    } catch (error) {
      console.error("Error adding sequential test execution:", error)
      throw error
    }
  }

  async getSequentialExecutionStatus(executionId) {
    try {
      const execution = this.executionStatus.get(executionId)
      if (!execution) return null

      // Check status of all jobs in the execution
      const jobStatuses = await Promise.all(
        execution.jobs.map(async (jobId) => {
          const job = await this.queue.getJob(jobId)
          if (!job) return { id: jobId, status: "unknown" }

          return {
            id: job.id,
            status: await job.getState(),
            progress: job.progress,
            data: job.data,
            returnvalue: job.returnvalue,
            failedReason: job.failedReason,
          }
        }),
      )

      const completedJobs = jobStatuses.filter((j) => j.status === "completed").length
      const failedJobs = jobStatuses.filter((j) => j.status === "failed").length
      const runningJobs = jobStatuses.filter((j) => j.status === "active" || j.status === "waiting").length

      // Update execution status
      execution.completedJobs = completedJobs
      execution.failedJobs = failedJobs

      if (completedJobs + failedJobs === execution.totalJobs) {
        execution.status = failedJobs > 0 ? "completed_with_failures" : "completed"
        execution.endTime = new Date()
      } else if (runningJobs > 0) {
        execution.status = "running"
      }

      return {
        ...execution,
        jobStatuses,
        progress: Math.round(((completedJobs + failedJobs) / execution.totalJobs) * 100),
      }
    } catch (error) {
      console.error("Error getting sequential execution status:", error)
      return null
    }
  }

  async getAllActiveExecutions() {
    try {
      const activeExecutions = []

      for (const [executionId, execution] of this.executionStatus.entries()) {
        if (execution.status === "running") {
          const status = await this.getSequentialExecutionStatus(executionId)
          if (status) {
            activeExecutions.push({ executionId, ...status })
          }
        }
      }

      return activeExecutions
    } catch (error) {
      console.error("Error getting active executions:", error)
      return []
    }
  }
}

export default EnhancedTestQueueManager
