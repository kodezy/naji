import { Module } from "@nestjs/common";

import { RealtimeModule } from "../realtime/realtime.module.js";
import { ExportBuilder } from "./export.builder.js";
import { ExportController } from "./export.controller.js";
import { ExportQueue } from "./export.queue.js";
import { ExportRepository } from "./export.repository.js";
import { ExportService } from "./export.service.js";

@Module({
  imports: [RealtimeModule],
  controllers: [ExportController],
  providers: [ExportRepository, ExportBuilder, ExportService, ExportQueue],
})
export class ExportModule {}
