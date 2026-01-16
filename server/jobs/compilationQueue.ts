import { EventEmitter } from "events";

interface CompilationJob {
  id: string;
  projectId: string;
  type: "preview" | "valentine";
  status: "pending" | "processing" | "completed" | "failed";
  progress: number;
  error?: string;
  result?: {
    previewUrl: string;
    videoCount: number;
    totalDuration?: number;
  };
  createdAt: Date;
  completedAt?: Date;
}

class CompilationQueue extends EventEmitter {
  private jobs: Map<string, CompilationJob> = new Map();
  private processing: boolean = false;
  private queue: string[] = [];

  addJob(projectId: string, type: "preview" | "valentine"): string {
    const id = `${projectId}-${type}-${Date.now()}`;
    const job: CompilationJob = {
      id,
      projectId,
      type,
      status: "pending",
      progress: 0,
      createdAt: new Date(),
    };
    this.jobs.set(id, job);
    this.queue.push(id);
    this.emit("jobAdded", job);
    this.processNext();
    return id;
  }

  getJob(id: string): CompilationJob | undefined {
    return this.jobs.get(id);
  }

  getJobsByProject(projectId: string): CompilationJob[] {
    return Array.from(this.jobs.values()).filter(
      (job) => job.projectId === projectId
    );
  }

  updateJob(id: string, update: Partial<CompilationJob>): void {
    const job = this.jobs.get(id);
    if (job) {
      Object.assign(job, update);
      this.emit("jobUpdated", job);
    }
  }

  async processNext(): Promise<void> {
    if (this.processing || this.queue.length === 0) return;

    this.processing = true;
    const jobId = this.queue.shift()!;
    const job = this.jobs.get(jobId);

    if (!job) {
      this.processing = false;
      return this.processNext();
    }

    this.updateJob(jobId, { status: "processing" });
    this.emit("jobStarted", job);

    try {
      await this.executeJob(job);
      this.updateJob(jobId, {
        status: "completed",
        progress: 100,
        completedAt: new Date(),
      });
      this.emit("jobCompleted", job);
    } catch (error) {
      this.updateJob(jobId, {
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown error",
        completedAt: new Date(),
      });
      this.emit("jobFailed", job);
    }

    this.processing = false;
    
    this.cleanupOldJobs();
    
    this.processNext();
  }

  private async executeJob(job: CompilationJob): Promise<void> {
    this.emit("executeJob", job);
  }

  private cleanupOldJobs(): void {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const entries = Array.from(this.jobs.entries());
    entries.forEach(([id, job]) => {
      if (job.completedAt && job.completedAt < oneHourAgo) {
        this.jobs.delete(id);
      }
    });
  }

  getQueueStatus(): {
    pending: number;
    processing: number;
    completed: number;
    failed: number;
  } {
    const jobs = Array.from(this.jobs.values());
    return {
      pending: jobs.filter((j) => j.status === "pending").length,
      processing: jobs.filter((j) => j.status === "processing").length,
      completed: jobs.filter((j) => j.status === "completed").length,
      failed: jobs.filter((j) => j.status === "failed").length,
    };
  }
}

export const compilationQueue = new CompilationQueue();
export type { CompilationJob };
