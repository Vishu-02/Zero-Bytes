import type { StatusTone } from "@/lib/status";

export const statusToneVisuals: Record<
  StatusTone,
  { iconTile: string; card: string; glow: string; text: string }
> = {
  success: {
    iconTile: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
    card: "border-emerald-400/25",
    glow: "from-emerald-400/[0.07]",
    text: "text-emerald-300",
  },
  warning: {
    iconTile: "border-amber-400/30 bg-amber-400/10 text-amber-300",
    card: "border-amber-400/25",
    glow: "from-amber-400/[0.07]",
    text: "text-amber-300",
  },
  danger: {
    iconTile: "border-rose-400/30 bg-rose-400/10 text-rose-300",
    card: "border-rose-400/25",
    glow: "from-rose-400/[0.07]",
    text: "text-rose-300",
  },
  info: {
    iconTile: "border-sky-400/30 bg-sky-400/10 text-sky-300",
    card: "border-sky-400/25",
    glow: "from-sky-400/[0.07]",
    text: "text-sky-300",
  },
  neutral: {
    iconTile: "border-border bg-surface-2 text-muted",
    card: "border-border",
    glow: "from-slate-400/[0.04]",
    text: "text-muted",
  },
};
