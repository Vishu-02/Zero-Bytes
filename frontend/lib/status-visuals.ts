import type { StatusTone } from "@/lib/status";

export const statusToneVisuals: Record<
  StatusTone,
  { iconTile: string; card: string; glow: string; text: string }
> = {
  success: {
    iconTile: "border-emerald-200 bg-emerald-50 text-emerald-600",
    card: "border-emerald-200",
    glow: "from-emerald-500/[0.06]",
    text: "text-emerald-700",
  },
  warning: {
    iconTile: "border-amber-200 bg-amber-50 text-amber-600",
    card: "border-amber-200",
    glow: "from-amber-500/[0.06]",
    text: "text-amber-700",
  },
  danger: {
    iconTile: "border-rose-200 bg-rose-50 text-rose-600",
    card: "border-rose-200",
    glow: "from-rose-500/[0.06]",
    text: "text-rose-700",
  },
  info: {
    iconTile: "border-sky-200 bg-sky-50 text-sky-600",
    card: "border-sky-200",
    glow: "from-sky-500/[0.06]",
    text: "text-sky-700",
  },
  neutral: {
    iconTile: "border-border bg-surface-2 text-muted",
    card: "border-border",
    glow: "from-slate-500/[0.03]",
    text: "text-muted",
  },
};
