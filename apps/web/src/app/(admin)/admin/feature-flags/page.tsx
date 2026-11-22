import { FeatureFlagsAdmin } from "@/features/admin/components/FeatureFlagsAdmin";
import { ToggleRight } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default function AdminFeatureFlagsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={ToggleRight} title="Feature switches" description={<>Turn a feature off for everyone without a release. Every change asks for a reason and is written to the audit log. Existing content is never deleted.</>} />
      <FeatureFlagsAdmin />
    </div>
  );
}
