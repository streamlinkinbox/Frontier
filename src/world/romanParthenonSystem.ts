import * as THREE from 'three';
import { clamp, lerp, mulberry32, smoothstep } from '../math/noise';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';
import { WorldObstacle } from './trailCorridor';

export type ColumnCollapseState =
  | 'STANDING_CRACKED'
  | 'SHUDDERING_PLINTH'
  | 'TOPPLING_ACROSS_NAVE'
  | 'FALLEN_MARBLE_SHAFT';

export interface TopplingMarbleColumn {
  id: number;
  baseX: number;
  baseZ: number;
  fallDirSign: number; // +1 falls from -X colonnade across +X nave; -1 falls from +X colonnade across -X nave
  columnLength: number; // 17.5m giant fluted marble shaft!
  radius: number; // 1.22m
  state: ColumnCollapseState;
  timer: number;
  tiltAngle: number; // 0 = vertical, PI/2 = horizontal across the marble floor!
  shockwaveAge: number;
  pivotGroup: THREE.Group;
}

export interface SwingingBronzeBrazier {
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  chainLength: number;
  maxSwingRad: number;
  freq: number;
  phase: number;
  brazierRadius: number;
  livePos: THREE.Vector3;
  liveVelX: number;
  pivotGroup: THREE.Group;
}

export interface RomanParthenonChunkData {
  chunkIndex: number;
  zStart: number;
  chunkLength: number;
  centerX: number;
  topplingColumns: TopplingMarbleColumn[];
  swingingBraziers: SwingingBronzeBrazier[];
}

export const NAVE_MARBLE_Y = 0.0;
export const PERISTYLE_GALLERY_Y = 1.8;
export const COURTYARD_ABYSS_Y = -28.0;

export class RomanParthenonBuilder {
  private carraraMarbleMat: THREE.MeshStandardMaterial;
  private polishedFloorMat: THREE.MeshPhysicalMaterial;
  private porphyryInlayMat: THREE.MeshStandardMaterial;
  private gildedBronzeMat: THREE.MeshStandardMaterial;
  private cofferedVaultMat: THREE.MeshStandardMaterial;
  private brazierFlameMat: THREE.MeshStandardMaterial;
  private sunbeamMat: THREE.MeshBasicMaterial;

  private flutedColGeo: THREE.CylinderGeometry;
  private capitalBoxGeo: THREE.BoxGeometry;
  private boxGeo: THREE.BoxGeometry;
  private sphereGeo: THREE.SphereGeometry;
  private torusGeo: THREE.TorusGeometry;
  private coneGeo: THREE.ConeGeometry;

  private _dummy = new THREE.Object3D();
  private _tmpVec = new THREE.Vector3();

  // Callbacks wired in `src/main.ts`
  public onColumnStartCrack: ((pos: THREE.Vector3) => void) | null = null;
  public onColumnSlamMarble: ((pos: THREE.Vector3) => void) | null = null;
  public onVehicleHitByColumn: ((pos: THREE.Vector3) => void) | null = null;
  public onBrazierPendulumHit: ((pos: THREE.Vector3) => void) | null = null;

  private colHitCooldown = 0;
  private brazierHitCooldown = 0;

  constructor(texLib: ProceduralTextureLibrary) {
    // Warm sunlit ivory-white Carrara marble for giant fluted columns, pediments & walls
    this.carraraMarbleMat = new THREE.MeshStandardMaterial({
      color: 0xf2ede2,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.36,
      metalness: 0.06,
      emissive: new THREE.Color(0x2b2418),
      emissiveIntensity: 0.16,
    });

    // Mirror-polished Roman basilica marble floor with crisp clearcoat reflections!
    this.polishedFloorMat = new THREE.MeshPhysicalMaterial({
      color: 0xeae2d3,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
      emissive: new THREE.Color(0x221b12),
      emissiveIntensity: 0.14,
    });

    // Imperial Rosso Porphyry & Terracotta geometric temple floor inlays
    this.porphyryInlayMat = new THREE.MeshStandardMaterial({
      color: 0x7c2d2a,
      roughness: 0.28,
      metalness: 0.1,
    });

    // Classical Gilded Corinthian Bronze capitals, shields, portals & swinging temple braziers
    this.gildedBronzeMat = new THREE.MeshStandardMaterial({
      color: 0xd8a848,
      emissive: new THREE.Color(0x523608),
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.82,
    });

    // Monumental coffered Roman vault & dome stone
    this.cofferedVaultMat = new THREE.MeshStandardMaterial({
      color: 0xdcd3c1,
      map: texLib.rock.map,
      roughness: 0.55,
      metalness: 0.05,
      emissive: new THREE.Color(0x292116),
      emissiveIntensity: 0.2,
    });

    // Glowing sacred temple fire inside swinging bronze braziers & wall torches
    this.brazierFlameMat = new THREE.MeshStandardMaterial({
      color: 0xff9d2e,
      emissive: new THREE.Color(0xff5e00),
      emissiveIntensity: 2.6,
      roughness: 0.2,
    });

    // Golden volumetric oculus sun-shafts streaming inside the Pantheon domes!
    this.sunbeamMat = new THREE.MeshBasicMaterial({
      color: 0xffe8a6,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // 16-flute classical Doric/Corinthian column drum geometry
    this.flutedColGeo = new THREE.CylinderGeometry(0.88, 1.0, 1.0, 16);
    this.capitalBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.sphereGeo = new THREE.SphereGeometry(1, 18, 12);
    this.torusGeo = new THREE.TorusGeometry(1, 0.12, 10, 24);
    this.torusGeo.rotateX(Math.PI * 0.5);
    this.coneGeo = new THREE.ConeGeometry(1, 1, 12);
  }

  public findNearestRomanHallSpawn(
    x: number,
    z: number,
    sampleCourseX: (z: number) => number
  ): { x: number; y: number; z: number; yaw: number } {
    const clampedZ = Math.min(-8.0, z);
    if (clampedZ > -34.0) {
      const cx = sampleCourseX(clampedZ);
      return {
        x: cx,
        y: NAVE_MARBLE_Y + 0.82,
        z: clampedZ,
        yaw: 0,
      };
    }

    const cIdx = Math.max(0, Math.floor(-clampedZ / 112.0));
    const zStart = -cIdx * 112.0;
    const u = (-clampedZ - cIdx * 112.0) / 112.0;
    const cx = sampleCourseX(zStart - 25.0);

    // If rescued near the Building-1 -> Building-2 courtyard gap (`-50..-64m`), place inside Building 1 (`-36m`) or on a Colonnade Sky-Bridge!
    const inBuilding2 = u > 0.58;
    const spawnZ = inBuilding2 ? zStart - 74.0 : zStart - 20.0;
    const onSideGallery = Math.abs(x - cx) > 10.5;
    return {
      x: onSideGallery ? cx + Math.sign(x - cx) * 14.2 : cx,
      y: (onSideGallery ? PERISTYLE_GALLERY_Y : NAVE_MARBLE_Y) + 0.82,
      z: spawnZ,
      yaw: 0,
    };
  }

  public populateRomanParthenonChunk(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number,
    runSeed = 0
  ): RomanParthenonChunkData {
    const rng = mulberry32(((chunkIndex + 2048) * 1640531527 + runSeed * 97531) >>> 0);
    const cx = sampleCourseX(zStart - chunkLength * 0.5);

    if (chunkIndex < 0) {
      // Enclosed Imperial Starting Vestibule Temple (`z = +112..0m`) so behind spawn is ALSO 100% indoors!
      this.buildParthenonBuildingHall(
        chunkGroup,
        chunkIndex,
        cx,
        zStart,
        chunkLength,
        false,
        obstacles,
        nextObstacleId
      );
      return {
        chunkIndex,
        zStart,
        chunkLength,
        centerX: cx,
        topplingColumns: [],
        swingingBraziers: [],
      };
    }

    const topplingColumns: TopplingMarbleColumn[] = [];
    const swingingBraziers: SwingingBronzeBrazier[] = [];

    // =========================================================================
    // BUILDING 1 (`zStart -> zStart - 50.0m`, 50m long):
    // GRAND PARTHENON PERISTYLE NAOS HALL (Giant Fluted Columns, Pediments & Side Galleries!)
    // =========================================================================
    this.buildParthenonBuildingHall(
      chunkGroup,
      chunkIndex,
      cx,
      zStart,
      50.0,
      true, // Include center Parthenon Portico Launch Ramp at `zStart - 43..50m`!
      obstacles,
      nextObstacleId
    );

    // Procedurally scattered broken marble column drums & pedestal blocks across the nave!
    const drumCount = 2 + Math.floor(rng() * 3);
    for (let d = 0; d < drumCount; d++) {
      const dz = zStart - lerp(12.0, 38.0, rng());
      if (dz > -26.0) continue;
      const dx = cx + (rng() - 0.5) * 14.5;
      const drum = new THREE.Mesh(this.flutedColGeo, this.carraraMarbleMat);
      const rad = lerp(0.95, 1.35, rng());
      const h = lerp(1.6, 2.8, rng());
      drum.scale.set(rad, h, rad);
      drum.position.set(dx, rad * 0.85, dz);
      drum.rotation.set(Math.PI * 0.5 + (rng() - 0.5) * 0.25, rng() * Math.PI, 0);
      drum.castShadow = true;
      chunkGroup.add(drum);

      obstacles.push({
        id: nextObstacleId(),
        chunkIndex,
        kind: 'boulder',
        position: new THREE.Vector3(dx, 0, dz),
        radius: rad + 0.35,
        height: 2.2,
        canShearVine: false,
      });
    }

    // Toppling Giant Marble Column #1 inside Building 1 (procedural side & Z)!
    const side1 = rng() < 0.5 ? -1 : 1;
    topplingColumns.push(
      this.createTopplingMarbleColumn(
        chunkGroup,
        chunkIndex * 2,
        cx + side1 * 9.2,
        zStart - lerp(20.0, 34.0, rng()),
        -side1
      )
    );

    // =========================================================================
    // BUILDING-TO-BUILDING CONNECTOR (`zStart - 50.0m -> zStart - 64.0m`, 14m span):
    // TWIN ROOFED MARBLE COLONNADE SKY-BRIDGES (`lx = ±14.2m`) + SUNLIT ROMAN FORUM ABYSS BELOW!
    // =========================================================================
    this.buildInterBuildingColonnadeBridges(chunkGroup, cx, zStart - 50.0, zStart - 64.0);

    // =========================================================================
    // BUILDING 2 (`zStart - 64.0m -> zStart - 112.0m`, 48m long):
    // COLOSSAL ROMAN PANTHEON ROTUNDA & COFFERED BASILICA (24m Oculus Dome & Swinging Brazier!)
    // =========================================================================
    this.buildPantheonBasilicaBuilding(
      chunkGroup,
      chunkIndex,
      cx,
      zStart - 64.0,
      48.0,
      obstacles,
      nextObstacleId
    );

    // 1 or 2 Swinging Gilded-Bronze Flaming Temple Braziers under the Pantheon Oculus!
    const brazierCount = rng() < 0.55 ? 2 : 1;
    for (let b = 0; b < brazierCount; b++) {
      swingingBraziers.push(
        this.createSwingingBronzeBrazier(
          chunkGroup,
          cx + (brazierCount === 2 ? (b === 0 ? -2.2 : 2.2) : 0),
          22.5,
          zStart - (brazierCount === 2 ? 78.0 + b * 11.0 : lerp(80.0, 88.0, rng())),
          19.8,
          lerp(0.46, 0.58, rng()),
          lerp(1.25, 1.72, rng()),
          rng() * Math.PI * 2
        )
      );
    }

    // Toppling Giant Marble Column #2 inside Building 2 (procedural side & Z)!
    const side2 = rng() < 0.65 ? -side1 : side1;
    topplingColumns.push(
      this.createTopplingMarbleColumn(
        chunkGroup,
        chunkIndex * 2 + 1,
        cx + side2 * 9.2,
        zStart - lerp(92.0, 103.0, rng()),
        -side2
      )
    );

    return {
      chunkIndex,
      zStart,
      chunkLength,
      centerX: cx,
      topplingColumns,
      swingingBraziers,
    };
  }

  // ===========================================================================
  // BUILDING 1: GRAND PARTHENON PERISTYLE TEMPLE INTERIOR (`38m` wide, `20m` tall)
  // ===========================================================================

  private buildParthenonBuildingHall(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    cx: number,
    zAft: number,
    hallLen: number,
    hasExitJumpRamp: boolean,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number
  ): void {
    const zMid = zAft - hallLen * 0.5;
    const zFore = zAft - hallLen;
    const ceilY = 19.6;

    // 1. Polished Carrara Marble Grand Nave Floor (`y = 0.0m`, `38.4m` total width)
    const naveFloor = new THREE.Mesh(this.boxGeo, this.polishedFloorMat);
    naveFloor.scale.set(38.8, 0.9, hallLen + 0.4);
    naveFloor.position.set(cx, NAVE_MARBLE_Y - 0.45, zMid);
    naveFloor.receiveShadow = true;
    chunkGroup.add(naveFloor);

    // Imperial Rosso Porphyry ceremonial runner & border inlays along the central nave!
    const centerRunner = new THREE.Mesh(this.boxGeo, this.porphyryInlayMat);
    centerRunner.scale.set(5.6, 0.06, hallLen - 2.0);
    centerRunner.position.set(cx, NAVE_MARBLE_Y + 0.02, zMid);
    centerRunner.receiveShadow = true;
    chunkGroup.add(centerRunner);

    // 2. Left & Right Raised Marble Peristyle Side-Galleries (`lx = ±14.2m`, `y = +1.8m`)
    //    with smooth ceremonial step-ramps at `zAft` so players can climb up & race through the side colonnades!
    for (const side of [-1, 1]) {
      const gx = cx + side * 14.2;
      const gallerySlab = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
      gallerySlab.scale.set(7.4, PERISTYLE_GALLERY_Y, hallLen - 7.0);
      gallerySlab.position.set(gx, PERISTYLE_GALLERY_Y * 0.5, zMid - 3.2);
      gallerySlab.receiveShadow = true;
      gallerySlab.castShadow = true;
      chunkGroup.add(gallerySlab);

      // Smooth ceremonial marble entry ramp (`zAft - 0.5m -> zAft - 7.5m`, `0.0m -> +1.8m`)!
      const rampLen = 7.2;
      const pitch = Math.atan2(PERISTYLE_GALLERY_Y, rampLen);
      const stepRamp = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
      stepRamp.scale.set(7.2, 0.5, Math.hypot(rampLen, PERISTYLE_GALLERY_Y));
      stepRamp.position.set(gx, PERISTYLE_GALLERY_Y * 0.5 - 0.1, zAft - 3.9);
      stepRamp.rotation.x = pitch;
      stepRamp.receiveShadow = true;
      chunkGroup.add(stepRamp);
    }

    // 3. Center Parthenon Portico Vault Ramp (`zFore + 7.5m -> zFore`, `0.0m -> +2.15m`)
    //    Launches cars straight out Building 1's grand Parthenon pediment portal into Building 2!
    if (hasExitJumpRamp) {
      const rLen = 7.6;
      const rH = 2.15;
      const pitch = Math.atan2(rH, rLen);
      const portRamp = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
      portRamp.scale.set(10.2, 0.7, Math.hypot(rLen, rH));
      portRamp.position.set(cx, rH * 0.5 - 0.15, zFore + rLen * 0.5);
      portRamp.rotation.x = pitch;
      portRamp.castShadow = true;
      portRamp.receiveShadow = true;
      chunkGroup.add(portRamp);

      const trim = new THREE.Mesh(this.boxGeo, this.gildedBronzeMat);
      trim.scale.set(10.4, 0.16, 0.65);
      trim.position.set(cx, rH + 0.04, zFore + 0.35);
      chunkGroup.add(trim);
    }

    // 4. DOUBLE COLONNADE OF GIANT 19m FLUTED DORIC/CORINTHIAN MARBLE COLUMNS (`lx = ±9.2m`)!
    const colRows = Math.max(4, Math.floor(hallLen / 9.5));
    const colInst = new THREE.InstancedMesh(this.flutedColGeo, this.carraraMarbleMat, colRows * 2);
    const capInst = new THREE.InstancedMesh(this.capitalBoxGeo, this.gildedBronzeMat, colRows * 2);
    let idx = 0;

    for (let r = 0; r < colRows; r++) {
      const zCol = zAft - (r + 0.5) * (hallLen / colRows);
      // Skip the slot reserved for the animated Toppling Column at `zAft - 28m`!
      for (const side of [-1, 1]) {
        const isTopplingSlot =
          chunkIndex >= 0 &&
          Math.abs(zCol - (zAft - 28.0)) < 4.5 &&
          side === (chunkIndex % 2 === 0 ? -1 : 1);

        const xCol = cx + side * 9.2;
        if (isTopplingSlot) {
          this._dummy.scale.set(0.001, 0.001, 0.001);
          this._dummy.position.set(xCol, -50, zCol);
          this._dummy.updateMatrix();
          colInst.setMatrixAt(idx, this._dummy.matrix);
          capInst.setMatrixAt(idx, this._dummy.matrix);
          idx++;
          continue;
        }

        this._dummy.position.set(xCol, ceilY * 0.5, zCol);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(1.22, ceilY - 1.1, 1.22);
        this._dummy.updateMatrix();
        colInst.setMatrixAt(idx, this._dummy.matrix);

        // Gilded Corinthian Capital & Plinth Base
        this._dummy.position.set(xCol, ceilY - 0.65, zCol);
        this._dummy.scale.set(2.85, 1.15, 2.85);
        this._dummy.updateMatrix();
        capInst.setMatrixAt(idx, this._dummy.matrix);
        idx++;

        if (chunkIndex >= 0) {
          obstacles.push({
            id: nextObstacleId(),
            chunkIndex,
            kind: 'boulder',
            position: new THREE.Vector3(xCol, 0, zCol),
            radius: 1.24,
            height: ceilY,
            canShearVine: false,
          });
        }
      }
    }
    colInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    colInst.castShadow = true;
    colInst.receiveShadow = true;
    chunkGroup.add(colInst);
    chunkGroup.add(capInst);

    // 5. ENCLOSED CLASSICAL MARBLE SIDE WALLS (`x = cx ± 19.2m`) + FLAMING BRONZE WALL SCONCES!
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
      wall.scale.set(1.4, ceilY + 1.2, hallLen + 0.5);
      wall.position.set(cx + side * 19.1, ceilY * 0.5, zMid);
      wall.receiveShadow = true;
      chunkGroup.add(wall);

      // Glowing golden torches along the interior marble walls
      for (let t = 0; t < 3; t++) {
        const zTorch = zAft - (t + 0.5) * (hallLen / 3);
        const torchFlame = new THREE.Mesh(this.coneGeo, this.brazierFlameMat);
        torchFlame.scale.set(0.55, 1.35, 0.55);
        torchFlame.position.set(cx + side * 17.9, 6.8, zTorch);
        chunkGroup.add(torchFlame);
      }
    }

    // 6. MONUMENTAL COFFERED MARBLE CEILING (`y = +19.8m`) + TRIANGULAR PARTHENON PEDIMENT GABLE!
    for (const side of [-1, 1]) {
      // Leave a narrow central sunlit skylight clerestory (`±3.2m`) pouring golden sunbeams down onto the marble!
      const roofHalf = new THREE.Mesh(this.boxGeo, this.cofferedVaultMat);
      roofHalf.scale.set(16.6, 1.5, hallLen + 0.6);
      roofHalf.position.set(cx + side * 11.5, ceilY + 0.6, zMid);
      chunkGroup.add(roofHalf);
    }

    // Sloped Classical Parthenon Triangular Pediment Roof Beams (`y = 20.5m -> 25.5m`) at both portals!
    for (const zPortal of [zAft - 0.8, zFore + 0.8]) {
      const entablature = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
      entablature.scale.set(39.6, 2.2, 2.2);
      entablature.position.set(cx, ceilY + 1.1, zPortal);
      chunkGroup.add(entablature);

      const goldFrieze = new THREE.Mesh(this.boxGeo, this.gildedBronzeMat);
      goldFrieze.scale.set(39.8, 0.48, 2.4);
      goldFrieze.position.set(cx, ceilY + 2.25, zPortal);
      chunkGroup.add(goldFrieze);

      for (const side of [-1, 1]) {
        const rakingCornice = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
        rakingCornice.scale.set(20.6, 1.1, 2.2);
        rakingCornice.position.set(cx + side * 9.6, ceilY + 4.4, zPortal);
        rakingCornice.rotation.z = -side * 0.23;
        chunkGroup.add(rakingCornice);
      }
    }
  }

  // ===========================================================================
  // INTER-BUILDING CONNECTOR: TWIN ROOFED COLONNADE SKY-BRIDGES (`BLDG 1 -> BLDG 2`)
  // ===========================================================================

  private buildInterBuildingColonnadeBridges(
    chunkGroup: THREE.Group,
    cx: number,
    zAft: number,
    zFore: number
  ): void {
    const spanLen = zAft - zFore;
    const zMid = (zAft + zFore) * 0.5;

    // Sunken Sunlit Roman Forum Courtyard Floor (`y = -28.0m`) far below the gap between Building 1 & Building 2!
    const forumBelow = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
    forumBelow.scale.set(72.0, 1.0, spanLen + 8.0);
    forumBelow.position.set(cx, COURTYARD_ABYSS_Y - 0.5, zMid);
    chunkGroup.add(forumBelow);

    // Twin Covered Classical Marble Colonnade Sky-Bridges (`lx = ±14.2m`, `y = +1.8m`, roof at `+13.5m`)!
    for (const side of [-1, 1]) {
      const bx = cx + side * 14.2;

      const bridgeDeck = new THREE.Mesh(this.boxGeo, this.polishedFloorMat);
      bridgeDeck.scale.set(7.4, 1.1, spanLen + 1.6);
      bridgeDeck.position.set(bx, PERISTYLE_GALLERY_Y - 0.55, zMid);
      bridgeDeck.castShadow = true;
      bridgeDeck.receiveShadow = true;
      chunkGroup.add(bridgeDeck);

      // Supporting Roman Marble Arch Piers down into the sunken courtyard
      const archPier = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
      archPier.scale.set(5.4, 29.0, 2.6);
      archPier.position.set(bx, -13.2, zMid);
      chunkGroup.add(archPier);

      // Balustrade guardrails + Mini Fluted Columns + Covered Marble Pediment Roof (`y = +13.5m`)!
      for (const railSide of [-1, 1]) {
        const balustrade = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
        balustrade.scale.set(0.5, 1.05, spanLen + 1.2);
        balustrade.position.set(bx + railSide * 3.45, PERISTYLE_GALLERY_Y + 0.5, zMid);
        chunkGroup.add(balustrade);

        for (let c = 0; c < 3; c++) {
          const zC = lerp(zAft - 2.0, zFore + 2.0, c / 2);
          const col = new THREE.Mesh(this.flutedColGeo, this.carraraMarbleMat);
          col.scale.set(0.55, 10.6, 0.55);
          col.position.set(bx + railSide * 3.2, PERISTYLE_GALLERY_Y + 5.3, zC);
          chunkGroup.add(col);
        }
      }

      const skyRoof = new THREE.Mesh(this.boxGeo, this.cofferedVaultMat);
      skyRoof.scale.set(8.2, 1.1, spanLen + 1.8);
      skyRoof.position.set(bx, PERISTYLE_GALLERY_Y + 11.1, zMid);
      chunkGroup.add(skyRoof);
    }
  }

  // ===========================================================================
  // BUILDING 2: COLOSSAL ROMAN PANTHEON ROTUNDA & COFFERED BASILICA (`+25m` DOME!)
  // ===========================================================================

  private buildPantheonBasilicaBuilding(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    cx: number,
    zAft: number,
    hallLen: number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number
  ): void {
    const zMid = zAft - hallLen * 0.5;
    const zFore = zAft - hallLen;
    const wallH = 20.2;

    // 1. Grand Entrance Portal Facade welcoming drivers leaping/bridging in from Building 1!
    for (const side of [-1, 1]) {
      // Flanking portal piers between the central jump doorway (`±6.4m`) and side sky-bridge doorways (`±10.6..17.8m`)
      const portalPier = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
      portalPier.scale.set(3.8, wallH, 2.4);
      portalPier.position.set(cx + side * 8.5, wallH * 0.5, zAft - 0.9);
      portalPier.castShadow = true;
      chunkGroup.add(portalPier);

      // Gilded bronze portal frame columns
      const bronzeCol = new THREE.Mesh(this.flutedColGeo, this.gildedBronzeMat);
      bronzeCol.scale.set(0.95, wallH - 1.5, 0.95);
      bronzeCol.position.set(cx + side * 6.3, wallH * 0.5, zAft - 0.4);
      chunkGroup.add(bronzeCol);
    }

    const lintelHeader = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
    lintelHeader.scale.set(40.4, 3.4, 2.8);
    lintelHeader.position.set(cx, wallH + 1.2, zAft - 0.9);
    chunkGroup.add(lintelHeader);

    // 2. Polished Pantheon Rotunda Marble Floor (`y = 0.0m`) + Central Porphyry Medallion Ring!
    const rotundaFloor = new THREE.Mesh(this.boxGeo, this.polishedFloorMat);
    rotundaFloor.scale.set(40.0, 0.9, hallLen + 0.5);
    rotundaFloor.position.set(cx, NAVE_MARBLE_Y - 0.45, zMid);
    rotundaFloor.receiveShadow = true;
    chunkGroup.add(rotundaFloor);

    const medallion = new THREE.Mesh(this.torusGeo, this.porphyryInlayMat);
    medallion.scale.set(8.5, 0.4, 8.5);
    medallion.position.set(cx, NAVE_MARBLE_Y + 0.03, zMid + 2.0);
    chunkGroup.add(medallion);

    // Continuation of Side Peristyle Galleries (`+1.8m` -> smooth descent ramp `zAft - 24m -> zFore + 4m` back to `0.0m`!)
    for (const side of [-1, 1]) {
      const gx = cx + side * 14.2;
      const foreSlab = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
      foreSlab.scale.set(7.4, PERISTYLE_GALLERY_Y, 22.0);
      foreSlab.position.set(gx, PERISTYLE_GALLERY_Y * 0.5, zAft - 11.0);
      foreSlab.receiveShadow = true;
      chunkGroup.add(foreSlab);

      const descLen = 12.0;
      const pitch = -Math.atan2(PERISTYLE_GALLERY_Y, descLen);
      const descRamp = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
      descRamp.scale.set(7.2, 0.5, Math.hypot(descLen, PERISTYLE_GALLERY_Y));
      descRamp.position.set(gx, PERISTYLE_GALLERY_Y * 0.5 - 0.1, zAft - 28.0);
      descRamp.rotation.x = pitch;
      descRamp.receiveShadow = true;
      chunkGroup.add(descRamp);
    }

    // 3. Curved Pantheon Rotunda Giant Corinthian Columns (`8 standing perimeter columns` + `2 inner triumphal exit columns`)
    const colPositions: [number, number][] = [
      [-10.2, zAft - 12.0],
      [10.2, zAft - 12.0],
      [-12.4, zAft - 24.0],
      [12.4, zAft - 24.0],
      [-9.2, zFore + 6.0],
      [9.2, zFore + 6.0],
    ];
    for (const [xOff, zC] of colPositions) {
      const col = new THREE.Mesh(this.flutedColGeo, this.carraraMarbleMat);
      col.scale.set(1.26, wallH - 1.0, 1.26);
      col.position.set(cx + xOff, wallH * 0.5, zC);
      col.castShadow = true;
      col.receiveShadow = true;
      chunkGroup.add(col);

      const cap = new THREE.Mesh(this.capitalBoxGeo, this.gildedBronzeMat);
      cap.scale.set(2.9, 1.2, 2.9);
      cap.position.set(cx + xOff, wallH - 0.6, zC);
      chunkGroup.add(cap);

      obstacles.push({
        id: nextObstacleId(),
        chunkIndex,
        kind: 'boulder',
        position: new THREE.Vector3(cx + xOff, 0, zC),
        radius: 1.28,
        height: wallH,
        canShearVine: false,
      });
    }

    // 4. Enclosed Rotunda Marble Side Walls (`x = cx ± 19.8m`)
    for (const side of [-1, 1]) {
      const rWall = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
      rWall.scale.set(1.5, wallH + 1.5, hallLen + 0.6);
      rWall.position.set(cx + side * 19.7, wallH * 0.5, zMid);
      chunkGroup.add(rWall);
    }

    // 5. SOARING COFFERED PANTHEON DOME (`y = +20.2m .. +27.5m`) + GOLDEN OCULUS SUNBEAM!
    for (const side of [-1, 1]) {
      const vault = new THREE.Mesh(this.boxGeo, this.cofferedVaultMat);
      vault.scale.set(15.5, 1.6, hallLen + 0.6);
      vault.position.set(cx + side * 12.6, wallH + 0.6, zMid);
      chunkGroup.add(vault);
    }

    // Stepped Roman Pantheon Dome Rings rising around the open central Oculus (`radius = 4.6m`)!
    for (let ring = 0; ring < 3; ring++) {
      const rDome = 16.5 - ring * 3.6;
      const yDome = wallH + 1.4 + ring * 2.1;
      const domeRing = new THREE.Mesh(this.torusGeo, this.cofferedVaultMat);
      domeRing.scale.set(rDome, 1.4, rDome);
      domeRing.position.set(cx, yDome, zMid + 2.0);
      chunkGroup.add(domeRing);
    }

    // Volumetric Golden Mediterranean Sun-Shaft streaming down through the Pantheon Oculus!
    const oculusBeam = new THREE.Mesh(this.coneGeo, this.sunbeamMat);
    oculusBeam.scale.set(8.2, 26.0, 8.2);
    oculusBeam.position.set(cx, 13.0, zMid + 2.0);
    chunkGroup.add(oculusBeam);
  }

  // ===========================================================================
  // DYNAMIC HAZARDS INSIDE THE ROMAN BUILDINGS: TOPPLING COLUMNS & BRAZIERS
  // ===========================================================================

  private createTopplingMarbleColumn(
    chunkGroup: THREE.Group,
    id: number,
    baseX: number,
    baseZ: number,
    fallDirSign: number
  ): TopplingMarbleColumn {
    const columnLength = 17.6;
    const radius = 1.22;

    // Standing shattered marble plinth pedestal that stays anchored on the floor
    const plinth = new THREE.Mesh(this.boxGeo, this.carraraMarbleMat);
    plinth.scale.set(3.0, 1.2, 3.0);
    plinth.position.set(baseX, 0.6, baseZ);
    chunkGroup.add(plinth);

    const pivotGroup = new THREE.Group();
    pivotGroup.position.set(baseX, 1.1, baseZ);

    const shaft = new THREE.Mesh(this.flutedColGeo, this.carraraMarbleMat);
    shaft.scale.set(radius, columnLength, radius);
    shaft.position.set(0, columnLength * 0.5, 0);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pivotGroup.add(shaft);

    const capital = new THREE.Mesh(this.capitalBoxGeo, this.gildedBronzeMat);
    capital.scale.set(2.85, 1.2, 2.85);
    capital.position.set(0, columnLength + 0.3, 0);
    pivotGroup.add(capital);

    chunkGroup.add(pivotGroup);

    return {
      id,
      baseX,
      baseZ,
      fallDirSign,
      columnLength,
      radius,
      state: 'STANDING_CRACKED',
      timer: (id * 2.9) % 7.0,
      tiltAngle: 0.04,
      shockwaveAge: 99,
      pivotGroup,
    };
  }

  private createSwingingBronzeBrazier(
    chunkGroup: THREE.Group,
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    chainLength: number,
    maxSwingRad: number,
    freq: number,
    phase: number
  ): SwingingBronzeBrazier {
    const pivotGroup = new THREE.Group();
    pivotGroup.position.set(anchorX, anchorY, anchorZ);

    // Heavy gilded bronze chain rod
    const chain = new THREE.Mesh(this.flutedColGeo, this.gildedBronzeMat);
    chain.scale.set(0.14, chainLength, 0.14);
    chain.position.set(0, -chainLength * 0.5, 0);
    pivotGroup.add(chain);

    // Colossal Gilded-Bronze Roman Temple Brazier Bowl (`radius = 1.95m`) + Roaring Sacred Fire!
    const bowl = new THREE.Mesh(this.sphereGeo, this.gildedBronzeMat);
    bowl.scale.set(1.95, 1.15, 1.95);
    bowl.position.set(0, -chainLength, 0);
    bowl.castShadow = true;
    pivotGroup.add(bowl);

    const rim = new THREE.Mesh(this.torusGeo, this.gildedBronzeMat);
    rim.scale.set(2.05, 0.35, 2.05);
    rim.position.set(0, -chainLength + 0.35, 0);
    pivotGroup.add(rim);

    const fireCore = new THREE.Mesh(this.coneGeo, this.brazierFlameMat);
    fireCore.scale.set(1.55, 2.6, 1.55);
    fireCore.position.set(0, -chainLength + 1.45, 0);
    pivotGroup.add(fireCore);

    chunkGroup.add(pivotGroup);

    return {
      anchorX,
      anchorY,
      anchorZ,
      chainLength,
      maxSwingRad,
      freq,
      phase,
      brazierRadius: 2.05,
      livePos: new THREE.Vector3(anchorX, anchorY - chainLength, anchorZ),
      liveVelX: 0,
      pivotGroup,
    };
  }

  public updateRomanParthenonChunk(
    data: RomanParthenonChunkData,
    elapsed: number,
    dt: number,
    vehiclePos?: THREE.Vector3
  ): void {
    this.colHitCooldown = Math.max(0, this.colHitCooldown - dt);
    this.brazierHitCooldown = Math.max(0, this.brazierHitCooldown - dt);

    // 1. Update Toppling Giant Fluted Marble Columns!
    for (let i = 0; i < data.topplingColumns.length; i++) {
      const col = data.topplingColumns[i];
      col.timer += dt;
      if (col.shockwaveAge < 2.0) col.shockwaveAge += dt;

      const playerApproaching =
        vehiclePos !== undefined &&
        vehiclePos.z - col.baseZ < 54.0 &&
        vehiclePos.z - col.baseZ > -10.0;

      if (col.state === 'STANDING_CRACKED') {
        col.tiltAngle = 0.04 + Math.sin(elapsed * 2.5 + col.id) * 0.01;
        if (playerApproaching || col.timer > 7.2) {
          col.state = 'SHUDDERING_PLINTH';
          col.timer = 0;
          this.onColumnStartCrack?.(new THREE.Vector3(col.baseX, 6.0, col.baseZ));
        }
      } else if (col.state === 'SHUDDERING_PLINTH') {
        col.tiltAngle = 0.09 + Math.sin(elapsed * 46.0) * 0.035;
        if (col.timer >= 1.05) {
          col.state = 'TOPPLING_ACROSS_NAVE';
          col.timer = 0;
        }
      } else if (col.state === 'TOPPLING_ACROSS_NAVE') {
        const u = clamp(col.timer / 0.68, 0, 1);
        col.tiltAngle = lerp(0.09, 1.51, u * u);
        if (u >= 1.0) {
          col.state = 'FALLEN_MARBLE_SHAFT';
          col.timer = 0;
          col.shockwaveAge = 0.0;
          this.onColumnSlamMarble?.(
            new THREE.Vector3(col.baseX + col.fallDirSign * 8.5, 0.8, col.baseZ)
          );
        }
      } else if (col.state === 'FALLEN_MARBLE_SHAFT') {
        col.tiltAngle = 1.51;
        if (col.timer > 5.8 && (!vehiclePos || Math.abs(vehiclePos.z - col.baseZ) > 34.0)) {
          col.state = 'STANDING_CRACKED';
          col.timer = 0;
          col.tiltAngle = 0.04;
        }
      }

      col.pivotGroup.rotation.z = -col.fallDirSign * col.tiltAngle;
    }

    // 2. Update Swinging Colossal Gilded-Bronze Flaming Braziers!
    for (let i = 0; i < data.swingingBraziers.length; i++) {
      const br = data.swingingBraziers[i];
      const swingPhase = elapsed * br.freq + br.phase;
      const theta = Math.sin(swingPhase) * br.maxSwingRad;
      const dThetaDt = Math.cos(swingPhase) * br.maxSwingRad * br.freq;

      br.pivotGroup.rotation.z = theta;
      br.livePos.set(
        br.anchorX + Math.sin(theta) * br.chainLength,
        br.anchorY - Math.cos(theta) * br.chainLength,
        br.anchorZ
      );
      br.liveVelX = Math.cos(theta) * br.chainLength * dThetaDt;
    }
  }

  // ===========================================================================
  // 240Hz HEIGHT SAMPLER: POLISHED MARBLE NAVES, PERISTYLE GALLERIES & BRIDGES
  // ===========================================================================

  public sampleHeightInChunk(
    data: RomanParthenonChunkData,
    x: number,
    z: number,
    referenceY?: number
  ): number | null {
    if (z > data.zStart + 1.0 || z < data.zStart - data.chunkLength - 1.0) {
      return null;
    }

    const refY = referenceY ?? 2.0;
    const lx = x - data.centerX;
    const absLx = Math.abs(lx);
    const relZ = data.zStart - z; // 0 .. 112.0m inside chunk!

    if (data.chunkIndex < 0) {
      return NAVE_MARBLE_Y;
    }

    // 1. Twin Covered Marble Colonnade Side-Galleries & Sky-Bridges (`absLx ∈ [10.5 .. 17.9m]`)!
    //    Runs continuously across Building 1 -> Inter-Building Sky-Bridge -> Building 2!
    if (absLx >= 10.5 && absLx <= 17.9) {
      if (relZ < 7.5) {
        // Ceremonial marble entry steps climbing `0.0m -> +1.8m` (`relZ = 0.5..7.5m`)
        const u = clamp((relZ - 0.5) / 7.0, 0, 1);
        const h = lerp(NAVE_MARBLE_Y, PERISTYLE_GALLERY_Y, u);
        if (h < 1.35 || refY >= h - 1.15) return h;
      } else if (relZ <= 86.0) {
        // Elevated `+1.8m` Peristyle Gallery & Covered Inter-Building Colonnade Sky-Bridge!
        if (refY >= PERISTYLE_GALLERY_Y - 1.25 || (relZ >= 50.0 && relZ <= 64.0)) {
          return PERISTYLE_GALLERY_Y;
        }
      } else if (relZ <= 98.0) {
        // Smooth descent ramp inside Building 2 (`+1.8m -> 0.0m`, `relZ = 86..98m`)!
        const u = clamp((relZ - 86.0) / 12.0, 0, 1);
        const h = lerp(PERISTYLE_GALLERY_Y, NAVE_MARBLE_Y, u);
        if (h < 1.35 || refY >= h - 1.15) return h;
      }
    }

    // 2. Building 1 Parthenon Central Portico Jump Ramp (`relZ ∈ [42.4 .. 50.2m]`, `absLx <= 5.1m`)!
    if (relZ >= 42.4 && relZ <= 50.2 && absLx <= 5.1) {
      const u = clamp((relZ - 42.4) / 7.6, 0, 1);
      return lerp(NAVE_MARBLE_Y, 2.15, u);
    }

    // 3. Inter-Building Sunken Roman Forum Courtyard Chasm (`relZ ∈ (50.2 .. 63.8m)` outside Sky-Bridges)!
    if (relZ > 50.2 && relZ < 63.8) {
      return COURTYARD_ABYSS_Y;
    }

    // 4. Fallen Marble Column Capital Vault-Lip (`when FALLEN_MARBLE_SHAFT`, outer capital forms a `+1.65m` marble jump ramp!)
    for (let i = 0; i < data.topplingColumns.length; i++) {
      const col = data.topplingColumns[i];
      if (col.state === 'FALLEN_MARBLE_SHAFT') {
        const along = (x - col.baseX) * col.fallDirSign;
        const dz = Math.abs(z - col.baseZ);
        if (along >= col.columnLength - 3.6 && along <= col.columnLength + 1.6 && dz <= 1.8) {
          return lerp(0.2, 1.65, 1.0 - dz / 1.8);
        }
      }
    }

    // 5. Polished Carrara & Porphyry Marble Temple Floor (`y = 0.0m`)!
    if (absLx <= 19.2) {
      return NAVE_MARBLE_Y;
    }

    return NAVE_MARBLE_Y + 6.0;
  }

  public sampleColumnShockwaveInChunk(
    data: RomanParthenonChunkData,
    carPos: THREE.Vector3,
    outForce: THREE.Vector3
  ): boolean {
    for (let i = 0; i < data.topplingColumns.length; i++) {
      const col = data.topplingColumns[i];
      if (col.shockwaveAge >= 0 && col.shockwaveAge < 0.55) {
        const hitX = col.baseX + col.fallDirSign * 8.5;
        const dx = carPos.x - hitX;
        const dz = carPos.z - col.baseZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 14.0) {
          const atten = (1.0 - dist / 14.0) * (1.0 - col.shockwaveAge / 0.55);
          const invD = dist > 0.25 ? 1.0 / dist : 0;
          outForce.addScaledVector(
            this._tmpVec.set(dx * invD, 0.35, dz * invD),
            25000.0 * atten
          );
          return true;
        }
      }
    }
    return false;
  }

  // ===========================================================================
  // 240Hz COLLISIONS: TEMPLE WALLS, TOPPLING COLUMNS & SWINGING BRAZIERS
  // ===========================================================================

  public resolveCollisionsInChunk(
    data: RomanParthenonChunkData,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    carRadius: number
  ): void {
    if (pos.z > data.zStart + 4.0 || pos.z < data.zStart - data.chunkLength - 4.0) {
      return;
    }

    const lx = pos.x - data.centerX;
    const relZ = data.zStart - pos.z;

    // 1. Enclosed Classical Marble Temple Side Walls (`|lx| <= 18.2m` inside buildings; Sky-Bridge balustrades `10.7..17.7m` in gap!)
    const maxInteriorHalfW = 18.2 - carRadius * 0.7;
    if (Math.abs(lx) > maxInteriorHalfW && pos.y > -4.0) {
      const s = Math.sign(lx) || 1;
      pos.x = data.centerX + s * maxInteriorHalfW;
      if (vel.x * s > 0) vel.x = -vel.x * 0.35;
    }

    // Building 2 Entrance Portal Piers (`relZ ∈ [63.2 .. 65.8m]`, piers at `|lx| ∈ [6.6 .. 10.4m]`)!
    if (data.chunkIndex >= 0 && relZ >= 63.2 && relZ <= 65.8 && pos.y < 18.0) {
      const absLx = Math.abs(lx);
      if (absLx > 6.3 - carRadius * 0.5 && absLx < 10.6 + carRadius * 0.5) {
        // Guide cleanly into either the central grand doorway (`|lx| < 5.8m`) or side colonnade doorway (`|lx| > 11.1m`)!
        if (absLx < 8.45) {
          pos.x = data.centerX + Math.sign(lx) * (6.3 - carRadius * 0.55);
          vel.x *= -0.35;
        } else {
          pos.x = data.centerX + Math.sign(lx) * (10.6 + carRadius * 0.55);
          vel.x *= -0.35;
        }
      }
    }

    // 2. Toppling & Fallen Giant Fluted Marble Columns!
    for (let i = 0; i < data.topplingColumns.length; i++) {
      const col = data.topplingColumns[i];
      if (
        (col.state === 'TOPPLING_ACROSS_NAVE' && col.tiltAngle > 0.55) ||
        col.state === 'FALLEN_MARBLE_SHAFT'
      ) {
        const along = (pos.x - col.baseX) * col.fallDirSign;
        const dz = pos.z - col.baseZ;
        const shaftReach =
          col.state === 'FALLEN_MARBLE_SHAFT'
            ? col.columnLength - 3.6 // Leave the outer capital (`14.0..17.6m`) open as a vault ramp!
            : Math.sin(col.tiltAngle) * col.columnLength;

        if (
          along >= -0.8 &&
          along <= shaftReach &&
          Math.abs(dz) < col.radius + carRadius * 0.78 &&
          pos.y < 2.65
        ) {
          if (col.state === 'TOPPLING_ACROSS_NAVE') {
            const sz = dz >= 0 ? 1 : -1;
            pos.z = col.baseZ + sz * (col.radius + carRadius * 0.85);
            vel.z += sz * 12.5;
            vel.x += col.fallDirSign * 9.5;
            vel.y = Math.max(vel.y, 8.2);
            if (this.colHitCooldown <= 0) {
              this.colHitCooldown = 0.7;
              this.onVehicleHitByColumn?.(pos.clone());
            }
          } else {
            // Solid fallen `1.22m`-radius fluted marble shaft blocking the nave!
            const sz = dz >= 0 ? 1 : -1;
            pos.z = col.baseZ + sz * (col.radius + carRadius * 0.8);
            if (vel.z * sz < 0) vel.z = -vel.z * 0.4;
            if (this.colHitCooldown <= 0 && Math.abs(vel.z) > 3.0) {
              this.colHitCooldown = 0.7;
              this.onVehicleHitByColumn?.(pos.clone());
            }
          }
        }
      }
    }

    // 3. Swinging Colossal Gilded-Bronze Flaming Temple Brazier!
    for (let i = 0; i < data.swingingBraziers.length; i++) {
      const br = data.swingingBraziers[i];
      const dx = pos.x - br.livePos.x;
      const dy = pos.y - br.livePos.y;
      const dz = pos.z - br.livePos.z;
      const distXZ = Math.hypot(dx, dz);
      const minR = br.brazierRadius + carRadius * 0.82;
      if (distXZ < minR && Math.abs(dy) < 2.9 && distXZ > 1e-4) {
        const nx = dx / distXZ;
        const nz = dz / distXZ;
        pos.x = br.livePos.x + nx * minR;
        pos.z = br.livePos.z + nz * minR;
        vel.x = nx * 12.5 + br.liveVelX * 0.65;
        vel.z += nz * 8.0;
        vel.y = Math.max(vel.y, 4.5);
        if (this.brazierHitCooldown <= 0) {
          this.brazierHitCooldown = 0.7;
          this.onBrazierPendulumHit?.(pos.clone());
        }
      }
    }
  }

  public getHudStatus(
    chunks: Iterable<RomanParthenonChunkData>,
    carPos: THREE.Vector3
  ): string {
    const relZ = ((-carPos.z % 112.0) + 112.0) % 112.0;
    if (relZ >= 49.5 && relZ <= 64.5) {
      return Math.abs(carPos.x) > 9.5
        ? 'COVERED MARBLE COLONNADE SKY-BRIDGE · CROSSING TO NEXT TEMPLE!'
        : 'LEAPING FROM PARTHENON PORTICO INTO PANTHEON BASILICA!';
    }
    if (relZ < 50.0) {
      for (const c of chunks) {
        for (const col of c.topplingColumns) {
          if (
            Math.abs(col.baseZ - carPos.z) < 26.0 &&
            (col.state === 'SHUDDERING_PLINTH' || col.state === 'TOPPLING_ACROSS_NAVE')
          ) {
            return 'INSIDE PARTHENON NAOS · GIANT FLUTED MARBLE COLUMN TOPPLING!';
          }
        }
      }
      return carPos.y > 1.3
        ? 'PARTHENON PERISTYLE SIDE-GALLERY (+1.8m) · GIANT DORIC COLONNADE'
        : 'INSIDE PARTHENON NAOS HALL · WEAVE GIANT COLUMNS TO NEXT TEMPLE!';
    }
    return 'INSIDE ROMAN PANTHEON ROTUNDA · OCULUS DOME & SWINGING BRONZE BRAZIER!';
  }
}
