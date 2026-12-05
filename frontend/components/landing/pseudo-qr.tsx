import { cn } from "@/lib/utils";

const MODULES = 25;
const FINDER_SIZE = 7;
const FINDER_ORIGINS = [
  [0, 0],
  [MODULES - FINDER_SIZE, 0],
  [0, MODULES - FINDER_SIZE],
] as const;

function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildMatrix(seed: string): boolean[][] {
  let state = hashSeed(seed) || 1;
  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };

  const matrix = Array.from({ length: MODULES }, () =>
    Array.from({ length: MODULES }, () => false),
  );
  const reserved = Array.from({ length: MODULES }, () =>
    Array.from({ length: MODULES }, () => false),
  );

  for (const [originX, originY] of FINDER_ORIGINS) {
    for (let y = -1; y <= FINDER_SIZE; y += 1) {
      for (let x = -1; x <= FINDER_SIZE; x += 1) {
        const targetX = originX + x;
        const targetY = originY + y;
        if (
          targetX < 0 ||
          targetY < 0 ||
          targetX >= MODULES ||
          targetY >= MODULES
        ) {
          continue;
        }
        reserved[targetY][targetX] = true;

        if (x < 0 || y < 0 || x >= FINDER_SIZE || y >= FINDER_SIZE) {
          continue;
        }

        const onBorder =
          x === 0 || y === 0 || x === FINDER_SIZE - 1 || y === FINDER_SIZE - 1;
        const inCenter = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        matrix[targetY][targetX] = onBorder || inCenter;
      }
    }
  }

  // Timing patterns.
  for (let index = 8; index < MODULES - 8; index += 1) {
    matrix[6][index] = index % 2 === 0;
    matrix[index][6] = index % 2 === 0;
    reserved[6][index] = true;
    reserved[index][6] = true;
  }

  for (let y = 0; y < MODULES; y += 1) {
    for (let x = 0; x < MODULES; x += 1) {
      if (reserved[y][x]) continue;
      matrix[y][x] = random() > 0.52;
    }
  }

  return matrix;
}

/**
 * A deterministic, QR-like seal pattern. It is decorative: it is not a
 * scannable code and is never used for verification.
 */
export function PseudoQR({
  seed,
  className,
  title,
}: {
  seed: string;
  className?: string;
  title?: string;
}) {
  const matrix = buildMatrix(seed);

  return (
    <svg
      viewBox={`0 0 ${MODULES} ${MODULES}`}
      className={cn("h-full w-full", className)}
      shapeRendering="crispEdges"
      role="img"
      aria-label={title ?? "Decorative QR seal"}
    >
      <rect width={MODULES} height={MODULES} fill="transparent" />
      {matrix.flatMap((row, y) =>
        row.map((filled, x) =>
          filled ? (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width={1}
              height={1}
              fill="currentColor"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
