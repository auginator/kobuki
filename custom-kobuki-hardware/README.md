# custom-kobuki-hardware — `sensor_mount`

A parametric, 3D-printable **two-part bracket** that mounts an **RPLidar C1** (on top) and an
**Intel RealSense D435i** (below, forward-facing) to the **front-center of the Kobuki / TurtleBot 2
top plate**. Authored with [brepjs-cad](https://www.npmjs.com/package/brepjs-cad) as code
(`sensor_mount.brep.ts`) and exported to STEP / GLB / STL.

---

## 1. What it is

Two pieces clamp the Kobuki top plate like a sandwich, bolted through **4 existing Ø4 mm holes** in
the plate:

- **TOP piece** — a thin plate resting on the top surface, carrying the **RPLidar C1**.
- **BOTTOM piece** — a plate under the top surface, with a **forward-facing vertical wall** carrying
  the **D435i**, braced by gussets.

Because the user's M3 bolts are *smaller* than the plate's Ø4 holes, **the printed plastic does the
locating, and the bolt only clamps**: each TOP-piece clamp point has a **Ø3.8 boss** that drops into
the Ø4 plate hole and registers the assembly with no slop. M3 hex nuts are captured in pockets on the
BOTTOM piece so you can tighten one-handed.

```mermaid
flowchart TB
    L["RPLidar C1 (55.6 mm sq)"]
    S1["4× M2.5 pinhead screws — up into C1 base<br/>counterbored flush in TOP underside"]
    T["TOP piece — 2.7 mm plate (Z 0 → +2.7)"]
    P["Kobuki top plate — 7.3 mm<br/>Ø4 mm holes · Ø3.8 boss registers here"]
    B["BOTTOM piece — 6 mm plate (Z −7.3 → −13.3)<br/>M3 hex nuts captured underneath"]
    W["Forward wall + gussets → D435i<br/>2× M3 @ 45 mm, wall X +48→+52, down to Z −50"]
    L --- S1 --- T
    T ==>|"4× M3 bolt + captured nut (clamp cross ±38.1)"| B
    T --- P --- B
    B --- W
```

Final measured geometry: **Compound of 2 solids · volume ≈ 95,700 mm³ · bounds X[−48, 52] ·
Y[−48, 48] · Z[−50, 2.7]** (mm). Material: **FDM PETG**.

---

## 2. Coordinate frame

- **Origin** = center of the 4-hole clamp cross, on the Kobuki plate's **top surface**.
- **+X = robot forward** (camera aims +X) · **+Z = up** · **+Y = left**.
- The Kobuki plate (not modeled) occupies **Z = 0 down to Z = −7.3**.

---

## 3. Hardware interfaces (all datasheet-grounded — see `reference-materials/`)

| Interface | Spec used | Source |
|---|---|---|
| **Kobuki top plate** | Ø4 mm holes (137 total), imperial grid (1″/1.5″/2″/3″ steps), **measured thickness 7.3 mm** (drawing says 6 mm MDF) | `plate_top.pdf` |
| **RPLidar C1** | 55.6 mm sq body, 41.3 mm tall; **4× M2.5 threaded holes on a 43×43 mm square**; screw depth **≤ 4 mm**; cable exits base center | `SLAMTEC_rplidar_datasheet_C1_v1.0_en.pdf` (p.18) |
| **RealSense D435i** | 90×25×25 mm body; **2× M3 rear holes, 45 mm apart**, ~2.5–3 mm deep; 1/4-20 tripod (unused) | `Intel_D400_Series_Datasheet.pdf` + project wiki |

### Chosen design decisions
- **Clamp fasteners:** M3 bolt + captured M3 hex nut (user's on-hand hardware).
- **Clamp span:** 76.2 mm (3″) cross — front/back/left/right at **±38.1 mm**, chosen so bolt heads
  sit *just outside* the 55.6 mm lidar body (no counterbore needed on the clamp bolts).
- **Lidar screws:** M2.5 **pinheads** → **counterbore** (Ø4.6 × 1.6 mm deep) in the TOP underside so
  the cylindrical heads sit flush.
- **Camera aim:** forward-facing vertical tab, 30 mm below the plate.
- **Cable slot:** routes the C1 cable through the TOP piece toward the rear (−X).

---

## 4. The thread-engagement constraint (why the top plate is 2.7 mm)

The user's lidar screws are short: **4 mm of thread, 1.6 mm head**, and at least **2.4 mm of thread
must reach into the lidar** (which itself accepts ≤ 4 mm). The plate thickness is therefore *derived*
from the screw, not chosen for looks:

```
engagement = headHeight + threadLen − topPlateH
           = 1.6 + 4.0 − 2.7  = 2.9 mm     (≥ 2.4 required, ≤ 4.0 lidar limit) ✓
```

This is **enforced in code** — `sensor_mount.brep.ts` throws (and verification fails) if any future
parameter change pushes engagement outside 2.4–4.0 mm. So the plate can't silently become too thick
for the screws again.

---

## 5. Structural notes

- **Gussets:** the camera cantilever (camera ~70 mm forward, ~40 mm down) broke under a **fore/aft
  (±X)** load in an early test print. Two triangular gussets (10 mm thick, at Y = ±15, reaching
  inboard to X = 22 and down to Z = −42, past the camera holes) brace the wall against ±X bending.
  They stay clear of the center nut pocket and the camera holes.
- **If it still flexes fore/aft:** next lever is thickening the wall (`camWallThickness` 4 → 5–6 mm).
- **Thin top plate:** 2.7 mm is fine for the lidar's light load; print with enough top/bottom layers
  (it's essentially solid at that thickness).

---

## 6. Parameters

All dimensions are named consts at the top of `sensor_mount.brep.ts`. Key ones:

| Param | Value | Meaning |
|---|---|---|
| `plateThickness` | 7.3 | Kobuki plate (reference) |
| `crossCenters` | ±38.1 | clamp cross hole centers (front/back/left/right) |
| `bossDia` / `bossLen` | 3.8 / 7.0 | locating boss OD / length (into the Ø4 hole) |
| `clampClear` | 3.4 | M3 bolt clearance |
| `nutAcrossFlats` / `nutDepth` | 5.7 / 2.6 | captured M3 hex nut pocket |
| `lidarClear` | 2.9 | M2.5 clearance |
| `lidarHeadDia` / `lidarHeadHeight` | 4.2 / 1.6 | pinhead → counterbore Ø4.6 × 1.6 |
| `lidarThreadLen` | 4.0 | screw thread length (drives engagement guard) |
| `topPlateH` | 2.7 | TOP plate thickness (derived from screw reach) |
| `camHoleSpan` / `camHoleZ` | 45 / −37.3 | D435i rear M3 holes |
| `camWallThickness` | 4 | camera wall thickness |
| `gussetThk` | 10 | gusset thickness (Y) |

To change a dimension: edit the const, then `npm run build:all` (or `npm run build` for just STL).

---

## 7. Toolchain (important — non-standard Node)

brepjs-cad needs **Node ≥ 20.6** (`module.register`). This machine's default nvm node is **v20.0.0**,
which is **too old** and fails with a cryptic ES-module error. The repo works around this with a
wrapper script, `./brep`, that hard-pins **Node v24.15.0** via an absolute path:

```sh
#!/bin/sh
DIR=$(cd "$(dirname "$0")" && pwd)
exec /Users/agus/.nvm/versions/node/v24.15.0/bin/node \
  "$DIR/node_modules/brepjs-cad/dist/cli/main.js" "$@"
```

Every command (and every `npm` script) goes through `./brep`, so they work regardless of which node
launched them. `package.json` also has `"type": "module"` (required for the `.brep.ts` loader).

> The `node_modules` path is resolved **relative to the script**, so you can move this whole
> directory anywhere without editing it. The only absolute path is the **Node 24 binary** (an nvm
> path) — update that line if your Node install moves.

---

## 8. npm scripts

| Command | Does |
|---|---|
| `npm run build` | Regenerate **`sensor_mount.stl`** from the source part |
| `npm run build:all` | Regenerate **STEP + GLB + STL** |
| `npm run preview` | Launch the brepjs 3D viewer web server and open it in the browser (rotate/zoom; Ctrl-C to stop) |

Manual equivalents (all via the wrapper):

```sh
./brep verify sensor_mount.brep.ts --check --json report.json   # validate + typecheck
./brep verify sensor_mount.brep.ts --snapshot snapshots/rev2     # render iso/front/top/right PNGs
./brep export sensor_mount.brep.ts --all --out .                 # STEP + GLB + STL
```

---

## 9. Assembly / fastener BOM

| Qty | Fastener | Where | Notes |
|---|---|---|---|
| 4 | M3 bolt | clamp cross (top→bottom) | length ≈ **M3×16–20** (stack ≈ 2.7 + 7.3 + 6 mm + nut) — measure & confirm |
| 4 | M3 hex nut | captured pockets on BOTTOM underside | across-flats ≤ 5.5 mm |
| 4 | M2.5 pinhead screw | lidar → C1 base | 4 mm thread, ≤ 4 mm into C1 |
| 2 | M3 bolt | camera wall → D435i rear | ≈ **M3×6–8** (4 mm wall + ≤ 2.5 mm into camera) |

---

## 10. Before you print — verify these

1. **Clamp span (76.2 mm)** is the one value based on a *default*, not a datasheet. Measure the 4
   real plate holes you'll use; if different, change `crossCenters` and re-export.
2. **Print orientation:** re-orient each part flat on the bed in your slicer (the STL keeps them as
   modeled — TOP plate up, BOTTOM with the wall hanging down).
3. **PETG**, ~4 perimeters for the wall/gussets.

---

## 11. Files

```
custom-kobuki-hardware/
├── sensor_mount.brep.ts     # parametric source (edit this)
├── sensor_mount.step        # CAD exchange
├── sensor_mount.glb         # 3D preview (two-tone)
├── sensor_mount.stl         # for slicing / printing
├── brep                     # Node-24-pinned brepjs-cad CLI wrapper
├── report.json              # last verify report
├── package.json             # scripts + brepjs-cad dep, type:module
├── snapshots/               # rendered views (rev2/ is current; pre/ & post/ are polish history)
└── reference-materials/     # source datasheets (see below)
```

### `reference-materials/`
The three datasheets/drawings every interface dimension was taken from:

| File | Component | Source URL |
|---|---|---|
| `plate_top.pdf` | Kobuki top plate drawing (Ø4 grid, thickness) | `github.com/kobuki-base/kobuki_resources` → `hardware/drawings/pdf/plate_top.pdf` |
| `SLAMTEC_rplidar_datasheet_C1_v1.0_en.pdf` | RPLidar C1 (4× M2.5 @ 43 mm sq, p.18) | `d229kd5ey79jzj.cloudfront.net/3157/SLAMTEC_rplidar_datasheet_C1_v1.0_en.pdf` |
| `Intel_D400_Series_Datasheet.pdf` | RealSense D435i (2× M3 @ 45 mm, body) | `mouser.com/pdfdocs/Intel_D400_Series_Datasheet.pdf` |

---

## 12. How this was built

Authored end-to-end with the brepjs CAD pipeline: **brainstorm → design → implement → verify →
polish/export**. The part is one `compound([topPiece, bottomPiece])` built entirely from
reliable-tier operations (box, cylinder, cone→now counterbore, fuse, cut, sketch→extrude, fillet).
Two revisions after the first print: (rev 2) thinned the top plate + switched countersink→counterbore
for the short pinhead screws with an enforced engagement guard, and enlarged the camera gussets.
