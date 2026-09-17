import {
  box,
  cylinder,
  sketchPolysides,
  draw,
  fuse,
  cut,
  fillet,
  compound,
  translate,
  edgeFinder,
  getBounds,
  unwrap,
  isOk,
  type AnyShape,
  type Bounds3D,
} from 'brepjs';

// ----------------------------------------------------------------------------
// Two-part sensor mount bracket for a Kobuki robot (FDM PETG).
// Frame: origin at CENTER of the 4-hole clamp cross, on the plate TOP surface.
// +X = forward, +Z = up, +Y = left.
// ----------------------------------------------------------------------------

// --- Parameters -------------------------------------------------------------
const plateThickness = 7.3; // robot plate, reference only (Z 0 -> -7.3)

// Clamp-cross hole centers (XY):
const crossCenters: [number, number][] = [
  [38.1, 0], // front
  [-38.1, 0], // back
  [0, 38.1], // left
  [0, -38.1], // right
];

const bossDia = 3.8;
const bossLen = 7.0; // Z 0 -> -7.0
const clampClear = 3.4; // M3 bolt clearance through-hole
const nutAcrossFlats = 5.7;
const nutDepth = 2.6;

// Lidar (RPLidar C1) M2.5 mounting square, corners at (±21.5, ±21.5):
const lidarCorners: [number, number][] = [
  [21.5, 21.5],
  [21.5, -21.5],
  [-21.5, 21.5],
  [-21.5, -21.5],
];
const lidarClear = 2.9; // M2.5 clearance

// Lidar pinhead M2.5 screws (measured): head Ø4.2, head height 1.6, thread length 4.0.
// The heads are cylindrical (pinhead) -> COUNTERBORE, not a countersink cone. The recess
// is cut into the plate BOTTOM face (which rests on the robot top plate) so the head sits
// flush. The plate must be thin enough that enough thread reaches into the lidar:
//   engagement = headHeight + threadLen - topPlateH   (want >= 2.4mm; lidar accepts <= 4mm)
const lidarHeadDia = 4.2;
const lidarHeadHeight = 1.6;
const lidarCboreDia = lidarHeadDia + 0.4; // 4.6, head clearance
const lidarCboreDepth = lidarHeadHeight; // 1.6, head sits flush in the bottom face
const lidarThreadLen = 4.0;
const lidarMinEngagement = 2.4;
const lidarMaxEngagement = 4.0; // datasheet: C1 screws must not exceed 4mm depth

// Top plate
const topPlateXY = 96;
const topPlateH = 2.7; // Z 0 -> +2.7 (thin: sized so the short lidar screws reach, below)

// Thread reach into the lidar, derived from the screw + plate. Guard the spec so any
// future parameter change that starves the thread (or bottoms it out) fails verification.
const lidarEngagement = lidarHeadHeight + lidarThreadLen - topPlateH; // 2.9mm
if (lidarEngagement < lidarMinEngagement) {
  throw new Error(
    `lidar thread engagement ${lidarEngagement.toFixed(2)}mm < ${lidarMinEngagement}mm required`,
  );
}
if (lidarEngagement > lidarMaxEngagement) {
  throw new Error(
    `lidar thread engagement ${lidarEngagement.toFixed(2)}mm > ${lidarMaxEngagement}mm lidar limit`,
  );
}
const cableSlotWidth = 12; // capsule from (+2,0) to (-16,0)

// Bottom plate
const bottomPlateXY = 96;
const bottomPlateH = 6; // Z -7.3 -> -13.3
const bottomPlateTopZ = -plateThickness; // -7.3
const bottomPlateBotZ = bottomPlateTopZ - bottomPlateH; // -13.3

// Camera wall (holds Intel RealSense D435i)
const camWallThickness = 4;
const camWallFrontFaceX = 52; // wall occupies X +48 -> +52
const camWallBackFaceX = camWallFrontFaceX - camWallThickness; // 48
const camWallWidthY = 60; // Y -30 -> +30
const camWallTopZ = -plateThickness; // -7.3
const camWallBotZ = -50;
const camHoleSpan = 45; // holes at Y = ±22.5
const camHoleZ = -37.3;
const camHoleDia = 3.4;

// --- Helpers ----------------------------------------------------------------
// Hexagon circumradius from across-flats (across-flats = R * sqrt(3)).
const hexCircumR = nutAcrossFlats / Math.sqrt(3);

// True if an edge's bounds fall entirely within the [lo, hi] box.
function inBox(
  b: Bounds3D,
  lo: [number, number, number],
  hi: [number, number, number],
): boolean {
  return (
    b.xMin >= lo[0] &&
    b.yMin >= lo[1] &&
    b.zMin >= lo[2] &&
    b.xMax <= hi[0] &&
    b.yMax <= hi[1] &&
    b.zMax <= hi[2]
  );
}

// Robustly apply a fillet; if selection or build fails, return the input shape.
function tryFillet(
  shape: AnyShape,
  select: (s: AnyShape) => unknown[],
  radius: number,
): AnyShape {
  try {
    const edges = select(shape);
    if (!edges || edges.length === 0) return shape;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = fillet(shape as any, edges as any, radius);
    return isOk(res) ? (unwrap(res) as AnyShape) : shape;
  } catch {
    return shape;
  }
}

// ============================================================================
// PART A — TOP piece (rests on plate, holds lidar)
// ============================================================================
function buildTop(): AnyShape {
  // 1. Base plate 96x96x6, Z 0 -> +6.
  let top: AnyShape = translate(
    box(topPlateXY, topPlateXY, topPlateH, { centered: true }),
    [0, 0, topPlateH / 2],
  );

  // 2. Locating bosses x4: Ø3.8, Z 0 -> -7.0, fused to base.
  for (const [x, y] of crossCenters) {
    const boss = cylinder(bossDia / 2, bossLen, { at: [x, y, -bossLen] });
    top = unwrap(fuse(top, boss));
  }

  // 3. Clamp through-holes x4: Ø3.4 full height Z +6 -> -7 (bores bosses hollow).
  for (const [x, y] of crossCenters) {
    const hole = cylinder(clampClear / 2, topPlateH + bossLen + 1, {
      at: [x, y, -bossLen],
    });
    top = unwrap(cut(top, hole));
  }

  // 4. Lidar clearance holes x4: Ø2.9 through the plate.
  for (const [x, y] of lidarCorners) {
    const hole = cylinder(lidarClear / 2, topPlateH + 2, { at: [x, y, -1] });
    top = unwrap(cut(top, hole));
  }

  // 5. Lidar counterbores x4: Ø4.6 flat-bottom pocket, 1.6 deep, cut into the BOTTOM
  //    face (Z 0 -> +1.6) so each cylindrical pinhead sits flush with the plate underside.
  for (const [x, y] of lidarCorners) {
    const cbore = cylinder(lidarCboreDia / 2, lidarCboreDepth, { at: [x, y, 0] });
    top = unwrap(cut(top, cbore));
  }

  // 6. Cable slot: 12-wide capsule from (+2,0) to (-16,0), through Z 0 -> +6.
  {
    const r = cableSlotWidth / 2;
    const ax: [number, number] = [2, 0];
    const bx: [number, number] = [-16, 0];
    const capA = cylinder(r, topPlateH + 2, { at: [ax[0], ax[1], -1] });
    const capB = cylinder(r, topPlateH + 2, { at: [bx[0], bx[1], -1] });
    const len = ax[0] - bx[0]; // 18
    const midX = (ax[0] + bx[0]) / 2; // -7
    const bridge = translate(
      box(len, cableSlotWidth, topPlateH + 2, { centered: true }),
      [midX, 0, topPlateH / 2],
    );
    let slot: AnyShape = unwrap(fuse(capA, capB));
    slot = unwrap(fuse(slot, bridge));
    top = unwrap(cut(top, slot));
  }

  // 7. Fillet ~2 on the 4 vertical OUTER corner edges (explicit list). Drop on failure.
  top = tryFillet(
    top,
    (s) => {
      const half = topPlateXY / 2;
      const corners: [number, number][] = [
        [half, half],
        [half, -half],
        [-half, half],
        [-half, -half],
      ];
      const edges: unknown[] = [];
      for (const [cx, cy] of corners) {
        const found = edgeFinder()
          .inDirection([0, 0, 1])
          .when((e) =>
            inBox(
              getBounds(e),
              [cx - 3, cy - 3, -1],
              [cx + 3, cy + 3, topPlateH + 1],
            ),
          )
          .findAll(s as never);
        for (const e of found) edges.push(e);
      }
      return edges;
    },
    2,
  );

  return top;
}

// ============================================================================
// PART B — BOTTOM piece (clamps under plate, holds camera)
// ============================================================================
function buildBottom(): AnyShape {
  // 8. Base plate 96x96x6, Z -7.3 -> -13.3.
  let bot: AnyShape = translate(
    box(bottomPlateXY, bottomPlateXY, bottomPlateH, { centered: true }),
    [0, 0, (bottomPlateTopZ + bottomPlateBotZ) / 2],
  );

  // 9. Clamp clearance holes x4: Ø3.4 through, coaxial with Part A.
  for (const [x, y] of crossCenters) {
    const hole = cylinder(clampClear / 2, bottomPlateH + 2, {
      at: [x, y, bottomPlateBotZ - 1],
    });
    bot = unwrap(cut(bot, hole));
  }

  // 11. Camera tab wall: X +48 -> +52, Y -30 -> +30, Z -50 -> -7.3; fused at front.
  {
    const wallH = camWallTopZ - camWallBotZ; // 42.7
    const wall = translate(
      box(camWallThickness, camWallWidthY, wallH, { centered: true }),
      [
        (camWallFrontFaceX + camWallBackFaceX) / 2,
        0,
        (camWallTopZ + camWallBotZ) / 2,
      ],
    );
    bot = unwrap(fuse(bot, wall));
  }

  // 12. Stiffening gusset ribs x2: right-triangle prisms in the X-Z plane bracing
  //     the camera wall against the bottom-plate underside. At Y = +/-15, clear of
  //     the front nut pocket at (+38.1, 0). Each rib overlaps 1 mm into the wall
  //     (X=49) and into the plate (Z=-12) for a clean weld, then extends the
  //     visible brace below the plate (Z<-13.3) out to X~=30 and down to Z=-30.
  {
    const gussetThk = 10; // Y thickness (enlarged from 6 for fore/aft stiffness)
    for (const yCenter of [15, -15]) {
      // 2D profile in (X, Z): right angle embedded in the wall/plate corner.
      // Enlarged to resist fore/aft (±X) bending: reaches inboard to X=22 and down to
      // Z=-42 (past the camera holes at -37.3), for more brace area and lever.
      const tri = draw([49, -12])
        .lineTo([22, -12]) // top leg into plate underside
        .lineTo([49, -42]) // hypotenuse down to wall back face
        .close(); // vertical leg back up the wall
      let gusset: AnyShape = tri.sketchOnPlane('XZ').extrude(gussetThk) as AnyShape;
      // Center the extruded prism at the target Y regardless of normal sign.
      const gb = getBounds(gusset);
      gusset = translate(gusset, [0, yCenter - (gb.yMin + gb.yMax) / 2, 0]);
      bot = unwrap(fuse(bot, gusset as never));
    }
  }

  // 10. Nut pockets x4: hexagon (5.7 across-flats) extrude 2.6, cut from BOTTOM face.
  for (const [x, y] of crossCenters) {
    const hex = sketchPolysides(hexCircumR, 6).extrude(nutDepth);
    const pocket = translate(hex, [x, y, bottomPlateBotZ]);
    bot = unwrap(cut(bot, pocket));
  }

  // 13. Camera M3 holes x2: Ø3.4 along X through wall, at (Y=±22.5, Z=-37.3).
  for (const sign of [1, -1]) {
    const y = (sign * camHoleSpan) / 2; // ±22.5
    const hole = cylinder(camHoleDia / 2, camWallThickness + 4, {
      at: [camWallBackFaceX - 2, y, camHoleZ],
      axis: [1, 0, 0],
    });
    bot = unwrap(cut(bot, hole));
  }

  // 14. Fillet small radius on the wall<->plate outer junction edges. Drop on failure.
  bot = tryFillet(
    bot,
    (s) => {
      // Vertical (Z) edges near the wall back face at the plate corners of the wall.
      const edges: unknown[] = [];
      for (const y of [camWallWidthY / 2, -camWallWidthY / 2]) {
        const found = edgeFinder()
          .inDirection([0, 0, 1])
          .when((e) =>
            inBox(
              getBounds(e),
              [camWallBackFaceX - 2, y - 3, bottomPlateBotZ - 1],
              [camWallFrontFaceX + 1, y + 3, bottomPlateTopZ + 1],
            ),
          )
          .findAll(s as never);
        for (const e of found) edges.push(e);
      }
      return edges;
    },
    2,
  );

  // 15. Soften the 4 exposed outer vertical corners of the bottom plate (r2),
  //     mirroring the top plate for hand feel / print-friendliness. Drop on failure.
  bot = tryFillet(
    bot,
    (s) => {
      const half = bottomPlateXY / 2;
      const corners: [number, number][] = [
        [half, half],
        [half, -half],
        [-half, half],
        [-half, -half],
      ];
      const edges: unknown[] = [];
      for (const [cx, cy] of corners) {
        const found = edgeFinder()
          .inDirection([0, 0, 1])
          .when((e) =>
            inBox(
              getBounds(e),
              [cx - 3, cy - 3, bottomPlateBotZ - 1],
              [cx + 3, cy + 3, bottomPlateTopZ + 1],
            ),
          )
          .findAll(s as never);
        for (const e of found) edges.push(e);
      }
      return edges;
    },
    2,
  );

  return bot;
}

// ============================================================================
// ASSEMBLY
// ============================================================================
const topPiece = buildTop();
const bottomPiece = buildBottom();

// Color the two bodies distinctly in the GLB preview. Per-face selector:
// TOP piece faces sit at Z > -7.15 (plate Z 0->+2.7, bosses down to -7);
// BOTTOM piece faces sit below (plate top at -7.3, wall/gussets deeper).
export const materials = (f: { faceId: number; center: [number, number, number] }) =>
  f.center[2] > -7.15
    ? { name: 'top', baseColor: [0.2, 0.5, 0.9, 1] }
    : { name: 'bottom', baseColor: [0.9, 0.5, 0.2, 1] };

// Overall bbox: X [-48,+52], Y [-48,+48], Z [-50,+2.7].
export const expected = {
  bounds: {
    xMin: -48,
    xMax: 52,
    yMin: -48,
    yMax: 48,
    zMin: -50,
    zMax: 2.7,
  },
  tolerancePct: 2,
};

export default () => compound([topPiece, bottomPiece]);
