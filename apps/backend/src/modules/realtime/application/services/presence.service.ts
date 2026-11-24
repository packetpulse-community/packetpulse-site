import { Inject, Injectable } from "@nestjs/common";
import { PRESENCE_STORE, type PresenceStore } from "../../../../common/realtime/event-bus";

@Injectable()
export class PresenceService {
  constructor(@Inject(PRESENCE_STORE) private readonly store: PresenceStore) {}

  async onlineUserIds(): Promise<string[]> {
    return this.store.members();
  }

  async onlineCount(): Promise<number> {
    return this.store.count();
  }
}
