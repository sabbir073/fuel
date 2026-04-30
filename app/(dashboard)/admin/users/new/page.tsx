import { listAllRoles, listAllPumps, listDepots } from "@/lib/db/queries/dashboards";
import { PageHeader } from "@/components/ui/misc";
import { NewUserForm } from "./new-user-form";

export default async function NewUserPage() {
  const [allRoles, pumps, depots] = await Promise.all([
    listAllRoles(),
    listAllPumps(),
    listDepots(),
  ]);

  const roleOptions = allRoles
    .filter((r) => !r.archivedAt)
    .map((r) => ({ id: r.id, code: r.code, name: r.name, scopeType: r.scopeType }));
  const pumpOptions = pumps.map((p) => ({ id: p.id, label: `${p.name} (${p.bpcCode})` }));
  const depotOptions = depots.map((d) => ({ id: d.id, label: `${d.name} (${d.bpcCode})` }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="New user"
        subtitle="Create an account for an officer, depot/pump staff, or citizen, and optionally grant them a starting role and working area."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Users", href: "/admin/users" }, { label: "New" }]}
      />
      <NewUserForm roles={roleOptions} pumps={pumpOptions} depots={depotOptions} />
    </div>
  );
}
