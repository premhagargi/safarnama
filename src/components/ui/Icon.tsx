import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Airplane01Icon,
  AlertCircleIcon,
  ArrowDown01Icon,
  ArrowDown02Icon,
  ArrowLeft02Icon,
  ArrowRight02Icon,
  ArrowTurnBackwardIcon,
  ArrowUpRight01Icon,
  Calendar01Icon,
  Cancel01Icon,
  Clock01Icon,
  Comment01Icon,
  Compass01Icon,
  Copy01Icon,
  CreditCardIcon,
  DashboardSquare01Icon,
  Delete02Icon,
  DiscoverCircleIcon,
  Download01Icon,
  Exchange01Icon,
  FavouriteIcon,
  File01Icon,
  FilterHorizontalIcon,
  LinkSquare02Icon,
  Loading03Icon,
  Location01Icon,
  Logout01Icon,
  Mail01Icon,
  Menu01Icon,
  Message01Icon,
  MinusSignIcon,
  PencilEdit01Icon,
  PlusSignIcon,
  PrinterIcon,
  QrCodeIcon,
  RefreshIcon,
  Route01Icon,
  RupeeSquareIcon,
  Search01Icon,
  Settings01Icon,
  Share08Icon,
  SquareLock01Icon,
  SquareUnlock01Icon,
  StarIcon,
  Tick02Icon,
  UserGroupIcon,
  UserIcon,
  UserMultiple02Icon,
  ViewIcon,
  ViewOffSlashIcon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";

const ICONS = {
  arrow: ArrowRight02Icon,
  arrowLeft: ArrowLeft02Icon,
  arrowDown: ArrowDown02Icon,
  arrowUpRight: ArrowUpRight01Icon,
  menu: Menu01Icon,
  close: Cancel01Icon,
  plus: PlusSignIcon,
  minus: MinusSignIcon,
  pin: Location01Icon,
  clock: Clock01Icon,
  lock: SquareLock01Icon,
  unlock: SquareUnlock01Icon,
  chevron: ArrowDown01Icon,
  check: Tick02Icon,
  flip: Exchange01Icon,
  card: CreditCardIcon,
  route: Route01Icon,
  calendar: Calendar01Icon,
  share: Share08Icon,
  search: Search01Icon,
  filters: FilterHorizontalIcon,
  heart: FavouriteIcon,
  user: UserIcon,
  users: UserMultiple02Icon,
  userGroup: UserGroupIcon,
  wallet: Wallet01Icon,
  chat: Comment01Icon,
  message: Message01Icon,
  logout: Logout01Icon,
  plane: Airplane01Icon,
  alert: AlertCircleIcon,
  eye: ViewIcon,
  eyeOff: ViewOffSlashIcon,
  edit: PencilEdit01Icon,
  trash: Delete02Icon,
  copy: Copy01Icon,
  print: PrinterIcon,
  file: File01Icon,
  qr: QrCodeIcon,
  dashboard: DashboardSquare01Icon,
  mail: Mail01Icon,
  undo: ArrowTurnBackwardIcon,
  compass: Compass01Icon,
  discover: DiscoverCircleIcon,
  settings: Settings01Icon,
  refresh: RefreshIcon,
  download: Download01Icon,
  external: LinkSquare02Icon,
  rupee: RupeeSquareIcon,
  star: StarIcon,
  loading: Loading03Icon,
} as const satisfies Record<string, IconSvgElement>;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 20,
  className = "",
  strokeWidth = 1.6,
  filled = false,
}: {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
  filled?: boolean;
}) {
  return (
    <HugeiconsIcon
      icon={ICONS[name]}
      size={size}
      strokeWidth={strokeWidth}
      fill={filled ? "currentColor" : "none"}
      className={`${filled ? "[&_path]:fill-current " : ""}${className}`.trim()}
      aria-hidden="true"
      focusable="false"
    />
  );
}
