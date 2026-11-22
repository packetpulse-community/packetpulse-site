import { MarketingBackground } from "@/features/landing/components/MarketingBackground";
import { Navbar } from "@/features/landing/components/Navbar";
import { quizzesServerApi } from "@/features/quizzes/api/quizzes.api";
import { ApiError } from "@/shared/api/http-client";

export default async function VerifyCertificatePage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;

  let certificate = null;
  try {
    certificate = await quizzesServerApi.verifyCertificate(number);
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 404)) throw err;
  }

  return (
    <MarketingBackground>
      <Navbar />
      <main id="main" tabIndex={-1} className="container flex flex-col items-center gap-6 py-20 text-center outline-none">
        {certificate ? (
          <div className="rounded-grove-card border border-border bg-surface flex flex-col gap-3 p-8">
            <h1 className={certificate.expired ? "text-2xl font-semibold text-warning" : "text-2xl font-semibold text-success"}>
              {certificate.expired ? "⚠ Certificate expired" : "✅ Certificate Verified"}
            </h1>
            <p className="text-lg">{certificate.quiz.title}</p>
            <p className="text-muted-foreground">
              Issued to {certificate.user.firstName} {certificate.user.lastName}
            </p>
            <p className="text-sm text-muted-foreground">
              Certificate {certificate.certificateNumber} · {new Date(certificate.issuedAt).toLocaleDateString()}
            </p>
            {certificate.expiresAt && (
              <p className="text-sm text-muted-foreground">
                {certificate.expired ? "Expired on" : "Valid until"} {new Date(certificate.expiresAt).toLocaleDateString()}
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-grove-card border border-border bg-surface flex flex-col gap-3 p-8">
            <h1 className="text-2xl font-semibold text-destructive">Certificate Not Found</h1>
            <p className="text-muted-foreground">No certificate matches &ldquo;{number}&rdquo;.</p>
          </div>
        )}
      </main>
    </MarketingBackground>
  );
}
