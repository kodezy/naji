import {
  COMMUNITY_NETWORK_ICONS,
  type CommunitiesQuery,
  type CreateCommunityInput,
  type UpdateCommunityInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { invalidReference, notFound } from "../../shared/http/app-error.js";
import { dateRange } from "../../shared/prisma/date-range.js";
import { uniqueName } from "../../shared/prisma/unique-violation.js";
import { CommunitiesRepository } from "./communities.repository.js";
import { toCommunity, toCommunitySummary } from "./community.mapper.js";

const DUPLICATE_COMMUNITY = "A community with this name already exists";
const MISSING_CUSTOMER = "A customer does not exist";

@Injectable()
export class CommunitiesService {
  constructor(@Inject(CommunitiesRepository) private readonly communities: CommunitiesRepository) {}

  async list(userId: string, { q, from, to }: CommunitiesQuery) {
    const communities = await this.communities.list(userId, q);
    const customerIds = [...new Set(communities.flatMap(({ members }) => members.map(({ customer }) => customer.id)))];
    const totals = await this.communities.tradeTotals(userId, customerIds, dateRange(from, to));

    return communities.map((community) => toCommunitySummary(community, totals));
  }

  async create(userId: string, input: CreateCommunityInput) {
    const icon = input.icon ?? COMMUNITY_NETWORK_ICONS[input.network];

    const community = await uniqueName(() => this.communities.create(userId, { ...input, icon }), DUPLICATE_COMMUNITY);

    if (!community) {
      throw invalidReference(MISSING_CUSTOMER);
    }

    return toCommunity(community);
  }

  async update(userId: string, id: string, input: UpdateCommunityInput) {
    await this.find(userId, id);

    const community = await uniqueName(() => this.communities.update(userId, id, input), DUPLICATE_COMMUNITY);

    if (!community) {
      throw invalidReference(MISSING_CUSTOMER);
    }

    return toCommunity(community);
  }

  async remove(userId: string, id: string) {
    await this.find(userId, id);
    await this.communities.remove(userId, id);
  }

  private async find(userId: string, id: string) {
    const community = await this.communities.findOwned(userId, id);

    if (!community) {
      throw notFound();
    }

    return community;
  }
}
