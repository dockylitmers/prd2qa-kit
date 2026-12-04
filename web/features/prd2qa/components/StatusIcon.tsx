import type { ScreenStatus } from "@/features/prd2qa/types/content";

// Colour is the stage (blue building, green accepting, yellow in review),
// fill is progress (half under way, full finished).
const HALF = "M8 1.8A6.2 6.2 0 0 0 8 14.2Z";
const ICONS: Record<
  ScreenStatus,
  {
    fill: string;
    stroke: string;
    dash?: string;
    path?: { d: string; fill: string; stroke: string };
  }
> = {
  plan: { fill: "none", stroke: "#77746D", dash: "2.2 2" },
  dev: {
    fill: "none",
    stroke: "#2563C9",
    path: { d: HALF, fill: "#2563C9", stroke: "none" },
  },
  built: { fill: "#2563C9", stroke: "#2563C9" },
  review: {
    fill: "none",
    stroke: "#B38600",
    path: { d: HALF, fill: "#F2B705", stroke: "none" },
  },
  done: {
    fill: "#1B7F45",
    stroke: "#1B7F45",
    path: { d: "M5 8.3L7.1 10.4L11.2 5.9", fill: "none", stroke: "#FFFFFF" },
  },
};

type Props = {
  status: ScreenStatus;
  /** Read out when the icon stands alone; decorative without it. */
  label?: string;
  size?: number;
  className?: string;
};

export function StatusIcon({ status, label, size = 18, className }: Props) {
  const icon = ICONS[status];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {label ? <title>{label}</title> : null}
      <circle
        cx="8"
        cy="8"
        r="6.2"
        fill={icon.fill}
        stroke={icon.stroke}
        strokeWidth="1.6"
        strokeDasharray={icon.dash}
      />
      {icon.path ? (
        <path
          d={icon.path.d}
          fill={icon.path.fill}
          stroke={icon.path.stroke}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </svg>
  );
}
