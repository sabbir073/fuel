"use client";

import dynamic from "next/dynamic";
import type { TankerMapItem } from "./tanker-fleet-map";

const TankerFleetMap = dynamic(
  () => import("./tanker-fleet-map").then((m) => m.TankerFleetMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/50"
        style={{ height: 480 }}
      >
        Loading map…
      </div>
    ),
  },
);

export function TankerFleetMapClient({ tankers, height }: { tankers: TankerMapItem[]; height?: number }) {
  return <TankerFleetMap tankers={tankers} height={height} />;
}
