import { Injectable, Logger } from "@nestjs/common";
import { ASSESSMENT_RULES } from "@packetpulse/types";
import { PrismaService } from "../../../../prisma/prisma.service";
import { NotificationsService } from "../../../notifications";

const DAY_MS = 24 * 60 * 60 * 1000;

// "Validity: 24 months; a reminder 60 days before expiry." Sends one reminder per certificate,
// through the notification service (in-app row, then the dispatcher decides the email under the
// member's preferences, quiet hours and daily cap).
@Injectable()
export class CertificateExpiryService {
  private readonly logger = new Logger(CertificateExpiryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Certificates that expire within the reminder period, have not expired yet and were not reminded. */
  async sendDueReminders(now: Date): Promise<number> {
    const horizon = new Date(now.getTime() + ASSESSMENT_RULES.reminderDaysBeforeExpiry * DAY_MS);
    const due = await this.prisma.certificate.findMany({
      where: { revokedAt: null, expiryReminderSentAt: null, expiresAt: { gt: now, lte: horizon } },
      include: { quiz: { select: { id: true, title: true } } },
      take: 500,
    });
    let sent = 0;
    for (const cert of due) {
      try {
        // The idempotency key makes a retry after a crash enqueue the same notification, not a second one.
        await this.notifications.notify(
          cert.userId,
          "badge_expiry",
          {
            certificateId: cert.id,
            certificateNumber: cert.certificateNumber,
            quizId: cert.quiz.id,
            quizTitle: cert.quiz.title,
            expiresAt: cert.expiresAt!.toISOString(),
            daysLeft: Math.ceil((cert.expiresAt!.getTime() - now.getTime()) / DAY_MS),
          },
          `certificate-expiry-${cert.id}`,
        );
        const marked = await this.prisma.certificate.updateMany({ where: { id: cert.id, expiryReminderSentAt: null }, data: { expiryReminderSentAt: now } });
        sent += marked.count;
      } catch (err) {
        this.logger.error(`Expiry reminder for certificate ${cert.id} failed: ${(err as Error).message}`);
      }
    }
    return sent;
  }
}
