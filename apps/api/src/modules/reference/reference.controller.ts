import { type ReferenceAssetsQuery, referenceAssetsQuerySchema } from "@naji/schemas";
import { Controller, Get, Inject, Param, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { ReferenceCatalogService } from "./reference.service.js";

@Controller("reference")
export class ReferenceController {
  constructor(@Inject(ReferenceCatalogService) private readonly reference: ReferenceCatalogService) {}

  @Get("games")
  games() {
    return this.reference.listGames();
  }

  @Get("games/:id/servers")
  servers(@Param("id") id: string) {
    return this.reference.listServers(id);
  }

  @Get("games/:id/services")
  services(@Param("id") id: string) {
    return this.reference.listServices(id);
  }

  @Get("games/:id/assets")
  assets(
    @Param("id") id: string,
    @Query(new ZodValidationPipe(referenceAssetsQuerySchema)) query: ReferenceAssetsQuery,
  ) {
    return this.reference.searchAssets(id, query.q);
  }
}
