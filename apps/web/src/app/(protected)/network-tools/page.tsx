import { NetworkToolRunner } from "@/features/network-tools/components/NetworkToolRunner";
import { Wrench } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default function NetworkToolsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader icon={Wrench} title="Network Tools" description="Run diagnostics against any host in a safe, simulated sandbox." />

      <NetworkToolRunner />
    </div>
  );
}
