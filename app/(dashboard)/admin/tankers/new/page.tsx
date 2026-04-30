import { PageHeader } from "@/components/ui/misc";
import { NewTankerForm } from "./new-tanker-form";

export default function NewTankerPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="New Tanker"
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Tankers", href: "/admin/tankers" }, { label: "New" }]}
      />
      <NewTankerForm />
    </div>
  );
}
