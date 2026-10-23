export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    pulse: "M2 12h4l3-8 6 16 3-8h4",
    grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    chart: "M4 20V10 M10 20V4 M16 20v-8 M22 20H2",
    play: "m9 5 11 7-11 7z",
    arrow: "M5 12h14m-5-5 5 5-5 5",
    sun: "M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
    moon: "M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12",
    check: "m5 12 4 4L19 6",
    lock: "M6 10h12v11H6z M8 10V6a4 4 0 0 1 8 0v4",
    branch: "M6 3v12a4 4 0 0 0 4 4h8 M6 9h7a5 5 0 0 0 5-5",
    chevron: "m9 5 7 7-7 7",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
    copy: "M8 8h13v13H8z M16 8V3H3v13h5",
    alert: "m12 3 10 18H2z M12 9v5m0 3v1",
    code: "m8 6-6 6 6 6m8-12 6 6-6 6m-3-14-2 16",
    reset: "M4 11a8 8 0 1 1 2 7 M4 4v7h7",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] ?? paths.pulse} />
    </svg>
  );
}
