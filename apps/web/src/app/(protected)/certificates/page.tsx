import { cookies } from "next/headers";
import { quizzesServerApi } from "@/features/quizzes/api/quizzes.api";
import { Card } from "@/shared/ui/primitives/Card";
import { Badge } from "@/shared/ui/primitives/Badge";
import { CopyVerifyLinkButton } from "@/features/quizzes/components/CopyVerifyLinkButton";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { Award } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default async function CertificatesPage() {
  const cookieHeader = (await cookies()).toString();
  const certificates = await quizzesServerApi.myCertificates(cookieHeader);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader icon={Award} title="My Certificates" description="Certificates you've earned by passing quizzes." />
      <div className="flex flex-col gap-3">
        {certificates.map((cert) => (
          <Card key={cert.id} variant="glass" className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-medium">{cert.quiz.title}</p>
              <p className="text-sm text-text-secondary">
                {cert.certificateNumber} · issued {new Date(cert.issuedAt).toLocaleDateString()}
                {cert.expiresAt
                  ? new Date(cert.expiresAt) <= new Date()
                    ? ` · expired ${new Date(cert.expiresAt).toLocaleDateString()}`
                    : ` · valid until ${new Date(cert.expiresAt).toLocaleDateString()}`
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="glass">{cert.quiz.category.name}</Badge>
              <CopyVerifyLinkButton certificateNumber={cert.certificateNumber} />
            </div>
          </Card>
        ))}
        {certificates.length === 0 && (
          <EmptyState
            title="No certificates yet"
            description="Pass a quiz to earn a certificate. Each one has a link anyone can use to verify it."
            action={{ label: "Browse quizzes", href: "/quizzes" }}
          />
        )}
      </div>
    </div>
  );
}
