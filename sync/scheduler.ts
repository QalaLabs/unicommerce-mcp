import cron from "node-cron";
import { SyncConfig } from "./types.js";
import { SyncOrchestrator } from "./orchestrator.js";

export class SyncScheduler {
  private orchestrator: SyncOrchestrator;
  private config: SyncConfig;
  private cronJob: cron.ScheduledTask | null = null;
  private running = false;

  constructor(orchestrator: SyncOrchestrator, config: SyncConfig) {
    this.orchestrator = orchestrator;
    this.config = config;
  }

  start(): void {
    if (this.cronJob) {
      console.warn("Scheduler already running");
      return;
    }

    const schedule = this.config.sync.schedule;
    console.log(`Starting sync scheduler with cron: "${schedule}"`);

    this.cronJob = cron.schedule(schedule, async () => {
      if (this.running) {
        console.log("Previous sync still running, skipping");
        return;
      }
      this.running = true;
      try {
        await this.orchestrator.runFullSync();
      } catch (err) {
        console.error("Scheduled sync failed:", err);
      } finally {
        this.running = false;
      }
    });
  }

  stop(): void {
    if (this.cronJob) {
      this.cronJob.stop();
      this.cronJob = null;
    }
  }

  async runOnce(): Promise<void> {
    if (this.running) {
      console.log("Sync already running");
      return;
    }
    this.running = true;
    try {
      await this.orchestrator.runFullSync();
    } finally {
      this.running = false;
    }
  }
}
