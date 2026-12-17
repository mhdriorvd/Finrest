import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function BaseIcon({ size = 20, children, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

/** The sign alone. `onBlue` gives it the colours of the app icon. */
export function FinrestMark({ size = 34, onBlue = false }: { size?: number; onBlue?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="17 9 79 79"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M23 12.5H78.5L73 24.1H36.1V39.8H65.5L60.1 51.7H36.1V78.1H23V12.5Z"
        fill={onBlue ? "#FFFFFF" : "var(--logo-f)"}
      />
      <path
        d="M42.9 57.4A23.8 23.8 0 1 0 83.8 45.2L88.4 40.7L69.5 37.3L70.9 55.3L78.2 50.4A16.1 16.1 0 1 1 50.8 57.4Z"
        fill={onBlue ? "#90E0EF" : "var(--logo-arrow)"}
      />
    </svg>
  );
}

export function FinrestLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <FinrestMark />
      {!compact && (
        <span
          className="text-xl font-bold leading-[1.2] tracking-[-0.03em]"
          style={{ color: "var(--text-primary)" }}
        >
          Finrest
        </span>
      )}
    </span>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 10.5L12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 001 1h11a1 1 0 001-1V9.5" />
      <path d="M9.5 21v-6.5h5V21" />
    </BaseIcon>
  );
}

export function CashflowIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M7 17V5" />
      <path d="M3.5 8.5L7 5l3.5 3.5" />
      <path d="M17 7v12" />
      <path d="M13.5 15.5L17 19l3.5-3.5" />
    </BaseIcon>
  );
}

export function WalletIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
      <path d="M2.5 10h19" />
      <path d="M6.5 14.5h4" />
    </BaseIcon>
  );
}

export function BudgetIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 3a9 9 0 109 9h-9V3z" />
      <path d="M15 3.6A9 9 0 0120.4 9H15V3.6z" />
    </BaseIcon>
  );
}

export function DebtIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 19h16" />
      <path d="M5 15l4.5-4.5 3.5 3L19 7" />
      <path d="M15 7h4v4" />
    </BaseIcon>
  );
}

export function SavingsIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 3l7.5 3.5V12c0 4.5-3 7.8-7.5 9-4.5-1.2-7.5-4.5-7.5-9V6.5L12 3z" />
      <path d="M9.2 12.2l2 2 3.8-4" />
    </BaseIcon>
  );
}

export function PaydayIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
      <path d="M8.5 9h7" />
      <path d="M8.5 13h4" />
      <path d="M8.5 17h7" />
    </BaseIcon>
  );
}

export function RecurringIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
      <path d="M3.5 9.5h17" />
      <path d="M8 2.5v4" />
      <path d="M16 2.5v4" />
      <path d="M9 14.5h6" />
    </BaseIcon>
  );
}

export function ChartIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 19.5h16" />
      <rect x="6" y="12" width="3" height="7.5" rx="0.8" />
      <rect x="11" y="8" width="3" height="11.5" rx="0.8" />
      <rect x="16" y="4.5" width="3" height="15" rx="0.8" />
    </BaseIcon>
  );
}

export function ReportIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 4v11" />
      <path d="M7.5 10.5L12 15l4.5-4.5" />
      <path d="M4 19.5h16" />
    </BaseIcon>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.2M12 18.8V21M4.2 7.5l1.9 1.1M17.9 15.4l1.9 1.1M4.2 16.5l1.9-1.1M17.9 8.6l1.9-1.1" />
    </BaseIcon>
  );
}

export function EyeIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.75" />
    </BaseIcon>
  );
}

export function EyeOffIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 3l18 18" />
      <path d="M10.5 10.6a2.5 2.5 0 003 3" />
      <path d="M6.2 6.6C3.8 8.4 2.5 12 2.5 12s3.5 6.5 9.5 6.5c2 0 3.7-.6 5.2-1.5" />
      <path d="M9.8 5.7c.7-.1 1.4-.2 2.2-.2 6 0 9.5 6.5 9.5 6.5s-1 1.9-2.7 3.5" />
    </BaseIcon>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4.5A1.5 1.5 0 013 13.5v-9A1.5 1.5 0 014.5 3h9A1.5 1.5 0 0115 4.5V5" />
    </BaseIcon>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </BaseIcon>
  );
}

export function ExclamationIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 6v7" />
      <path d="M12 17.5v.01" />
    </BaseIcon>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M7 12h10" />
    </BaseIcon>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </BaseIcon>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />
    </BaseIcon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 5v14M5 12h14" />
    </BaseIcon>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </BaseIcon>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </BaseIcon>
  );
}

export function CollapseIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M9.5 4.5v15" />
    </BaseIcon>
  );
}

export function LogoutIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M10 17l5-5-5-5" />
      <path d="M15 12H3" />
      <path d="M15 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4" />
    </BaseIcon>
  );
}

export function AlertIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 3.5L2.8 19.5h18.4L12 3.5z" />
      <path d="M12 10v4" />
      <circle cx="12" cy="17" r="0.6" fill="currentColor" />
    </BaseIcon>
  );
}

export function TransferIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 8h15" />
      <path d="M15 4l4 4-4 4" />
      <path d="M20 16H5" />
      <path d="M9 12l-4 4 4 4" />
    </BaseIcon>
  );
}

export function EditIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M15.5 4.5l4 4L8 20H4v-4L15.5 4.5z" />
    </BaseIcon>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 7h15" />
      <path d="M9.5 4h5" />
      <path d="M7 7l1 12.5a1.5 1.5 0 001.5 1.5h5a1.5 1.5 0 001.5-1.5L17 7" />
      <path d="M10 11v5M14 11v5" />
    </BaseIcon>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M6.5 9.5L12 15l5.5-5.5" />
    </BaseIcon>
  );
}

export function FilterIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 7h16" />
      <path d="M7 12h10" />
      <path d="M10 17h4" />
    </BaseIcon>
  );
}

export function SortIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M7 4.5v15M3.5 16L7 19.5l3.5-3.5" />
      <path d="M13.5 6h7" />
      <path d="M13.5 12h5" />
      <path d="M13.5 18h3" />
    </BaseIcon>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </BaseIcon>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 9.8h17" />
      <path d="M8 3v3.5M16 3v3.5" />
    </BaseIcon>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M14.5 6.5L9 12l5.5 5.5" />
    </BaseIcon>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M9.5 6.5L15 12l-5.5 5.5" />
    </BaseIcon>
  );
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M7 17L17 7" />
      <path d="M9 7h8v8" />
    </BaseIcon>
  );
}

export function ArrowDownLeftIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M17 7L7 17" />
      <path d="M15 17H7V9" />
    </BaseIcon>
  );
}

export function TrendUpIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </BaseIcon>
  );
}

export function TrendDownIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 7l6 6 4-4 8 8" />
      <path d="M15 17h6v-6" />
    </BaseIcon>
  );
}

export function StarIcon({
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) {
  return (
    <BaseIcon {...props}>
      <path
        d="M12 2.9l2.74 5.55 6.12.89-4.43 4.32 1.05 6.1L12 16.88 6.52 19.76l1.05-6.1-4.43-4.32 6.12-.89L12 2.9z"
        fill={filled ? "currentColor" : "none"}
      />
    </BaseIcon>
  );
}

export function CameraIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 7.5h3l1.6-2.4h5.8l1.6 2.4h3a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V9a1.5 1.5 0 0 1 1.5-1.5Z" />
      <circle cx="12" cy="13" r="3.4" />
    </BaseIcon>
  );
}

export function ImageIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="9.8" r="1.5" />
      <path d="m4.2 17.5 4.8-4.3 3.2 2.8 3.6-3.8 4.5 4.6" />
    </BaseIcon>
  );
}

export function FileIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M13.5 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8.5Z" />
      <path d="M13.5 3.5v5h5M9 13h6M9 16.5h4" />
    </BaseIcon>
  );
}

export function TableIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="4" y="4.5" width="16" height="15" rx="2" />
      <path d="M4 9.5h16M4 14.5h16M10 9.5v10" />
    </BaseIcon>
  );
}

export function RestoreIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <path d="M4.2 3.8v4h4" />
    </BaseIcon>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 15.5V4.5M7.8 8.5 12 4.3l4.2 4.2" />
      <path d="M4.5 15v3A1.5 1.5 0 0 0 6 19.5h12a1.5 1.5 0 0 0 1.5-1.5v-3" />
    </BaseIcon>
  );
}

export function RefreshIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.8 3.8v4h-4" />
    </BaseIcon>
  );
}

export function FlashIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M13 3.5 6 13.5h5l-1 7 7-10h-5Z" />
    </BaseIcon>
  );
}
