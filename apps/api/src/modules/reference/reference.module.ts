import { Module } from "@nestjs/common";

import { ReferenceController } from "./reference.controller.js";
import { ReferenceRepository } from "./reference.repository.js";
import { ReferenceCatalogService } from "./reference.service.js";

@Module({
  controllers: [ReferenceController],
  providers: [ReferenceRepository, ReferenceCatalogService],
  exports: [ReferenceCatalogService],
})
export class ReferenceModule {}
