import { PageHeader } from "@/components/ui/misc";
import { listEligiblePumpOwners } from "@/lib/db/queries/dashboards";
import { NewPumpForm } from "./new-pump-form";

export default async function NewPumpPage() {
  const owners = await listEligiblePumpOwners();
  return (
    <div className="space-y-6">
      <PageHeader
        title="New Pump"
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Pumps", href: "/admin/pumps" }, { label: "New" }]}
      />
      <NewPumpForm owners={owners} />
    </div>
  );
}
