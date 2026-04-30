import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader, Avatar } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Mail, Phone, ShieldCheck, Calendar, Fingerprint, Car, Sprout, MapPin, IdCard } from "lucide-react";
import { getUserDetail, getRegistrationConfig } from "@/lib/db/queries/dashboards";
import { listVehicles, listPurposes } from "@/lib/db/queries/customers";
import { ROLE_LABEL, ROLE_TIER } from "@/lib/auth/rbac";
import type { RoleCode } from "@/lib/types";
import { ProfileForm } from "./profile-form";
import { PasswordForm } from "./password-form";
import { AddressForm } from "./address-form";
import { VehiclesPanel } from "./vehicles-panel";
import { PurposesPanel } from "./purposes-panel";

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [detail, vehicles, purposes, regConfig] = await Promise.all([
    getUserDetail(session.user.id),
    listVehicles(session.user.id),
    listPurposes(session.user.id),
    getRegistrationConfig(),
  ]);
  if (!detail) redirect("/login");

  const { user, assignments } = detail;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Account"
        subtitle="Manage your profile, password, and review your assigned roles."
        breadcrumbs={[{ label: "Account" }]}
      />

      {/* Identity strip */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 py-4">
          <Avatar name={user.name ?? user.email ?? "User"} size={56} />
          <div className="flex-1 min-w-0">
            <div className="text-lg font-semibold">{user.name ?? "(no name)"}</div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              {user.email && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> {user.email}</span>}
              {user.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" /> {user.phone}
                  {user.phoneVerifiedAt && <Badge tone="green" className="ml-1">verified</Badge>}
                </span>
              )}
              {user.nidLast4 && (
                <span className="inline-flex items-center gap-1">
                  <IdCard className="h-3 w-3" /> NID •••• {user.nidLast4}
                </span>
              )}
              {user.dateOfBirth && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> DOB {new Date(user.dateOfBirth).toLocaleDateString()}
                </span>
              )}
              <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" /> Joined {new Date(user.createdAt).toLocaleDateString()}</span>
              <span className="inline-flex items-center gap-1 font-mono"><Fingerprint className="h-3 w-3" /> {user.id.slice(0, 8)}…</span>
            </div>
            {(user.addressDistrict || user.addressUpazila || user.addressLine) && (
              <div className="mt-1 flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                <MapPin className="h-3 w-3" />
                {[user.addressLine, user.addressArea, user.addressUpazila, user.addressDistrict, user.addressDivision].filter(Boolean).join(", ")}
              </div>
            )}
          </div>
          <Badge tone={user.status === "active" ? "green" : "slate"}>{user.status}</Badge>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Update your name, email, and phone. At least one of email or phone is required for sign-in.</CardDescription>
          </CardHeader>
          <CardContent>
            <ProfileForm
              initial={{
                name: user.name ?? "",
                email: user.email ?? "",
                phone: user.phone ?? "",
              }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>Change your password. You'll need your current password to confirm.</CardDescription>
          </CardHeader>
          <CardContent>
            <PasswordForm />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Address</CardTitle>
          <CardDescription>Your registered address — used to route officer approvals to the correct upazila and decide which depot serves you.</CardDescription>
        </CardHeader>
        <CardContent>
          <AddressForm
            initial={{
              division: user.addressDivision ?? "",
              district: user.addressDistrict ?? "",
              upazila: user.addressUpazila ?? "",
              area: user.addressArea ?? "",
              line: user.addressLine ?? "",
            }}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Car className="h-4 w-4" /> My vehicles</CardTitle>
            <CardDescription>Vehicles linked to your fuel card. Allowance is set live by gov't policy.</CardDescription>
          </CardHeader>
          <CardContent>
            <VehiclesPanel
              vehicles={vehicles.map((v) => ({
                id: v.id,
                brtaRegNo: v.brtaRegNo,
                plate: v.plate,
                type: v.type,
                engineCc: v.engineCc,
                status: v.status,
                allowanceL: v.allowanceL,
              }))}
              vehicleAllowances={regConfig.vehicleAllowances}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Sprout className="h-4 w-4" /> My fuel purposes</CardTitle>
            <CardDescription>Irrigation, fishing, generator, kerosene cooking — each requires officer approval.</CardDescription>
          </CardHeader>
          <CardContent>
            <PurposesPanel
              purposes={purposes.map((p) => ({
                id: p.id,
                kind: p.kind,
                status: p.status,
                allowanceL: p.allowanceL,
                refDocUrl: p.refDocUrl,
                createdAt: p.createdAt,
                approvedAt: p.approvedAt,
                rejectionReason: p.rejectionReason,
              }))}
              purposeFormulas={regConfig.purposeFormulas}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>My roles</CardTitle>
          <CardDescription>
            Roles your administrator has granted you. Role changes are managed by an admin —
            <span className="text-slate-500"> contact one if you need a different role.</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {assignments.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700">
              You don't have any roles assigned yet.
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {assignments.map((a) => {
                const tier = ROLE_TIER[a.roleCode as RoleCode] ?? "—";
                const scopeBits: string[] = [];
                if (a.scopeDistrict) scopeBits.push(a.scopeDistrict);
                if (a.scopeUpazila) scopeBits.push(a.scopeUpazila);
                if (a.scopePumpId) scopeBits.push(`pump ${a.scopePumpId.slice(0, 8)}…`);
                if (a.scopeDepotId) scopeBits.push(`depot ${a.scopeDepotId.slice(0, 8)}…`);
                return (
                  <div key={a.id} className="rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-brand-500" />
                      <div className="font-medium">{ROLE_LABEL[a.roleCode as RoleCode] ?? a.roleName}</div>
                      <Badge tone="slate" className="ml-auto">/{tier}</Badge>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {scopeBits.length > 0 ? scopeBits.join(" · ") : "no scope"}
                      {" · "}granted {new Date(a.grantedAt).toLocaleDateString()}
                      {a.expiresAt && <> · expires {new Date(a.expiresAt).toLocaleDateString()}</>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
