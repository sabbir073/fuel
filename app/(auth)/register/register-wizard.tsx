"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Camera, IdCard, Phone, Mail, User as UserIcon, Lock, MapPin, Calendar, Check, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { requestPhoneOtp, verifyPhoneOtp, registerCustomer } from "@/lib/db/mutations";
import { toast } from "sonner";
import { BD_DIVISIONS } from "@/lib/bd-geo";

type Step = 1 | 2 | 3 | 4 | 5;
type FuelContext = "vehicle" | "purpose" | "none";
type IdType = "nid" | "birth_cert";
type VehicleType = "motorcycle" | "private_car" | "cng_rickshaw" | "lcv" | "bus" | "truck" | "tractor";
type PurposeKind = "irrigation" | "fishing" | "generator" | "household_cooking";

const VEHICLE_LABEL: Record<VehicleType, string> = {
  motorcycle: "Motorcycle",
  private_car: "Private car",
  cng_rickshaw: "CNG / auto-rickshaw",
  lcv: "Light commercial vehicle",
  bus: "Bus",
  truck: "Truck",
  tractor: "Tractor",
};

const PURPOSE_LABEL: Record<PurposeKind, string> = {
  irrigation: "Irrigation (farming)",
  fishing: "Fishing boat",
  generator: "Generator (business)",
  household_cooking: "Household kerosene cooking",
};

const ERROR_MESSAGES: Record<string, string> = {
  NAME_TOO_SHORT: "Full name must be at least 2 characters.",
  PHONE_REQUIRED: "Phone number is required.",
  INVALID_PHONE: "Phone number doesn't look valid. Use 01XXXXXXXXX or +8801XXXXXXXXX.",
  PASSWORD_TOO_SHORT: "Password must be at least 6 characters.",
  EMAIL_TAKEN: "An account already exists with this email.",
  PHONE_TAKEN: "An account already exists with this phone number.",
  INVALID_NID: "NID number must be at least 10 digits.",
  INVALID_BC: "Birth certificate number must be at least 10 digits.",
  ID_REQUIRED: "Please provide either an NID or a birth certificate number.",
  OTP_REQUIRED: "Phone OTP verification is required.",
  OTP_INVALID: "OTP verification record is invalid — please request a new code.",
  OTP_STALE: "OTP verification expired. Please request a new code.",
  OTP_INCORRECT: "Incorrect code. Please try again.",
  OTP_NOT_FOUND_OR_EXPIRED: "No active OTP found — please request a new code.",
  OTP_TOO_MANY_ATTEMPTS: "Too many incorrect attempts. Request a new code.",
  OTP_THROTTLED: "Please wait 30 seconds before requesting another code.",
  INVALID_CODE_FORMAT: "Enter the 6-digit code sent to your phone.",
  BRTA_REG_TAKEN: "This BRTA registration number is already linked to another account.",
};

export function RegisterWizard({
  config,
}: {
  config: {
    vehicleAllowances: Record<string, number>;
    purposeFormulas: Record<string, string>;
    perRefuelFeeBdt: number;
  };
}) {
  const router = useRouter();
  const [step, setStep] = React.useState<Step>(1);
  const [pending, setPending] = React.useState(false);

  // Step 1 — Identity
  const [idType, setIdType] = React.useState<IdType>("nid");
  const [nidNumber, setNidNumber] = React.useState("");
  const [birthCertNumber, setBirthCertNumber] = React.useState("");
  const [name, setName] = React.useState("");
  const [dob, setDob] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPwd, setConfirmPwd] = React.useState("");
  const [showPwd, setShowPwd] = React.useState(false);

  // Step 2 — OTP
  const [otpId, setOtpId] = React.useState<string | null>(null);
  const [otpCode, setOtpCode] = React.useState("");
  const [otpExpiresAt, setOtpExpiresAt] = React.useState<Date | null>(null);
  const [otpVerified, setOtpVerified] = React.useState(false);
  const [resendIn, setResendIn] = React.useState(0);

  // Step 3 — Address
  const [division, setDivision] = React.useState("");
  const [district, setDistrict] = React.useState("");
  const [upazila, setUpazila] = React.useState("");
  const [area, setArea] = React.useState("");
  const [addressLine, setAddressLine] = React.useState("");

  // Step 4 — Fuel context
  const [fuelContext, setFuelContext] = React.useState<FuelContext>("vehicle");
  const [brtaReg, setBrtaReg] = React.useState("");
  const [plate, setPlate] = React.useState("");
  const [vehicleType, setVehicleType] = React.useState<VehicleType>("motorcycle");
  const [engineCc, setEngineCc] = React.useState<number>(125);
  const [purposeKind, setPurposeKind] = React.useState<PurposeKind>("irrigation");
  const [purposeRefDoc, setPurposeRefDoc] = React.useState("");
  const [purposeAllowanceL, setPurposeAllowanceL] = React.useState<number>(60);

  // Step 5
  const [agreed, setAgreed] = React.useState(false);

  const districts = React.useMemo(() => {
    return BD_DIVISIONS.find((d) => d.name === division)?.districts ?? [];
  }, [division]);

  // Resend countdown ticker
  React.useEffect(() => {
    if (resendIn <= 0) return;
    const t = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendIn]);

  const availableVehicleTypes = (Object.keys(config.vehicleAllowances) as VehicleType[])
    .filter((t) => t in VEHICLE_LABEL);

  function showError(e: any) {
    const code = e?.message ?? "Something went wrong.";
    toast.error(ERROR_MESSAGES[code] ?? code);
  }

  // ─── Step transitions ──────────────────────────────────
  function validateStep1(): string | null {
    if (name.trim().length < 2) return "NAME_TOO_SHORT";
    if (idType === "nid") {
      if (!nidNumber.replace(/\s/g, "").match(/^\d{10,17}$/)) return "INVALID_NID";
    } else {
      if (!birthCertNumber.replace(/\s/g, "").match(/^\d{10,20}$/)) return "INVALID_BC";
    }
    if (!phone.trim()) return "PHONE_REQUIRED";
    if (password.length < 6) return "PASSWORD_TOO_SHORT";
    if (password !== confirmPwd) return "PASSWORDS_DONT_MATCH";
    return null;
  }

  async function step1Next() {
    const err = validateStep1();
    if (err) {
      if (err === "PASSWORDS_DONT_MATCH") toast.error("Passwords don't match.");
      else toast.error(ERROR_MESSAGES[err] ?? err);
      return;
    }
    // Issue OTP and move to step 2
    setPending(true);
    try {
      const r = await requestPhoneOtp({ phone });
      setOtpId(r.id);
      setOtpExpiresAt(new Date(r.expiresAt));
      setResendIn(30);
      setOtpVerified(false);
      setOtpCode(r.devCode ?? "");
      if (r.devCode) {
        toast.message(`Dev mode — your OTP is ${r.devCode}`, { duration: 6000 });
      } else {
        toast.success(`Verification code sent to ${r.phone}`);
      }
      setStep(2);
    } catch (e) { showError(e); } finally { setPending(false); }
  }

  async function resendOtp() {
    if (resendIn > 0) return;
    setPending(true);
    try {
      const r = await requestPhoneOtp({ phone });
      setOtpId(r.id);
      setOtpExpiresAt(new Date(r.expiresAt));
      setResendIn(30);
      setOtpCode(r.devCode ?? "");
      if (r.devCode) toast.message(`Dev mode — new OTP is ${r.devCode}`, { duration: 6000 });
      else toast.success("New code sent.");
    } catch (e) { showError(e); } finally { setPending(false); }
  }

  async function verifyOtp() {
    if (otpCode.length !== 6) { toast.error("Enter the 6-digit code."); return; }
    setPending(true);
    try {
      await verifyPhoneOtp({ phone, code: otpCode });
      setOtpVerified(true);
      toast.success("Phone verified");
      setStep(3);
    } catch (e) { showError(e); } finally { setPending(false); }
  }

  function step3Next() {
    if (!division || !district || !upazila) {
      toast.error("Division, district and upazila are required.");
      return;
    }
    setStep(4);
  }

  function step4Next() {
    if (fuelContext === "vehicle") {
      if (!brtaReg.trim() || !plate.trim()) {
        toast.error("BRTA registration number and plate are required.");
        return;
      }
      if (!availableVehicleTypes.includes(vehicleType)) {
        toast.error("Pick a vehicle type.");
        return;
      }
    }
    if (fuelContext === "purpose") {
      if (!purposeAllowanceL || purposeAllowanceL <= 0) {
        toast.error("Estimated monthly allowance must be greater than zero.");
        return;
      }
    }
    setStep(5);
  }

  async function submit() {
    if (!agreed) { toast.error("You must agree to the Terms before continuing."); return; }
    if (!otpVerified || !otpId) { toast.error("Phone verification missing — go back to step 2."); return; }
    setPending(true);
    try {
      await registerCustomer({
        name: name.trim(),
        email: email.trim() || null,
        phone,
        password,
        nidNumber: idType === "nid" ? nidNumber : null,
        birthCertNumber: idType === "birth_cert" ? birthCertNumber : null,
        dateOfBirth: dob || null,
        address: { division, district, upazila, area, line: addressLine },
        otpId,
        vehicle: fuelContext === "vehicle" ? {
          brtaRegNo: brtaReg, plate, type: vehicleType, engineCc,
        } : null,
        purpose: fuelContext === "purpose" ? {
          kind: purposeKind,
          refDocUrl: purposeRefDoc.trim() || null,
          estimatedAllowanceL: purposeAllowanceL,
        } : null,
      });

      toast.success("Account created. Signing you in…");
      // Sign in immediately so they land on their dashboard.
      const signInResult = await signIn("credentials", {
        identifier: email || phone,
        password,
        redirect: false,
      });
      if (signInResult?.ok) {
        router.push("/customer");
        router.refresh();
      } else {
        router.push("/login?from=register");
      }
    } catch (e) { showError(e); } finally { setPending(false); }
  }

  // ─── UI ─────────────────────────────────────────────────
  return (
    <div className="w-full">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Create your NSFS account</h1>
      <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
        Verify your identity, declare a vehicle or purpose, and your digital Fuel Pass is generated instantly.
      </p>

      <Stepper step={step} otpVerified={otpVerified} />

      <div className="mt-6 space-y-5">
        {step === 1 && (
          <Step1Identity
            idType={idType} setIdType={setIdType}
            nid={nidNumber} setNid={setNidNumber}
            bc={birthCertNumber} setBc={setBirthCertNumber}
            name={name} setName={setName}
            dob={dob} setDob={setDob}
            phone={phone} setPhone={setPhone}
            email={email} setEmail={setEmail}
            password={password} setPassword={setPassword}
            confirmPwd={confirmPwd} setConfirmPwd={setConfirmPwd}
            showPwd={showPwd} setShowPwd={setShowPwd}
          />
        )}

        {step === 2 && (
          <Step2Otp
            phone={phone}
            otpCode={otpCode} setOtpCode={setOtpCode}
            verified={otpVerified}
            expiresAt={otpExpiresAt}
            resendIn={resendIn}
            onResend={resendOtp}
            onVerify={verifyOtp}
            pending={pending}
          />
        )}

        {step === 3 && (
          <Step3Address
            division={division} setDivision={(v: string) => { setDivision(v); setDistrict(""); setUpazila(""); }}
            district={district} setDistrict={setDistrict}
            upazila={upazila} setUpazila={setUpazila}
            area={area} setArea={setArea}
            line={addressLine} setLine={setAddressLine}
            districts={districts}
          />
        )}

        {step === 4 && (
          <Step4Fuel
            ctx={fuelContext} setCtx={setFuelContext}
            availableVehicleTypes={availableVehicleTypes}
            vehicleAllowances={config.vehicleAllowances}
            purposeFormulas={config.purposeFormulas}
            brtaReg={brtaReg} setBrtaReg={setBrtaReg}
            plate={plate} setPlate={setPlate}
            vehicleType={vehicleType} setVehicleType={setVehicleType}
            engineCc={engineCc} setEngineCc={setEngineCc}
            purposeKind={purposeKind} setPurposeKind={setPurposeKind}
            refDoc={purposeRefDoc} setRefDoc={setPurposeRefDoc}
            allowanceL={purposeAllowanceL} setAllowanceL={setPurposeAllowanceL}
          />
        )}

        {step === 5 && (
          <Step5Confirm
            name={name} idType={idType} nidLast4={nidNumber.slice(-4)} bcLast4={birthCertNumber.slice(-4)}
            phone={phone} email={email} dob={dob}
            division={division} district={district} upazila={upazila} area={area} addressLine={addressLine}
            fuelContext={fuelContext}
            vehicleType={vehicleType} brtaReg={brtaReg} plate={plate}
            vehicleAllowance={config.vehicleAllowances[vehicleType] ?? 0}
            purposeKind={purposeKind} purposeAllowanceL={purposeAllowanceL}
            agreed={agreed} setAgreed={setAgreed}
          />
        )}

        <div className="flex items-center justify-between gap-3 pt-2">
          <Button
            type="button" variant="ghost"
            onClick={() => setStep((s) => (s > 1 ? ((s - 1) as Step) : 1))}
            disabled={step === 1 || pending}
          >
            Back
          </Button>

          {step === 1 && (
            <Button onClick={step1Next} disabled={pending} className="ml-auto">
              {pending ? "Sending OTP…" : "Continue · send OTP"}
            </Button>
          )}
          {step === 2 && otpVerified && (
            <Button onClick={() => setStep(3)} className="ml-auto">Continue</Button>
          )}
          {step === 3 && <Button onClick={step3Next} className="ml-auto">Continue</Button>}
          {step === 4 && <Button onClick={step4Next} className="ml-auto">Continue</Button>}
          {step === 5 && (
            <Button onClick={submit} disabled={pending || !agreed} size="lg" className="ml-auto">
              {pending ? "Creating account…" : "Create my Fuel Pass"}
            </Button>
          )}
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand-600 hover:underline">Sign in</Link>
      </p>
    </div>
  );
}

/* ────────────────────────────────────────────────────────── */
/* Stepper                                                    */
/* ────────────────────────────────────────────────────────── */
function Stepper({ step, otpVerified }: { step: Step; otpVerified: boolean }) {
  const steps = [
    { n: 1, l: "Identity" },
    { n: 2, l: "Verify phone" },
    { n: 3, l: "Address" },
    { n: 4, l: "Fuel context" },
    { n: 5, l: "Confirm" },
  ];
  return (
    <ol className="mt-6 grid grid-cols-5 gap-1.5 text-center text-[11px]">
      {steps.map((s) => {
        const isCurrent = step === s.n;
        const isDone = step > s.n || (s.n === 2 && otpVerified && step >= 2);
        return (
          <li
            key={s.n}
            className={`flex flex-col items-center gap-1 rounded-md border px-1.5 py-1.5 ${
              isDone
                ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20"
                : isCurrent
                ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/20 dark:text-brand-300"
                : "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900/40"
            }`}
          >
            <span className="font-semibold">{isDone ? <Check className="h-3 w-3" /> : s.n}</span>
            <span className="truncate">{s.l}</span>
          </li>
        );
      })}
    </ol>
  );
}

/* ────────────────────────────────────────────────────────── */
/* Step 1 — Identity                                          */
/* ────────────────────────────────────────────────────────── */
function Step1Identity(p: any) {
  const inputType = p.showPwd ? "text" : "password";
  return (
    <>
      <div>
        <Label>ID type</Label>
        <Select value={p.idType} onChange={(e: any) => p.setIdType(e.target.value)}>
          <option value="nid">NID (National ID)</option>
          <option value="birth_cert">Birth Certificate (under-18)</option>
        </Select>
      </div>
      <div>
        <Label>{p.idType === "nid" ? "NID number" : "Birth certificate number"}</Label>
        <div className="relative">
          <IdCard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={p.idType === "nid" ? p.nid : p.bc}
            onChange={(e: any) =>
              p.idType === "nid" ? p.setNid(e.target.value) : p.setBc(e.target.value)
            }
            placeholder={p.idType === "nid" ? "10-17 digits" : "17-digit BC"}
            className="pl-9"
          />
        </div>
      </div>
      <div>
        <Label>Full name (as on ID)</Label>
        <div className="relative">
          <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={p.name} onChange={(e: any) => p.setName(e.target.value)} placeholder="Md. Karim Uddin" className="pl-9" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Date of birth</Label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input type="date" value={p.dob} onChange={(e: any) => p.setDob(e.target.value)} className="pl-9" />
          </div>
        </div>
        <div>
          <Label>Phone</Label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={p.phone} onChange={(e: any) => p.setPhone(e.target.value)} placeholder="01XXXXXXXXX" className="pl-9" />
          </div>
        </div>
      </div>
      <div>
        <Label>Email (optional)</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input type="email" value={p.email} onChange={(e: any) => p.setEmail(e.target.value)} placeholder="you@example.com" className="pl-9" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input type={inputType} value={p.password} onChange={(e: any) => p.setPassword(e.target.value)} placeholder="Min 6 characters" className="pl-9 pr-9" />
            <button type="button" onClick={() => p.setShowPwd(!p.showPwd)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400">
              {p.showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div>
          <Label>Confirm password</Label>
          <Input type={inputType} value={p.confirmPwd} onChange={(e: any) => p.setConfirmPwd(e.target.value)} placeholder="Repeat password" />
        </div>
      </div>
    </>
  );
}

/* ────────────────────────────────────────────────────────── */
/* Step 2 — OTP                                               */
/* ────────────────────────────────────────────────────────── */
function Step2Otp(p: any) {
  return (
    <>
      <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-900/40">
        <div className="flex items-center gap-2 font-medium">
          <ShieldCheck className="h-4 w-4 text-brand-600" />
          Verify your phone
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          We sent a 6-digit code to <span className="font-semibold">{p.phone}</span>.
          Enter it below to verify ownership of this number.
        </p>
      </div>
      <div>
        <Label>Verification code</Label>
        <Input
          value={p.otpCode}
          onChange={(e: any) => p.setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="6-digit code"
          inputMode="numeric"
          autoFocus
          className="text-center font-mono text-lg tracking-[0.5em]"
        />
        <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
          {p.expiresAt && <span>Expires {new Date(p.expiresAt).toLocaleTimeString()}</span>}
          <button
            type="button"
            onClick={p.onResend}
            disabled={p.resendIn > 0 || p.pending}
            className="text-brand-600 hover:underline disabled:text-slate-400 disabled:no-underline"
          >
            {p.resendIn > 0 ? `Resend in ${p.resendIn}s` : "Resend code"}
          </button>
        </div>
      </div>
      {p.verified ? (
        <Badge tone="green">Phone verified ✓</Badge>
      ) : (
        <Button onClick={p.onVerify} disabled={p.pending || p.otpCode.length !== 6}>
          {p.pending ? "Verifying…" : "Verify code"}
        </Button>
      )}
    </>
  );
}

/* ────────────────────────────────────────────────────────── */
/* Step 3 — Address                                           */
/* ────────────────────────────────────────────────────────── */
function Step3Address(p: any) {
  return (
    <>
      <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-900/40">
        <MapPin className="mr-1 inline h-3 w-3 text-brand-600" />
        Your address routes officer approvals (UAO/UFO) to the right upazila and decides which depot serves you.
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Division</Label>
          <Select value={p.division} onChange={(e: any) => p.setDivision(e.target.value)}>
            <option value="">Select division</option>
            {BD_DIVISIONS.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
          </Select>
        </div>
        <div>
          <Label>District</Label>
          <Select value={p.district} onChange={(e: any) => p.setDistrict(e.target.value)} disabled={!p.division}>
            <option value="">{p.division ? "Select district" : "Pick division first"}</option>
            {p.districts.map((d: string) => <option key={d} value={d}>{d}</option>)}
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Upazila / Thana</Label>
          <Input value={p.upazila} onChange={(e: any) => p.setUpazila(e.target.value)} placeholder="e.g. Cumilla Sadar" />
        </div>
        <div>
          <Label>Area / Postcode</Label>
          <Input value={p.area} onChange={(e: any) => p.setArea(e.target.value)} placeholder="e.g. Kotbari, 3503" />
        </div>
      </div>
      <div>
        <Label>Full address</Label>
        <Textarea value={p.line} onChange={(e: any) => p.setLine(e.target.value)} placeholder="House / road / village / lane" />
      </div>
    </>
  );
}

/* ────────────────────────────────────────────────────────── */
/* Step 4 — Fuel context                                      */
/* ────────────────────────────────────────────────────────── */
function Step4Fuel(p: any) {
  return (
    <>
      <div>
        <Label>What do you need fuel for?</Label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <ChoiceTile
            active={p.ctx === "vehicle"}
            title="Vehicle I own"
            sub="Bike, car, CNG, bus, truck…"
            onClick={() => p.setCtx("vehicle")}
          />
          <ChoiceTile
            active={p.ctx === "purpose"}
            title="Other purpose"
            sub="Irrigation, fishing, generator, kerosene"
            onClick={() => p.setCtx("purpose")}
          />
          <ChoiceTile
            active={p.ctx === "none"}
            title="Just a citizen wallet"
            sub="Add a vehicle later"
            onClick={() => p.setCtx("none")}
          />
        </div>
      </div>

      {p.ctx === "vehicle" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Vehicle type</Label>
              <Select value={p.vehicleType} onChange={(e: any) => p.setVehicleType(e.target.value)}>
                {p.availableVehicleTypes.map((t: string) => (
                  <option key={t} value={t}>{VEHICLE_LABEL[t as VehicleType]} · {p.vehicleAllowances[t]}L/mo</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Engine CC</Label>
              <Input type="number" value={p.engineCc} onChange={(e: any) => p.setEngineCc(parseInt(e.target.value || "0", 10))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>BRTA registration number</Label>
              <Input value={p.brtaReg} onChange={(e: any) => p.setBrtaReg(e.target.value)} placeholder="DHAKA-METRO-LA-12-3456" />
            </div>
            <div>
              <Label>Plate</Label>
              <Input value={p.plate} onChange={(e: any) => p.setPlate(e.target.value)} placeholder="DHA-12-3456" />
            </div>
          </div>
          <div className="rounded-md bg-brand-50 p-3 text-sm dark:bg-brand-900/20">
            <div className="flex items-center justify-between">
              <span className="text-slate-700 dark:text-slate-300">Default allowance for {VEHICLE_LABEL[p.vehicleType as VehicleType]}</span>
              <Badge tone="brand">{p.vehicleAllowances[p.vehicleType] ?? 0} L / month</Badge>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              We auto-validate ownership against BRTA. The allowance is set by gov't and admin can change it any time.
            </div>
          </div>
        </>
      )}

      {p.ctx === "purpose" && (
        <>
          <div>
            <Label>Purpose</Label>
            <Select value={p.purposeKind} onChange={(e: any) => p.setPurposeKind(e.target.value)}>
              {(Object.keys(PURPOSE_LABEL) as PurposeKind[]).map((k) => (
                <option key={k} value={k}>{PURPOSE_LABEL[k]}</option>
              ))}
            </Select>
            {p.purposeFormulas[p.purposeKind] && (
              <div className="mt-1 text-xs text-slate-500">Guidance: {p.purposeFormulas[p.purposeKind]}</div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Estimated monthly allowance (L)</Label>
              <Input type="number" min={1} value={p.allowanceL} onChange={(e: any) => p.setAllowanceL(parseInt(e.target.value || "0", 10))} />
            </div>
            <div>
              <Label>Reference document URL (optional)</Label>
              <Input value={p.refDoc} onChange={(e: any) => p.setRefDoc(e.target.value)} placeholder="Link to land deed / boat licence / NOC" />
            </div>
          </div>
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
            Purpose-based allowances need approval from your local UAO (agriculture) or UFO (fisheries) officer.
            You'll see your card immediately, but the purpose quota activates after approval.
          </div>
        </>
      )}

      {p.ctx === "none" && (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-900/40">
          You'll get a digital Fuel Pass and wallet right away. You can add a vehicle or apply for a purpose
          later from your account page.
        </div>
      )}
    </>
  );
}

function ChoiceTile({ active, title, sub, onClick }: { active: boolean; title: string; sub: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md border px-3 py-3 text-left transition-colors ${
        active
          ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200 dark:bg-brand-900/30 dark:ring-brand-900/40"
          : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
      }`}
    >
      <div className="text-sm font-semibold">{title}</div>
      <div className="text-xs text-slate-500">{sub}</div>
    </button>
  );
}

/* ────────────────────────────────────────────────────────── */
/* Step 5 — Confirm                                           */
/* ────────────────────────────────────────────────────────── */
function Step5Confirm(p: any) {
  return (
    <div className="space-y-4">
      <div className="rounded-md border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="font-semibold">Review your details</div>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          <Row k="Name" v={p.name} />
          <Row k="ID" v={`${p.idType === "nid" ? "NID" : "BC"} •••• ${p.idType === "nid" ? p.nidLast4 : p.bcLast4}`} />
          <Row k="Phone" v={p.phone} />
          <Row k="Email" v={p.email || "—"} />
          <Row k="DOB" v={p.dob || "—"} />
          <Row k="Address" v={[p.addressLine, p.area, p.upazila, p.district, p.division].filter(Boolean).join(", ")} />
          <Row
            k="Fuel context"
            v={
              p.fuelContext === "vehicle"
                ? `${VEHICLE_LABEL[p.vehicleType as VehicleType]} · ${p.brtaReg} · ${p.vehicleAllowance}L/mo`
                : p.fuelContext === "purpose"
                ? `${PURPOSE_LABEL[p.purposeKind as PurposeKind]} · ${p.purposeAllowanceL}L/mo (pending approval)`
                : "Citizen wallet only"
            }
          />
        </dl>
      </div>
      <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
        On submit you'll get an instant digital Fuel Pass with an 8-digit Card ID. You can later
        order a printed (৳50) or NFC card (৳500) from your account.
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={p.agreed} onChange={(e) => p.setAgreed(e.target.checked)} className="mt-0.5" />
        <span>
          I agree to the NSFS Terms and acknowledge the Privacy Notice. NSFS minimizes PII —
          my raw NID is hashed; only the last 4 digits are kept for display.
        </span>
      </label>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt className="text-slate-500">{k}</dt>
      <dd className="font-medium text-slate-700 dark:text-slate-300">{v}</dd>
    </>
  );
}
