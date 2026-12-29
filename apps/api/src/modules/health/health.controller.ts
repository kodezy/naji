import { Controller, Get, Inject } from "@nestjs/common";

import { Public } from "../../shared/http/public-access.js";
import { HealthService } from "./health.service.js";

@Controller("health")
export class HealthController {
  constructor(@Inject(HealthService) private readonly health: HealthService) {}

  @Public()
  @Get()
  check(): Promise<void> {
    return this.health.check();
  }
}
