import { Inject, Injectable, type MessageEvent, type OnModuleDestroy } from "@nestjs/common";
import { merge, Observable, Subject, timer } from "rxjs";
import { map, takeUntil } from "rxjs/operators";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";

type Listener = () => void;

@Injectable()
export class RealtimeService implements OnModuleDestroy {
  private readonly listeners = new Map<string, Set<Listener>>();
  private readonly shutdown = new Subject<void>();

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  onModuleDestroy(): void {
    this.shutdown.next();
  }

  notify(userId: string): void {
    for (const listener of this.listeners.get(userId) ?? []) {
      listener();
    }
  }

  stream(userId: string): Observable<MessageEvent> {
    const { heartbeatMs, lifetimeMs } = this.config.realtime;
    const changes = new Observable<MessageEvent>((subscriber) => {
      const listener = () => subscriber.next({ data: "change" });
      const set = this.listeners.get(userId) ?? new Set<Listener>();

      set.add(listener);
      this.listeners.set(userId, set);

      return () => {
        set.delete(listener);

        if (set.size === 0) {
          this.listeners.delete(userId);
        }
      };
    });
    const heartbeat = timer(heartbeatMs, heartbeatMs).pipe(map((): MessageEvent => ({ type: "heartbeat", data: "" })));

    return merge(changes, heartbeat).pipe(takeUntil(merge(timer(lifetimeMs), this.shutdown)));
  }
}
