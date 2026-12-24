import { type Connection, mcpLevel } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { notFound } from "../../../shared/http/app-error.js";
import { ConnectionsRepository } from "./connections.repository.js";

@Injectable()
export class ConnectionsService {
  constructor(@Inject(ConnectionsRepository) private readonly connections: ConnectionsRepository) {}

  async list(userId: string): Promise<Connection[]> {
    const consents = await this.connections.listConsents(userId);

    return consents.flatMap((consent) => {
      const level = mcpLevel(consent.scopes);

      if (level === null) {
        return [];
      }

      return [
        {
          id: consent.clientId,
          name: consent.oauthClient.name ?? consent.clientId,
          level,
          connectedAt: (consent.createdAt ?? consent.updatedAt ?? new Date(0)).toISOString(),
        },
      ];
    });
  }

  async disconnect(userId: string, clientId: string): Promise<void> {
    if (!(await this.connections.revoke(userId, clientId))) {
      throw notFound();
    }
  }

  disconnectAll(userId: string): Promise<void> {
    return this.connections.revokeAll(userId);
  }
}
