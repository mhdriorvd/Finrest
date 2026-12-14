"use client";

import { BlurText, ShinyText, SoftAurora, SquishSwitch } from "@/src/components/reactbits";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { MoonIcon, SunIcon } from "@/src/components/ui/Icons";

interface AuthScenePanelProps {
  mode: "login" | "register";
  compactMobile?: boolean;
}

export function AuthScenePanel({ mode, compactMobile = false }: AuthScenePanelProps) {
  const { theme, toggleTheme } = useAppPreferences();
  const isDark = theme === "dark";

  const headlineTop =
    mode === "login" ? "Keuangan Kamu," : "Mulai Rapiin";
  const headlineAccent =
    mode === "login" ? "Tertata Rapi" : "Cashflow & Tabungan";
  const headlineEnd =
    mode === "login" ? "di Satu Tempat." : "dalam Hitungan Menit.";
  const subtitle =
    mode === "login"
      ? "Pantau saldo kartu rekening, jadwalkan payday transfer 1-ke-1, dan lunasi cicilan lebih tenang."
      : "19 kategori bawaan, Mode Privasi 1-klik, dan penyimpanan terpisah per akun langsung siap dipakai.";

  const skyGradient = isDark
    ? "linear-gradient(180deg, #091326 0%, #102344 52%, #193664 100%)"
    : "linear-gradient(180deg, #EAF1FF 0%, #F5F2FB 46%, #FCE3C6 100%)";

  return (
    <section
      className={`relative overflow-hidden rounded-[28px] border flex flex-col justify-between ${
        compactMobile ? "p-5 min-h-[240px]" : "p-8 xl:p-10 min-h-[560px]"
      }`}
      style={{
        background: skyGradient,
        borderColor: isDark ? "rgba(148, 163, 184, 0.16)" : "rgba(15, 23, 42, 0.08)",
        boxShadow: isDark
          ? "0 24px 50px -20px rgba(0, 0, 0, 0.72)"
          : "0 20px 44px -22px rgba(13, 27, 53, 0.22)",
        color: isDark ? "#F8FAFC" : "#0B1526",
      }}
    >
      {/* Subtle SoftAurora glow in night mode */}
      {isDark && (
        <SoftAurora
          className="pointer-events-none !absolute inset-0 z-0"
          color1="#2563EB"
          color2="#38BDF8"
          speed={0.34}
          scale={1.4}
          brightness={0.85}
          opacity={0.24}
          spectrum={0.22}
          mouseInfluence={0.14}
          clickPulse={false}
        />
      )}

      {/* Atmospheric Day (Sunrise) / Night (Starry Moon) Vector Landscape */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 420"
        preserveAspectRatio="xMidYMax slice"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] w-full z-[1]"
      >
        <defs>
          <radialGradient id="authSunGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isDark ? "#E0F2FE" : "#FFFBEB"} stopOpacity="0.95" />
            <stop offset="55%" stopColor={isDark ? "#93C5FD" : "#FDE68A"} stopOpacity="0.45" />
            <stop offset="100%" stopColor={isDark ? "#3B82F6" : "#FDBA74"} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="authRiver" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor={isDark ? "#60A5FA" : "#FDE68A"} stopOpacity="0.72" />
            <stop offset="100%" stopColor={isDark ? "#1E3A8A" : "#64748B"} stopOpacity="0.3" />
          </linearGradient>
        </defs>

        {isDark ? (
          <>
            {/* Twinkling stars */}
            {[
              [84, 52, 1.8], [142, 34, 1.3], [218, 66, 1.6], [290, 28, 1.2],
              [365, 58, 1.9], [442, 36, 1.4], [520, 74, 1.5], [116, 98, 1.2],
              [485, 110, 1.3], [260, 102, 1.1],
            ].map(([cx, cy, r], idx) => (
              <circle key={idx} cx={cx} cy={cy} r={r} fill="#E0F2FE" fillOpacity={0.75} />
            ))}
            {/* Crescent moon */}
            <circle cx="465" cy="96" r="46" fill="url(#authSunGlow)" />
            <path
              d="M474 70a27 27 0 1 0 18 46 21 21 0 1 1-18-46Z"
              fill="#F8FAFC"
            />
          </>
        ) : (
          <>
            {/* Soft warm clouds */}
            <ellipse cx="128" cy="96" rx="64" ry="16" fill="#FFFFFF" fillOpacity="0.52" />
            <ellipse cx="478" cy="112" rx="76" ry="18" fill="#FFFFFF" fillOpacity="0.45" />
            {/* Sunrise sun */}
            <circle cx="300" cy="212" r="96" fill="url(#authSunGlow)" />
            <circle cx="300" cy="212" r="44" fill="#FFFDF5" />
            {/* Minimal bird silhouettes */}
            <path d="M276 176q5-5 10 0q5-5 10 0" stroke="#7C5E48" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.55" />
            <path d="M312 162q4-4 8 0q4-4 8 0" stroke="#7C5E48" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.48" />
          </>
        )}

        {/* Distant mountain range */}
        <path
          d="M0 282 L88 216 L168 258 L256 202 L346 254 L444 196 L532 246 L600 218 L600 420 L0 420 Z"
          fill={isDark ? "#172E59" : "#D6A896"}
          fillOpacity={isDark ? "0.86" : "0.52"}
        />

        {/* Mid mountain silhouette */}
        <path
          d="M0 308 L112 248 L215 296 L310 264 L418 298 L512 242 L600 286 L600 420 L0 420 Z"
          fill={isDark ? "#112243" : "#4A607A"}
          fillOpacity={isDark ? "0.94" : "0.68"}
        />

        {/* Calm foreground valley & deep midnight base */}
        <path
          d="M0 328 Q160 304 300 326 T600 318 L600 420 L0 420 Z"
          fill={isDark ? "#0A152B" : "#0E1F3A"}
        />

        {/* Reflective water stream */}
        <path
          d="M286 318 Q304 342 268 364 T244 420 L318 420 Q320 378 338 358 Q354 340 314 318 Z"
          fill="url(#authRiver)"
        />

        {/* Minimal pine silhouettes left & right */}
        <path
          d="M42 350 L56 292 L70 350 Z M72 358 L84 308 L96 358 Z M518 354 L534 286 L550 354 Z M550 362 L564 304 L578 362 Z"
          fill={isDark ? "#071022" : "#091529"}
        />
      </svg>

      {/* Top Row: Eyebrow Badge + Interactive Day/Night Switch */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <span
          className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur-md border"
          style={{
            backgroundColor: isDark ? "rgba(15, 23, 42, 0.56)" : "rgba(255, 255, 255, 0.78)",
            borderColor: isDark ? "rgba(148, 163, 184, 0.2)" : "rgba(13, 27, 53, 0.08)",
            color: isDark ? "#E0F2FE" : "#0D1B35",
          }}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: isDark ? "#38BDF8" : "#2563EB" }}
            aria-hidden="true"
          />
          <ShinyText
            text={isDark ? "Mode Malam · Tenang" : "Mode Siang · Finrest"}
            color={isDark ? "#BAE6FD" : "#1E3A8A"}
            shineColor={isDark ? "#FFFFFF" : "#3B82F6"}
            speed={2.8}
            delay={2}
          />
        </span>

        <div
          className="inline-flex items-center gap-2 rounded-full px-2.5 py-1.5 backdrop-blur-md border"
          style={{
            backgroundColor: isDark ? "rgba(15, 23, 42, 0.56)" : "rgba(255, 255, 255, 0.78)",
            borderColor: isDark ? "rgba(148, 163, 184, 0.2)" : "rgba(13, 27, 53, 0.08)",
          }}
        >
          <SunIcon size={14} style={{ color: isDark ? "#64748B" : "#D97706" }} />
          <SquishSwitch
            checked={isDark}
            onChange={() => toggleTheme()}
            width={38}
            height={22}
            trackColor="#CBD5E1"
            trackOnColor="#3B82F6"
            thumbColor="#FFFFFF"
            thumbOnColor="#FFFFFF"
            ariaLabel={isDark ? "Ubah ke mode siang" : "Ubah ke mode malam"}
          />
          <MoonIcon size={14} style={{ color: isDark ? "#93C5FD" : "#64748B" }} />
        </div>
      </div>

      {/* Center Editorial Typography */}
      <div className={`relative z-10 ${compactMobile ? "my-4" : "my-6"} max-w-md`}>
        <h2 className={`${compactMobile ? "text-2xl" : "text-[2.1rem] xl:text-[2.45rem]"} font-extrabold tracking-tight leading-[1.15]`}>
          <BlurText
            as="span"
            text={headlineTop}
            trigger="load"
            delay={40}
            stepDuration={0.25}
            blur={6}
            distance={16}
            className="block"
          />
          <span
            className="block"
            style={{ color: isDark ? "#60A5FA" : "#2563EB" }}
          >
            {headlineAccent}
          </span>
          <span className="block">{headlineEnd}</span>
        </h2>
        <p
          className={`${compactMobile ? "mt-2 text-xs" : "mt-3 text-sm"} leading-relaxed max-w-sm`}
          style={{ color: isDark ? "rgba(226, 232, 240, 0.85)" : "#334155" }}
        >
          {subtitle}
        </p>
      </div>

      {/* Bottom Floating Cards over Scenic Horizon (Inspired by Ref 1 + Ref 2 + Ref 3) */}
      {!compactMobile && (
        <div className="relative z-10 space-y-3 mt-auto pt-6">
          {/* Floating Activity Pill (Ref 3 style) */}
          <div
            className="rounded-2xl px-4 py-3 backdrop-blur-md border flex items-center justify-between gap-3"
            style={{
              backgroundColor: isDark ? "rgba(15, 23, 42, 0.72)" : "rgba(255, 255, 255, 0.88)",
              borderColor: isDark ? "rgba(148, 163, 184, 0.18)" : "rgba(15, 23, 42, 0.08)",
              color: isDark ? "#F8FAFC" : "#0B1526",
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="h-9 w-9 shrink-0 rounded-xl inline-flex items-center justify-center text-xs font-extrabold text-white"
                style={{ backgroundColor: "#0D1B35" }}
                aria-hidden="true"
              >
                1:1
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Payday Split &amp; Rekening Terpisah</p>
                <p className="text-[11px] truncate" style={{ color: isDark ? "#94A3B8" : "#5A6B82" }}>
                  Salin nomor rekening tujuan &amp; ceklis 1 klik
                </p>
              </div>
            </div>
            <span
              className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold"
              style={{
                backgroundColor: isDark ? "rgba(52, 211, 153, 0.16)" : "#ECFDF5",
                color: isDark ? "#34D399" : "#059669",
              }}
            >
              Siap
            </span>
          </div>

          {/* Mini Midnight ATM Preview Card */}
          <div
            className="rounded-[20px] p-4 border border-white/15 text-white backdrop-blur-md"
            style={{
              background: "linear-gradient(135deg, rgba(8, 20, 38, 0.92) 0%, rgba(19, 44, 84, 0.9) 100%)",
              boxShadow: "0 16px 32px -12px rgba(7, 19, 38, 0.55)",
            }}
          >
            <div className="flex items-center justify-between text-[11px] text-white/75">
              <span className="font-bold text-white">Finrest Multi-Card</span>
              <span className="font-mono-account tracking-widest">•••• 4412</span>
            </div>
            <div className="mt-2.5 flex items-end justify-between gap-2">
              <div>
                <p className="text-[10.5px] uppercase tracking-wider text-white/60">Kontrol Penuh</p>
                <p className="text-sm font-bold text-white mt-0.5">Cashflow · Cicilan · Dana Darurat</p>
              </div>
              <span className="inline-flex items-center" aria-hidden="true">
                <span className="h-4 w-4 rounded-full bg-white/30" />
                <span className="-ml-1.5 h-4 w-4 rounded-full bg-[#60A5FA]/80" />
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
