import { getRegistrationConfig } from "@/lib/db/queries/dashboards";
import { RegisterWizard } from "./register-wizard";

export default async function RegisterPage() {
  const config = await getRegistrationConfig();
  return <RegisterWizard config={config} />;
}
