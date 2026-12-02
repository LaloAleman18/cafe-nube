const paths: Record<string, string> = {
  brand:
    "M4 13a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 2 8.5 M4 15h13v1a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6z M17 15h2a2 2 0 0 1 0 4h-3",
  bag: "M5 8h14l1 13H4z M9 8V6a3 3 0 0 1 6 0v2",
  cup: "M3 8h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M17 9h2a3 3 0 0 1 0 6h-2 M3 22h15 M7 3v2 M12 2v3",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  plus: "M12 5v14 M5 12h14",
  minus: "M5 12h14",
  arrow: "M4 12h16 M14 6l6 6-6 6",
  history: "M5 4h14v17l-3-2-4 2-4-2-3 2z M8 9h8 M8 13h5",
  local: "M3 9l2-5h14l2 5 M4 10v10h16V10 M8 20v-6h5v6",
  search: "M10 17a7 7 0 1 1 .01 0z M15 15l5 5",
  leaf: "M4 20C1 8 10 4 21 3c0 10-4 17-14 15 M4 20L16 8",
};
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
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
      <path d={paths[name]} />
    </svg>
  );
}
