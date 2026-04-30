import { PageHeader } from "@/components/ui/misc";
import { listEligibleDepotManagers } from "@/lib/db/queries/dashboards";
import { NewDepotForm } from "./new-depot-form";

export default async function NewDepotPage() {
  const managers = await listEligibleDepotManagers();
  return (
    <div className="space-y-6">
      <PageHeader
        title="New Depot"
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Depots", href: "/admin/depots" }, { label: "New" }]}
      />
      <NewDepotForm managers={managers} />
    </div>
  );
}
