import {
  LayoutDashboard, Activity, BadgeDollarSign, Users, ShieldCheck, FileSearch,
  KeySquare, Database, Globe2, MapPin, Map, ClipboardCheck, AlertTriangle,
  Truck, Fuel, Package, Receipt, Wallet, CreditCard, Car, Sprout,
  MessageSquareWarning, Building2, BarChart3, Gauge, Layers,
  Calculator, BookOpen, Building, ListOrdered,
} from "lucide-react";
import type { DashboardTier } from "@/lib/types";
import type { Bilingual } from "@/lib/i18n";

export type NavItem = {
  label: Bilingual;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
};

export type NavGroup = {
  label?: Bilingual;
  items: NavItem[];
};

export const NAV: Record<DashboardTier, NavGroup[]> = {
  admin: [
    {
      label: { en: "System", bn: "সিস্টেম" },
      items: [
        { label: { en: "Overview", bn: "ওভারভিউ" }, href: "/admin", icon: LayoutDashboard },
        { label: { en: "System Health", bn: "সিস্টেম স্বাস্থ্য" }, href: "/admin/system-health", icon: Activity },
        { label: { en: "Integrations", bn: "ইন্টিগ্রেশন" }, href: "/admin/integrations", icon: Globe2 },
      ],
    },
    {
      label: { en: "Money", bn: "অর্থ" },
      items: [
        { label: { en: "Pricing & Fees", bn: "মূল্য ও ফি" }, href: "/admin/pricing", icon: BadgeDollarSign },
        { label: { en: "Financial Dashboard", bn: "আর্থিক ড্যাশবোর্ড" }, href: "/admin/financial", icon: BarChart3 },
        { label: { en: "Transactions", bn: "লেনদেন" }, href: "/admin/transactions", icon: ListOrdered },
      ],
    },
    {
      label: { en: "Infrastructure", bn: "অবকাঠামো" },
      items: [
        { label: { en: "Pumps", bn: "পাম্প" }, href: "/admin/pumps", icon: Building2 },
        { label: { en: "Depots", bn: "ডিপো" }, href: "/admin/depots", icon: Database },
        { label: { en: "Tankers", bn: "ট্যাঙ্কার" }, href: "/admin/tankers", icon: Truck },
        { label: { en: "Cards", bn: "কার্ড" }, href: "/admin/cards", icon: CreditCard },
        { label: { en: "Card Orders", bn: "কার্ড অর্ডার" }, href: "/admin/card-orders", icon: Truck },
        { label: { en: "Card Requests", bn: "কার্ড অনুরোধ" }, href: "/admin/card-requests", icon: ClipboardCheck },
      ],
    },
    {
      label: { en: "People & Access", bn: "ব্যবহারকারী ও প্রবেশাধিকার" },
      items: [
        { label: { en: "Users", bn: "ব্যবহারকারী" }, href: "/admin/users", icon: Users },
        { label: { en: "Roles & Permissions", bn: "ভূমিকা ও অনুমতি" }, href: "/admin/roles", icon: KeySquare },
        { label: { en: "Purpose approvals", bn: "উদ্দেশ্য অনুমোদন" }, href: "/admin/approvals", icon: Sprout },
      ],
    },
    {
      label: { en: "Audit & Privacy", bn: "অডিট ও গোপনীয়তা" },
      items: [
        { label: { en: "Audit Log", bn: "অডিট লগ" }, href: "/admin/audit-log", icon: FileSearch },
        { label: { en: "Data Protection", bn: "তথ্য সুরক্ষা" }, href: "/admin/data-protection", icon: ShieldCheck },
      ],
    },
  ],
  gov: [
    {
      label: { en: "Geographic Dashboards", bn: "ভৌগোলিক ড্যাশবোর্ড" },
      items: [
        { label: { en: "National", bn: "জাতীয়" }, href: "/gov/national", icon: Globe2 },
        { label: { en: "Regional", bn: "বিভাগীয়" }, href: "/gov/regional", icon: Map },
        { label: { en: "District", bn: "জেলা" }, href: "/gov/district", icon: MapPin },
        { label: { en: "Upazila", bn: "উপজেলা" }, href: "/gov/upazila", icon: Building2 },
      ],
    },
    {
      label: { en: "Operations", bn: "কার্যক্রম" },
      items: [
        { label: { en: "Financial", bn: "আর্থিক" }, href: "/gov/financial", icon: BarChart3 },
        { label: { en: "Approvals (UAO/UFO)", bn: "অনুমোদন" }, href: "/gov/approvals", icon: ClipboardCheck, badge: "12" },
        { label: { en: "Anomaly Review", bn: "অসঙ্গতি পর্যালোচনা" }, href: "/gov/anomalies", icon: AlertTriangle, badge: "4" },
        { label: { en: "Inspector", bn: "পরিদর্শক" }, href: "/gov/inspector", icon: FileSearch },
      ],
    },
  ],
  depot: [
    {
      items: [
        { label: { en: "Overview", bn: "ওভারভিউ" }, href: "/depot", icon: LayoutDashboard },
        { label: { en: "Stock", bn: "মজুদ" }, href: "/depot/stock", icon: Database },
        { label: { en: "Dispatches", bn: "প্রেরণ" }, href: "/depot/dispatches", icon: Package },
        { label: { en: "Tankers", bn: "ট্যাঙ্কার" }, href: "/depot/tankers", icon: Truck },
        { label: { en: "Reports", bn: "প্রতিবেদন" }, href: "/depot/reports", icon: BookOpen },
      ],
    },
  ],
  pump: [
    {
      label: { en: "Operations", bn: "কার্যক্রম" },
      items: [
        { label: { en: "Owner Overview", bn: "মালিক ওভারভিউ" }, href: "/pump", icon: LayoutDashboard },
        { label: { en: "Manager Console", bn: "ম্যানেজার কনসোল" }, href: "/pump/manager", icon: Gauge },
        { label: { en: "Attendant Tablet", bn: "অ্যাটেন্ডেন্ট ট্যাবলেট" }, href: "/pump/attendant", icon: Fuel },
        { label: { en: "Cashier", bn: "ক্যাশিয়ার" }, href: "/pump/cashier", icon: Receipt },
      ],
    },
    {
      label: { en: "Compliance", bn: "নিয়মানুবর্তিতা" },
      items: [
        { label: { en: "Reconciliation", bn: "মিলকরণ" }, href: "/pump/recon", icon: Calculator },
        { label: { en: "Employees", bn: "কর্মচারী" }, href: "/pump/employees", icon: Users },
      ],
    },
  ],
  customer: [
    {
      items: [
        { label: { en: "Overview", bn: "ওভারভিউ" }, href: "/customer", icon: LayoutDashboard },
        { label: { en: "My Card", bn: "আমার কার্ড" }, href: "/customer/card", icon: CreditCard },
        { label: { en: "Wallet", bn: "ওয়ালেট" }, href: "/customer/wallet", icon: Wallet },
        { label: { en: "My Vehicles", bn: "আমার যানবাহন" }, href: "/customer/vehicles", icon: Car },
        { label: { en: "Purposes", bn: "উদ্দেশ্য" }, href: "/customer/purposes", icon: Sprout },
        { label: { en: "Fuel Usage", bn: "জ্বালানি ব্যবহার" }, href: "/customer/sales", icon: Layers },
        { label: { en: "Complaints", bn: "অভিযোগ" }, href: "/customer/complaints", icon: MessageSquareWarning },
      ],
    },
  ],
};

export const TIER_LABEL: Record<DashboardTier, Bilingual> = {
  admin: { en: "System Admin", bn: "সিস্টেম অ্যাডমিন" },
  gov: { en: "Government", bn: "সরকার" },
  depot: { en: "Depot", bn: "ডিপো" },
  pump: { en: "Pump", bn: "পাম্প" },
  customer: { en: "My Account", bn: "আমার অ্যাকাউন্ট" },
};
