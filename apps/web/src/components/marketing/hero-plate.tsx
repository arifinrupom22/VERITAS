import type { CSSProperties } from "react";

const CX = 310;
const CY = 300;
const NODE_RADIUS = 186;

const ticks = Array.from({ length: 72 }, (_, index) => {
  const angle = (index * 5 * Math.PI) / 180;
  const major = index % 6 === 0;
  const r1 = major ? 224 : 232;
  const r2 = 243;
  return {
    x1: CX + Math.cos(angle) * r1,
    y1: CY + Math.sin(angle) * r1,
    x2: CX + Math.cos(angle) * r2,
    y2: CY + Math.sin(angle) * r2,
    major,
  };
});

const nodes = [
  { id: "01", label: "Test", angle: -45, active: true },
  { id: "02", label: "Diagnose", angle: 45, active: false },
  { id: "03", label: "Improve", angle: 135, active: false },
  { id: "04", label: "Verify", angle: 225, active: false },
].map((node) => {
  const rad = (node.angle * Math.PI) / 180;
  return {
    ...node,
    x: CX + Math.cos(rad) * NODE_RADIUS,
    y: CY + Math.sin(rad) * NODE_RADIUS,
  };
});

function tagStyle(x: number, y: number): CSSProperties {
  const pct = `${(x / 640) * 100}%`;
  const gap = "clamp(11px, 2.2vw, 20px)";
  if (x > CX) {
    return {
      top: `${(y / 700) * 100}%`,
      left: `calc(${pct} + ${gap})`,
      transform: "translateY(-50%)",
    };
  }
  return {
    top: `${(y / 700) * 100}%`,
    left: `calc(${pct} - ${gap})`,
    transform: "translate(-100%, -50%)",
  };
}

/**
 * Hero centerpiece: an engraved "verification astrolabe" standing on a stack of
 * ledger plates. Ticks and orbit drift slowly, the red evidence thread flows,
 * and the active step pulses. Pure illustration — no live data.
 */
export function HeroPlate() {
  return (
    <div
      className="relative mx-auto w-full max-w-[560px] select-none"
      role="img"
      aria-label="Engraved illustration: a verification compass on a stack of ledger plates, with four numbered steps — test, diagnose, improve and verify — joined by a red evidence thread."
    >
      <svg viewBox="0 0 640 700" className="h-auto w-full overflow-visible" aria-hidden="true">
        <defs>
          <pattern id="plate-halftone" width="7" height="7" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.5" fill="var(--color-primary)" />
          </pattern>
          <radialGradient id="plate-halftone-fade" cx="50%" cy="50%" r="50%">
            <stop offset="0.35" stopColor="white" stopOpacity="0" />
            <stop offset="0.72" stopColor="white" stopOpacity="0.6" />
            <stop offset="1" stopColor="white" stopOpacity="1" />
          </radialGradient>
          <mask id="plate-halftone-mask">
            <circle cx="322" cy="292" r="268" fill="url(#plate-halftone-fade)" />
          </mask>
          <pattern
            id="plate-hatch"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              stroke="var(--color-foreground)"
              strokeWidth="1"
              opacity="0.35"
            />
          </pattern>
          <path id="plate-arc" d="M 160 300 A 150 150 0 0 1 460 300" />
        </defs>

        {/* Halftone sun behind the instrument */}
        <circle cx="322" cy="292" r="268" fill="var(--color-primary)" opacity="0.06" />
        <g mask="url(#plate-halftone-mask)">
          <circle cx="322" cy="292" r="268" fill="url(#plate-halftone)" opacity="0.7" />
        </g>
        <circle
          cx={CX}
          cy={CY}
          r="262"
          fill="none"
          stroke="var(--color-foreground)"
          strokeOpacity="0.22"
          strokeWidth="1.2"
          strokeDasharray="2 8"
        />

        {/* Cut-paper clouds behind the plinth */}
        <g>
          <path
            d="M 6 474 C 52 438 104 448 136 470 C 166 448 214 458 236 488 C 170 512 70 512 6 498 Z"
            fill="var(--color-accent)"
            opacity="0.14"
          />
          <path
            d="M 6 474 C 52 438 104 448 136 470 C 166 448 214 458 236 488 C 170 512 70 512 6 498 Z"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="1.6"
            opacity="0.4"
          />
          <path
            d="M 634 420 C 588 386 536 396 506 420 C 474 400 428 410 408 440 C 470 462 570 460 634 444 Z"
            fill="var(--color-accent)"
            opacity="0.12"
          />
          <path
            d="M 634 420 C 588 386 536 396 506 420 C 474 400 428 410 408 440 C 470 462 570 460 634 444 Z"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="1.6"
            opacity="0.35"
          />
        </g>

        {/* Ground shadow + pencil arcs under the ledger stack */}
        <ellipse cx="310" cy="660" rx="230" ry="10" fill="var(--color-foreground)" opacity="0.08" />
        <path
          d="M 52 662 C 150 692 470 692 588 656"
          fill="none"
          stroke="var(--color-foreground)"
          strokeWidth="1.2"
          strokeDasharray="2 7"
          opacity="0.3"
        />

        {/* Ledger stack: lower volume */}
        <path
          d="M 132 586 H 488 L 526 630 H 94 Z"
          fill="var(--color-surface)"
          stroke="var(--color-foreground)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 94 630 H 526 V 656 H 94 Z"
          fill="var(--color-elevated)"
          stroke="var(--color-foreground)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 102 638 H 518 M 102 646 H 518"
          stroke="var(--color-foreground)"
          strokeWidth="1"
          opacity="0.25"
        />
        <path
          d="M 142 598 H 478 M 120 614 H 500"
          stroke="var(--color-foreground)"
          strokeWidth="1"
          opacity="0.2"
        />

        {/* Ledger stack: upper volume */}
        <path
          d="M 160 512 H 460 L 492 556 H 128 Z"
          fill="var(--color-surface)"
          stroke="var(--color-foreground)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 170 524 H 450 M 154 538 H 470"
          stroke="var(--color-foreground)"
          strokeWidth="1"
          opacity="0.22"
        />
        <path
          d="M 128 556 H 492 V 582 H 128 Z"
          fill="var(--color-elevated)"
          stroke="var(--color-foreground)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 134 560 H 486 V 578 H 134 Z"
          fill="url(#plate-hatch)"
          opacity="0.45"
        />
        <rect x="146" y="562" width="16" height="14" fill="var(--color-primary)" opacity="0.8" />
        <text
          x="310"
          y="573.5"
          textAnchor="middle"
          className="font-mono"
          fontSize="7.5"
          letterSpacing="1.8"
          fill="var(--color-foreground)"
          opacity="0.6"
        >
          PLATE 01 · EVIDENCE LEDGER
        </text>

        {/* Pedestal */}
        <path
          d="M 282 458 H 340 L 362 512 H 260 Z"
          fill="var(--color-surface)"
          stroke="var(--color-foreground)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 286 478 H 336 M 276 496 H 346"
          stroke="var(--color-foreground)"
          strokeWidth="1"
          opacity="0.3"
        />
        <circle cx="278" cy="506" r="2.6" fill="var(--color-primary)" />
        <circle cx="344" cy="506" r="2.6" fill="var(--color-primary)" />

        {/* Rotating tick ring */}
        <g className="plate-ticks">
          {ticks.map((tick, index) => (
            <line
              key={index}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              stroke="var(--color-foreground)"
              strokeWidth={tick.major ? 1.8 : 1}
              strokeOpacity={tick.major ? 0.65 : 0.35}
            />
          ))}
        </g>

        {/* Counter-rotating dashed orbit */}
        <g className="plate-orbit">
          <circle
            cx={CX}
            cy={CY}
            r="214"
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="1.6"
            strokeDasharray="4 8"
            opacity="0.75"
          />
          <circle cx={CX + 214} cy={CY} r="5" fill="var(--color-surface)" stroke="var(--color-primary)" strokeWidth="2" />
          <circle cx={CX - 214} cy={CY} r="5" fill="var(--color-surface)" stroke="var(--color-primary)" strokeWidth="2" />
        </g>

        {/* Main instrument disc */}
        <circle
          cx={CX}
          cy={CY}
          r="188"
          fill="var(--color-surface)"
          stroke="var(--color-foreground)"
          strokeWidth="2.5"
        />
        <circle
          cx={CX}
          cy={CY}
          r="180"
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="1.2"
          opacity="0.65"
        />
        <circle
          cx={CX}
          cy={CY}
          r="132"
          fill="none"
          stroke="var(--color-foreground)"
          strokeWidth="1"
          strokeDasharray="2 6"
          opacity="0.45"
        />
        <line
          x1="122"
          y1="300"
          x2="498"
          y2="300"
          stroke="var(--color-foreground)"
          strokeWidth="1"
          opacity="0.14"
        />
        <line
          x1="310"
          y1="112"
          x2="310"
          y2="488"
          stroke="var(--color-foreground)"
          strokeWidth="1"
          opacity="0.14"
        />

        <text
          className="font-mono"
          fill="var(--color-foreground)"
          fillOpacity="0.55"
          fontSize="8.5"
          letterSpacing="2.2"
        >
          <textPath href="#plate-arc" startOffset="50%" textAnchor="middle">
            VERITAS · EVIDENCE-BASED EVALUATION
          </textPath>
        </text>

        {/* Prism diamond with V monogram */}
        <polygon
          points="310,180 424,300 310,420 196,300"
          fill="var(--color-background)"
          stroke="var(--color-foreground)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <polygon points="310,180 424,300 310,300" fill="var(--color-primary)" opacity="0.08" />
        <polygon points="310,300 196,300 310,420" fill="var(--color-accent)" opacity="0.09" />
        <polygon
          points="310,218 382,300 310,382 238,300"
          fill="var(--color-surface)"
          stroke="var(--color-primary)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <text
          x="310"
          y="323"
          textAnchor="middle"
          className="font-display"
          fontSize="72"
          fontWeight="600"
          fill="var(--color-foreground)"
        >
          V
        </text>

        {/* Wax-seal check stamp */}
        <g transform="translate(374 336) rotate(-8)">
          <circle r="16" fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth="2.5" />
          <path
            d="M -7 0 L -2 5 L 7 -6"
            fill="none"
            stroke="var(--color-primary-foreground)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Flowing evidence thread linking the four steps */}
        <path
          className="plate-thread"
          d="M 441.5 168.5 Q 506 300 441.5 431.5 Q 310 486 178.5 431.5 Q 114 300 178.5 168.5 Q 310 122 441.5 168.5"
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="2"
          strokeDasharray="8 7"
          strokeLinecap="round"
          opacity="0.8"
        />

        {/* Step nodes */}
        {nodes.map((node) => (
          <g key={node.id}>
            {node.active ? (
              <circle
                className="plate-beacon"
                cx={node.x}
                cy={node.y}
                r="20"
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth="1.5"
              />
            ) : null}
            <circle
              cx={node.x}
              cy={node.y}
              r="20"
              fill="var(--color-surface)"
              stroke="var(--color-foreground)"
              strokeWidth="2.5"
            />
            <circle
              cx={node.x}
              cy={node.y}
              r="14"
              fill={node.active ? "var(--color-primary)" : "var(--color-elevated)"}
            />
            <text
              x={node.x}
              y={node.y + 3.5}
              textAnchor="middle"
              className="font-mono"
              fontSize="9.5"
              fontWeight="600"
              fill={node.active ? "var(--color-primary-foreground)" : "var(--color-foreground)"}
            >
              {node.id}
            </text>
          </g>
        ))}

        {/* Floating ledger sheets and marks */}
        <g transform="translate(44 138) rotate(-12)">
          <g className="plate-float">
            <rect
              width="64"
              height="82"
              rx="2"
              fill="var(--color-surface)"
              stroke="var(--color-foreground)"
              strokeWidth="2"
            />
            <line x1="8" y1="13" x2="56" y2="13" stroke="var(--color-primary)" strokeWidth="2" />
            <path
              d="M 8 26 H 56 M 8 36 H 56 M 8 46 H 56 M 8 56 H 56 M 8 66 H 40"
              stroke="var(--color-foreground)"
              strokeWidth="1"
              opacity="0.35"
            />
            <rect
              x="43"
              y="56"
              width="13"
              height="13"
              fill="var(--color-primary)"
              opacity="0.75"
              transform="rotate(-8 49.5 62.5)"
            />
          </g>
        </g>

        <g transform="translate(544 498) rotate(9)">
          <g className="plate-float plate-float-slow">
            <rect
              width="58"
              height="76"
              rx="2"
              fill="var(--color-surface)"
              stroke="var(--color-foreground)"
              strokeWidth="2"
            />
            <line x1="8" y1="12" x2="50" y2="12" stroke="var(--color-accent)" strokeWidth="2" />
            <path
              d="M 8 24 H 50 M 8 34 H 50 M 8 44 H 50 M 8 54 H 50 M 8 64 H 36"
              stroke="var(--color-foreground)"
              strokeWidth="1"
              opacity="0.35"
            />
          </g>
        </g>

        <g
          fill="none"
          stroke="var(--color-foreground)"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.55"
        >
          <path d="M 548 86 H 566 M 557 77 V 95" />
          <path d="M 574 330 V 340 M 569 335 H 579 M 570 331 L 578 339 M 570 339 L 578 331" />
        </g>
        <circle cx="590" cy="128" r="4" fill="var(--color-primary)" />
        <circle cx="524" cy="56" r="2.5" fill="var(--color-foreground)" />
        <path
          d="M 46 376 l 3 8 l 8 3 l -8 3 l -3 8 l -3 -8 l -8 -3 l 8 -3 z"
          fill="var(--color-primary)"
          opacity="0.5"
        />
        <circle cx="600" cy="596" r="3" fill="var(--color-accent)" opacity="0.6" />
      </svg>

      {/* Step tags, kept in HTML so they stay readable at every size */}
      {nodes.map((node) => (
        <span
          key={node.id}
          style={tagStyle(node.x, node.y)}
          className={
            node.active
              ? "absolute rounded-sm border border-primary/60 bg-surface/95 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.16em] text-primary uppercase shadow-soft sm:text-[10px]"
              : "absolute rounded-sm border border-foreground/20 bg-surface/90 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.16em] text-foreground/80 uppercase shadow-soft sm:text-[10px]"
          }
        >
          {node.label}
        </span>
      ))}
    </div>
  );
}
