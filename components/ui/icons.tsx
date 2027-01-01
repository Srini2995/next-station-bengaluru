const paths = {
  metro:
    'M7 3h10a3 3 0 0 1 3 3v8.500a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM4 11h16M12 4v7M8 21l1.800-3M16 21l-1.800-3M8 14.300h.010M16 14.300h.010',
  bus: 'M5 4h14a2 2 0 0 1 2 2v10.500H3V6a2 2 0 0 1 2-2ZM3 11.500h18M6.500 19.500v-3M17.500 19.500v-3M7 14h.010M17 14h.010M9.500 4v7.500',
  car: 'M3 16.500v-4l2.200-5A2 2 0 0 1 7 6.300h10a2 2 0 0 1 1.800 1.200L21 12.500v4H3ZM4 12h16M6.500 19v-2.500M17.500 19v-2.500M7 14.400h.010M17 14.400h.010',
  auto: 'M4 15.500V9.500C4 6.500 6 5 9 5h6.500l4.500 6v4.500H4ZM4 10.500h16M13.500 5v10.500M8 18.500a1.500 1.500 0 1 0 0-.010M17 18.500a1.500 1.500 0 1 0 0-.010',
  walk: 'M13 5.200a1.400 1.400 0 1 0 0-.010M9 21l2.300-6.200L9.500 12l1-4 3 .500 2 2.500 2.500.800M14.500 21l-1.700-5-1.300-1.400M10.500 8 7.500 9.800 7 12.500',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  left: 'M5.500 9.500A7 7 0 1 1 5 14M5.500 4.500v5h5',
  right: 'M18.500 9.500A7 7 0 1 0 19 14M18.500 4.500v5h-5',
  tilt: 'M4 17.500h16M6.500 17.500 10 6.500h4l3.500 11M12 3.500V2M9 12h6',
  swap: 'M8 4v15M8 19l-3.500-3.500M8 19l3.500-3.500M16 20V5M16 5l-3.500 3.500M16 5l3.500 3.500',
  north: 'M12 19V5M6 11l6-6 6 6',
  south: 'M12 5v14M6 13l6 6 6-6',
  west: 'M19 12H5M11 6l-6 6 6 6',
  east: 'M5 12h14M13 6l6 6-6 6',
  list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.010M4.500 12h.010M4.500 18h.010',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.900"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
