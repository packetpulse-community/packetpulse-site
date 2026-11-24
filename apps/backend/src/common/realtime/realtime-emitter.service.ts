import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SupabaseClient } from "@supabase/supabase-js";
import { EVENT_BUS, type EventBus } from "./event-bus";
import { SUPABASE_CLIENT } from "../supabase/supabase-client.provider";

export const REALTIME_CHANNEL = "realtime:events";

export interface RealtimeEvent {
  userId: string;
  event: string;
  payload: unknown;
}

// Thin publish-only interface other modules' BullMQ processors depend on — keeps
// them decoupled from the realtime module's gateway internals (plan §5).
//
// PLATFORM_MODE=docker: publishes on the EventBus: Redis pub/sub when Redis mode is on (so this stays correct once the backend is scaled to multiple
// stateless replicas, plan §3), in-process when Redis mode is off (one instance). RealtimeGateway subscribes
// and fans out to Socket.IO.
//
// PLATFORM_MODE=supabase: broadcasts directly on a per-user Supabase Realtime
// channel instead — the frontend subscribes to that channel with supabase-js
// rather than connecting to this backend's /ws gateway at all (platform-mode plan §3).
@Injectable()
export class RealtimeEmitterService {
  constructor(
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient | null,
    private readonly config: ConfigService,
  ) {}

  async emit(userId: string, event: string, payload: unknown) {
    if (this.config.get<string>("PLATFORM_MODE") === "supabase" && this.supabase) {
      const channel = this.supabase.channel(`user:${userId}`);
      await channel.send({ type: "broadcast", event, payload });
      await this.supabase.removeChannel(channel);
      return;
    }

    const message: RealtimeEvent = { userId, event, payload };
    await this.bus.publish(REALTIME_CHANNEL, JSON.stringify(message));
  }
}
