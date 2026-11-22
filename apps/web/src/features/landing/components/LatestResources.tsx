import Link from "next/link";
import type { ResourceSummary } from "@/features/resources/api/resources.api";

export function LatestResources({ resources }: { resources: ResourceSummary[] }) {
  if (resources.length === 0) return null;

  return (
    <section aria-labelledby="latest-resources-title" className="container py-16">
      <div className="mb-8 flex flex-col gap-2">
        <h2 id="latest-resources-title" className="text-section text-text">
          Latest resources
        </h2>
        <p className="max-w-[65ch] text-body text-text-secondary">The newest guides and sessions shared by members.</p>
        <Link href="/resources" className="w-fit text-small font-medium text-grove-brand-text underline underline-offset-4">
          Browse all resources
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {resources.map((resource) => (
          <div key={resource.id}>
            <Link
              href={`/resources/${resource.id}`}
              className="group flex flex-col overflow-hidden rounded-grove-card border border-border bg-surface transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus"
            >
              <div className="aspect-video w-full overflow-hidden bg-surface-subtle">
                {resource.thumbnailUrl ? (
                  <img
                    src={resource.thumbnailUrl}
                    alt={resource.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sm text-text-secondary">No preview</div>
                )}
              </div>
              <div className="flex flex-col gap-2 p-4">
                <span className="w-fit rounded-grove-pill border border-border bg-surface-subtle px-2.5 py-0.5 text-xs font-medium capitalize text-text">
                  {resource.resourceType.replace(/_/g, " ")}
                </span>
                <h3 className="text-card-title text-text">{resource.title}</h3>
                <p className="text-small text-text-secondary">
                  By {resource.user.firstName} {resource.user.lastName}
                </p>
              </div>
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
