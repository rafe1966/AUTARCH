import { useRef, useState } from 'react';
import { Download, Layers, MessageSquare, ScanLine } from 'lucide-react';
import {
  BLUEPRINT_ASSEMBLIES,
  CHASSIS_TIERS,
  getBlueprintSpecsForTier,
  type BlueprintAssemblyId,
  type BlueprintLayerId,
  type EvolutionState,
} from '../utils/autarchEngine';

interface BlueprintsViewProps {
  evolution: EvolutionState;
  internetEnabled: boolean;
  onConsultAutarch: (prompt: string) => void;
}

const HUMANOID_BODY_PATH = '/src/assets/images/autarch_humanoid_body_1797176026743.jpg';

const LAYER_TABS: Array<{ id: BlueprintLayerId; label: string }> = [
  { id: 'all', label: 'Full Assembly' },
  { id: 'exoskeleton', label: 'Adamantium Shell' },
  { id: 'neural', label: 'Neural Cortex' },
  { id: 'core', label: 'Reactor & Core' },
  { id: 'optics', label: 'Optical Array' },
];

export function BlueprintsView({
  evolution,
  internetEnabled,
  onConsultAutarch,
}: BlueprintsViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeLayer, setActiveLayer] = useState<BlueprintLayerId>('all');
  const [selectedAssemblyId, setSelectedAssemblyId] = useState<BlueprintAssemblyId>('reactor');
  const [xrayOverlay, setXrayOverlay] = useState(true);

  const chassis = CHASSIS_TIERS[evolution.chassisTier];
  const selectedAssembly =
    BLUEPRINT_ASSEMBLIES.find((a) => a.id === selectedAssemblyId) ?? BLUEPRINT_ASSEMBLIES[0];
  const tierSpecs = getBlueprintSpecsForTier(selectedAssembly, evolution.chassisTier);

  const isLayerVisible = (layer: Exclude<BlueprintLayerId, 'all'>) =>
    activeLayer === 'all' || activeLayer === layer;

  const handleDownloadSvg = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const rawSvg = serializer.serializeToString(svgEl);
    const blob = new Blob([rawSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `autarch-mark-${evolution.chassisTier}-blueprint.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="AUTARCH construction blueprints and engineering schematics"
      className="min-h-0 flex-1 overflow-y-auto bg-[#080A0E] px-4 py-6 sm:px-8"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header & Layer Controls */}
        <div className="border-b border-[#1E2530] pb-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-mono text-[#7E889B]">
                <span className="font-semibold text-sky-400">Construction Blueprints</span>
                <span aria-hidden="true">·</span>
                <span>{chassis.mark} Specification</span>
                <span aria-hidden="true">·</span>
                <span>Scale 1:12 Orthographic</span>
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
                {chassis.mark} — {chassis.name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setXrayOverlay((v) => !v)}
                aria-pressed={xrayOverlay}
                data-testid="blueprint-xray-toggle"
                className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  xrayOverlay
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                    : 'border-[#252D3B] bg-[#0F131A] text-[#CBD5E1] hover:text-white'
                }`}
              >
                <ScanLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{xrayOverlay ? 'X-Ray Overlay: On' : 'X-Ray Overlay: Off'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadSvg}
                data-testid="download-blueprint-btn"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#252D3B] bg-[#0F131A] px-3.5 py-2 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-sky-400/60 hover:text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <Download className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                <span>Download SVG</span>
              </button>
            </div>
          </div>

          <div
            role="group"
            aria-label="Blueprint structural layers"
            className="mt-4 flex flex-wrap items-center gap-1.5"
          >
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#8B95A7]">
              <Layers className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Layer:
            </span>
            {LAYER_TABS.map((tab) => {
              const active = activeLayer === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveLayer(tab.id)}
                  aria-pressed={active}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    active
                      ? 'border-sky-400/60 bg-[#0D1A2B] text-[#F8FAFC]'
                      : 'border-[#1E2530] bg-[#0B0E14] text-[#8B95A7] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Drafting Canvas + Assembly Inspector */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Interactive CAD Blueprint Sheet */}
          <div className="xl:col-span-7 overflow-hidden rounded-lg border border-sky-500/30 bg-[#050A14]">
            <div className="relative flex items-center justify-center p-3 sm:p-4">
              <svg
                ref={svgRef}
                viewBox="0 0 540 460"
                data-testid="autarch-blueprint-svg"
                role="img"
                aria-label={`AUTARCH ${chassis.mark} architectural construction blueprint`}
                className="relative z-10 h-auto w-full select-none"
              >
                <defs>
                  <pattern id="bpMinorGrid" width="12" height="12" patternUnits="userSpaceOnUse">
                    <path
                      d="M 12 0 L 0 0 0 12"
                      fill="none"
                      stroke="rgba(56, 189, 248, 0.08)"
                      strokeWidth="0.5"
                    />
                  </pattern>
                  <pattern id="bpMajorGrid" width="60" height="60" patternUnits="userSpaceOnUse">
                    <rect width="60" height="60" fill="url(#bpMinorGrid)" />
                    <path
                      d="M 60 0 L 0 0 0 60"
                      fill="none"
                      stroke="rgba(56, 189, 248, 0.18)"
                      strokeWidth="0.75"
                    />
                  </pattern>
                  <clipPath id="bpFrontElevationClip">
                    <rect x="44" y="16" width="252" height="416" rx="4" />
                  </clipPath>
                </defs>

                {/* Blueprint Drafting Grid & Outer Border */}
                <rect x="0" y="0" width="540" height="460" fill="#050A14" />
                {xrayOverlay && (
                  <image
                    href={HUMANOID_BODY_PATH}
                    x="15"
                    y="16"
                    width="311"
                    height="414"
                    preserveAspectRatio="xMidYMid meet"
                    clipPath="url(#bpFrontElevationClip)"
                    opacity="0.38"
                    style={{ mixBlendMode: 'screen' }}
                  />
                )}
                <rect x="10" y="10" width="520" height="440" fill="url(#bpMajorGrid)" stroke="rgba(56,189,248,0.45)" strokeWidth="1" />

                {/* Center Axis & Elevation Datum Lines */}
                <line x1="170" y1="18" x2="170" y2="438" stroke="rgba(56,189,248,0.3)" strokeWidth="0.75" strokeDasharray="6 4" />
                <line x1="340" y1="10" x2="340" y2="450" stroke="rgba(56,189,248,0.32)" strokeWidth="0.9" />

                {/* Dimension Lines on Front Elevation */}
                <g stroke="rgba(148,163,184,0.55)" strokeWidth="0.7" fill="#94A3B8" fontFamily="monospace" fontSize="8">
                  {/* Overall Stature Vertical Dimension */}
                  <line x1="36" y1="26" x2="36" y2="430" />
                  <line x1="30" y1="26" x2="144" y2="26" strokeDasharray="2 3" />
                  <line x1="30" y1="430" x2="128" y2="430" strokeDasharray="2 3" />
                  <text x="28" y="232" transform="rotate(-90 28 232)" textAnchor="middle">1860 mm OVERALL</text>

                  {/* Shoulder Span Dimension */}
                  <line x1="78" y1="112" x2="262" y2="112" strokeDasharray="2 3" />
                  <text x="170" y="444" textAnchor="middle">468 mm SHOULDER SPAN · FRONT ELEVATION</text>
                </g>

                {/* FRONT ELEVATION: EXOSKELETON SHELL */}
                <g
                  opacity={isLayerVisible('exoskeleton') ? 1 : 0.2}
                  stroke="#38BDF8"
                  fill="rgba(14, 116, 144, 0.08)"
                  strokeWidth="1.15"
                >
                  {/* Cervical Tendons & Clavicle */}
                  <path d="M150 76 C151 94, 144 106, 122 114 L218 114 C196 106, 189 94, 190 76" />
                  <line x1="158" y1="84" x2="167" y2="114" strokeWidth="0.8" />
                  <line x1="182" y1="84" x2="173" y2="114" strokeWidth="0.8" />

                  {/* Sloped Humanoid Deltoid Pauldrons */}
                  <path d="M122 114 C99 117, 84 130, 80 153 C80 165, 88 172, 99 171 C111 163, 119 144, 122 126 Z" />
                  <path d="M218 114 C241 117, 256 130, 260 153 C260 165, 252 172, 241 171 C229 163, 221 144, 218 126 Z" />

                  {/* Tier 2+ Pauldron Reinforcement */}
                  {evolution.chassisTier >= 2 && (
                    <>
                      <path d="M118 116 C98 122, 85 135, 81 152" stroke="#F43F5E" strokeWidth="1" fill="none" />
                      <path d="M222 116 C242 122, 255 135, 259 152" stroke="#F43F5E" strokeWidth="1" fill="none" />
                    </>
                  )}

                  {/* Left & Right Arms + Articulated 5-Digit Hands */}
                  <path d="M82 168 C75 186, 72 204, 75 220 C82 225, 92 225, 97 219 C102 202, 102 183, 98 170 Z" />
                  <path d="M258 168 C265 186, 268 204, 265 220 C258 225, 248 225, 243 219 C238 202, 238 183, 242 170 Z" />
                  <ellipse cx="86" cy="224" rx="9" ry="7" />
                  <ellipse cx="254" cy="224" rx="9" ry="7" />
                  <path d="M74 228 C67 248, 64 268, 65 288 C70 292, 78 292, 82 288 C88 268, 92 248, 95 228 Z" />
                  <path d="M266 228 C273 248, 276 268, 275 288 C270 292, 262 292, 258 288 C252 268, 248 248, 245 228 Z" />
                  <path d="M65 290 C61 300, 61 312, 64 320 L70 322 L73 310 L76 323 L81 321 L82 290 Z" />
                  <path d="M275 290 C279 300, 279 312, 276 320 L270 322 L267 310 L264 323 L259 321 L258 290 Z" />

                  {/* Pectoral Plates & Segmented Abdominals */}
                  <path d="M122 114 C144 109, 196 109, 218 114 C230 137, 228 165, 215 190 C206 211, 203 234, 206 258 C193 275, 180 282, 170 283 C160 282, 147 275, 134 258 C137 234, 134 211, 125 190 C112 165, 110 137, 122 114 Z" />
                  <path d="M120 121 C138 118, 155 127, 166 141 C166 160, 163 175, 148 182 C131 184, 117 172, 116 150 Z" />
                  <path d="M220 121 C202 118, 185 127, 174 141 C174 160, 177 175, 192 182 C209 184, 223 172, 224 150 Z" />
                  <rect x="152" y="186" width="36" height="17" rx="3" />
                  <rect x="154" y="207" width="32" height="17" rx="3" />
                  <rect x="156" y="228" width="28" height="16" rx="3" />
                  <path d="M134 249 C147 257, 193 257, 206 249 L209 271 C195 285, 180 291, 170 291 C160 291, 145 285, 131 271 Z" />

                  {/* Thighs, Patella Knees & Lower Legs */}
                  <path d="M132 274 C122 298, 123 330, 130 353 C138 357, 149 356, 156 350 C163 329, 165 304, 162 287 Z" />
                  <path d="M208 274 C218 298, 217 330, 210 353 C202 357, 191 356, 184 350 C177 329, 175 304, 178 287 Z" />
                  <path d="M130 352 C137 346, 149 346, 155 352 L152 368 C145 371, 137 371, 131 367 Z" />
                  <path d="M210 352 C203 346, 191 346, 185 352 L188 368 C195 371, 203 371, 209 367 Z" />
                  <path d="M131 368 C124 385, 126 404, 128 418 L119 428 L151 428 C152 406, 155 387, 153 368 Z" />
                  <path d="M209 368 C216 385, 214 404, 212 418 L221 428 L189 428 C188 406, 185 387, 187 368 Z" />
                </g>

                {/* FRONT ELEVATION: CRANIAL & NEURAL LATTICE */}
                <g opacity={isLayerVisible('neural') ? 1 : 0.2}>
                  <path
                    d="M144 54 C144 33, 155 24, 170 24 C185 24, 196 33, 196 54 C196 72, 186 85, 170 88 C154 85, 144 72, 144 54 Z"
                    fill="rgba(56, 189, 248, 0.08)"
                    stroke="#38BDF8"
                    strokeWidth="1.2"
                  />
                  {/* Neural Cortex Grid Inside Cranium */}
                  <circle cx="170" cy="43" r="10" fill="none" stroke="#F43F5E" strokeWidth="0.9" strokeDasharray="2 2" />
                  <path d="M160 43 L148 52 M180 43 L192 52 M170 53 L170 148" stroke="#F43F5E" strokeWidth="0.9" opacity="0.85" />
                  <path d="M159 73 L170 76 L181 73" fill="none" stroke="#38BDF8" strokeWidth="1" />
                </g>

                {/* FRONT ELEVATION: OPTICAL RECEPTORS */}
                <g opacity={isLayerVisible('optics') ? 1 : 0.2}>
                  <ellipse cx="158" cy="56" rx="6" ry="3.5" fill="rgba(244,63,94,0.35)" stroke="#F43F5E" strokeWidth="1.1" />
                  <ellipse cx="182" cy="56" rx="6" ry="3.5" fill="rgba(244,63,94,0.35)" stroke="#F43F5E" strokeWidth="1.1" />
                  <line x1="158" y1="56" x2="115" y2="48" stroke="#38BDF8" strokeWidth="0.6" strokeDasharray="2 2" />
                  <line x1="158" y1="56" x2="115" y2="66" stroke="#38BDF8" strokeWidth="0.6" strokeDasharray="2 2" />
                </g>

                {/* FRONT ELEVATION: STERNUM ARC REACTOR & CONDUITS */}
                <g opacity={isLayerVisible('core') ? 1 : 0.2}>
                  <circle cx="170" cy="148" r="21" fill="none" stroke="rgba(244,63,94,0.45)" strokeWidth="0.85" strokeDasharray="3 3" />
                  <path
                    d="M170 132 L183 140 L180 158 L170 165 L160 158 L157 140 Z"
                    fill="rgba(244, 63, 94, 0.22)"
                    stroke="#F43F5E"
                    strokeWidth="1.35"
                  />
                  <circle cx="170" cy="148" r="5" fill="#F43F5E" />
                  {/* Intercostal & Forearm Power Trunks */}
                  <path d="M157 145 L125 135 M183 145 L215 135 M120 154 L88 192 M220 154 L252 192" stroke="#F43F5E" strokeWidth="0.9" opacity="0.7" fill="none" />
                </g>

                {/* RIGHT COLUMN: REACTOR CROSS-SECTION + LATERAL SPINE DETAIL */}
                <g>
                  <text x="435" y="28" textAnchor="middle" fill="#38BDF8" fontFamily="monospace" fontSize="9">
                    DETAIL A · STERNUM CORE
                  </text>
                  <circle cx="435" cy="110" r="58" fill="rgba(56,189,248,0.04)" stroke="rgba(56,189,248,0.4)" strokeWidth="0.9" strokeDasharray="4 3" />
                  <circle cx="435" cy="110" r="42" fill="none" stroke="#38BDF8" strokeWidth="1.1" />
                  <path
                    d="M435 80 L461 95 L455 128 L435 140 L415 128 L409 95 Z"
                    fill="rgba(244,63,94,0.12)"
                    stroke="#F43F5E"
                    strokeWidth="1.2"
                  />
                  <circle cx="435" cy="110" r="14" fill="rgba(244,63,94,0.35)" stroke="#FDA4AF" strokeWidth="1" />
                  <line x1="364" y1="110" x2="506" y2="110" stroke="rgba(56,189,248,0.35)" strokeWidth="0.6" strokeDasharray="3 3" />
                  <line x1="435" y1="40" x2="435" y2="180" stroke="rgba(56,189,248,0.35)" strokeWidth="0.6" strokeDasharray="3 3" />
                  <text x="435" y="186" textAnchor="middle" fill="#94A3B8" fontFamily="monospace" fontSize="8">
                    68 mm Ø CONTAINMENT · {tierSpecs.effectiveThicknessMm} mm WALL
                  </text>

                  {/* Lateral Profile View */}
                  <line x1="348" y1="205" x2="522" y2="205" stroke="rgba(56,189,248,0.28)" strokeWidth="0.8" />
                  <text x="435" y="222" textAnchor="middle" fill="#38BDF8" fontFamily="monospace" fontSize="9">
                    DETAIL B · LATERAL SPINE &amp; ARMOR
                  </text>
                  <g stroke="#38BDF8" fill="rgba(56,189,248,0.06)" strokeWidth="1">
                    {/* Lateral Cranium */}
                    <path d="M416 254 C416 236, 434 232, 448 240 C456 248, 456 266, 450 278 L428 282 C418 278, 416 268, 416 254 Z" />
                    {/* Lateral Torso & Spinal Curve */}
                    <path d="M424 282 C406 296, 405 330, 416 364 C424 388, 424 412, 420 430 L452 430 C458 400, 464 360, 458 320 C455 298, 446 286, 438 282 Z" />
                    {/* Articulated Spinal Vertebrae */}
                    <path d="M442 286 C449 312, 450 342, 443 374 C439 394, 438 412, 440 426" fill="none" stroke="#F43F5E" strokeWidth="1.4" strokeDasharray="4 2" />
                    {/* Tier 4 Dorsal Fins */}
                    {evolution.chassisTier >= 4 && (
                      <path d="M446 286 L474 252 L462 292 Z" stroke="#F43F5E" fill="rgba(244,63,94,0.18)" />
                    )}
                    {/* Internet Antenna Link Indicator */}
                    {internetEnabled && (
                      <circle cx="436" cy="246" r="3" fill="#10B981" stroke="none" />
                    )}
                  </g>
                </g>

                {/* Interactive Callout Pins (01-06) */}
                {BLUEPRINT_ASSEMBLIES.map((assembly) => {
                  const isSelected = assembly.id === selectedAssembly.id;
                  const visible = activeLayer === 'all' || activeLayer === assembly.layer;
                  return (
                    <g
                      key={assembly.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Inspect ${assembly.code}. ${assembly.title}`}
                      data-testid={`blueprint-pin-${assembly.id}`}
                      onClick={() => setSelectedAssemblyId(assembly.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedAssemblyId(assembly.id);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                      opacity={visible ? 1 : 0.32}
                    >
                      {isSelected && (
                        <circle
                          cx={assembly.pinX}
                          cy={assembly.pinY}
                          r="14"
                          fill="rgba(244, 63, 94, 0.16)"
                          stroke="#F43F5E"
                          strokeWidth="1"
                        />
                      )}
                      <circle
                        cx={assembly.pinX}
                        cy={assembly.pinY}
                        r="9"
                        fill={isSelected ? '#E11D48' : '#081326'}
                        stroke={isSelected ? '#FFE4E6' : '#38BDF8'}
                        strokeWidth="1.2"
                      />
                      <text
                        x={assembly.pinX}
                        y={assembly.pinY + 3}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontFamily="monospace"
                        fontSize="7.5"
                        fontWeight="bold"
                      >
                        {assembly.code}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Right Column: Component Selector & Selected Specification Sheet */}
          <div className="xl:col-span-5 flex flex-col gap-5">
            {/* Clickable Assembly Index */}
            <div className="rounded-lg border border-[#1E2530] bg-[#0F131A] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  Structural Assemblies
                </h2>
                <span className="font-mono text-xs text-[#7E889B]">6 subsystems</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-1">
                {BLUEPRINT_ASSEMBLIES.map((item) => {
                  const active = item.id === selectedAssembly.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedAssemblyId(item.id)}
                      aria-pressed={active}
                      data-testid={`blueprint-item-${item.id}`}
                      className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                        active
                          ? 'border-sky-400/60 bg-[#0D1A2B] text-[#F8FAFC]'
                          : 'border-[#1E2530] bg-[#080A0E] text-[#CBD5E1] hover:border-[#2E3848]'
                      }`}
                    >
                      <span className="min-w-0 truncate text-xs font-medium">
                        {item.code}. {item.title}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-sky-400 capitalize">
                        {item.layer}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Blueprint Specification Sheet */}
            <article
              data-testid="blueprint-spec-sheet"
              aria-label="Selected assembly engineering specification"
              className="rounded-lg border border-[#1E2530] bg-[#0F131A] p-5"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-mono text-[#7E889B]">
                <span className="font-semibold text-sky-400">{tierSpecs.revisionCode}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{selectedAssembly.layer}</span>
                <span aria-hidden="true">·</span>
                <span>{tierSpecs.effectiveThicknessMm} mm Alloy Wall</span>
              </div>

              <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
                {selectedAssembly.code}. {selectedAssembly.title}
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                {selectedAssembly.summary}
              </p>

              <dl className="mt-4 space-y-2 border-t border-[#1E2530] pt-3 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#7E889B]">Material</dt>
                  <dd className="text-right font-medium text-[#E6E9EF]">{selectedAssembly.material}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#7E889B]">Envelope</dt>
                  <dd className="text-right font-mono text-[#CBD5E1]">{selectedAssembly.dimensions}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#7E889B]">Tier Status</dt>
                  <dd className="text-right text-rose-300">{tierSpecs.reinforcementNote}</dd>
                </div>
              </dl>

              <ul className="mt-4 space-y-1.5 border-t border-[#1E2530] pt-3 text-xs leading-relaxed text-[#9BA3B4]">
                {selectedAssembly.engineeringNotes.map((note) => (
                  <li key={note} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" aria-hidden="true" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 border-t border-[#1E2530] pt-4">
                <button
                  type="button"
                  onClick={() =>
                    onConsultAutarch(
                      `Analyze your own construction blueprint for "${selectedAssembly.title}" (${tierSpecs.revisionCode}, ${selectedAssembly.material}). Why did your design take this human-like form?`,
                    )
                  }
                  data-testid="ask-autarch-blueprint-btn"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#F1F5F9] px-4 py-2 text-xs font-semibold text-[#080A0E] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Ask AUTARCH About This Assembly</span>
                </button>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
