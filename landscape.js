// Extracts from egoistinbox-hue/Frontier, arena/f490d972-frontier,
// Experimental/TerrainWorldEditor/Engine/{TerrainLandformPrimitives,ErosionPhysicsEngine}.js
import {clamp as Clamp,mix as Mix,smoothstep as Smoothstep} from './rock2/SpatialNoise3D.js';
const Fract=x=>x-Math.floor(x);
/** Aeolian asymmetric sand dune profile: gentle 12° laminar stoss -> razor crest -> planar 34° slipface (alias-free toe fillet). */
export function EvalAsymmetricDuneWave(Phase, StossFrac = 0.74, CrestSharp = 0.80)
{
    const P = Fract(Phase);
    const Split = Clamp(StossFrac, 0.54, 0.82);
    // Smooth periodic ramp over [0..Split] (stoss) and [Split..1] (34° slipface) with gentle trough fillet so 184-grid never stair-steps!
    if (P < Split)
    {
        const T = P / Split;
        // Smooth trough-entry fillet into convex laminar stoss rising to crisp crest at T=1
        const Entry = Smoothstep(0.0, 0.14, T);
        return Entry * Math.pow(T, Mix(0.88, 0.62, CrestSharp)) * (0.76 + 0.24 * Math.sin(T * Math.PI * 0.5));
    }
    const T = (P - Split) / Math.max(1e-4, 1.0 - Split);
    const LinearDrop = Math.max(0.0, 1.0 - T);
    // Smooth foot fillet at T -> 1.0 (interdune trough) while keeping steep crisp slipface near crest T=0..0.8
    const Fillet = 1.0 - Smoothstep(0.76, 1.0, T);
    return Math.pow(LinearDrop, Mix(1.05, 1.38, CrestSharp)) * (0.35 + 0.65 * Fillet);
}

/** Grand Canyon cliff-bench stratigraphic stepper (sheer sandstone risers + gently sloping shale benches). */
export function EvalStratifiedTerrace(NormH, Bands, CliffCrispness)
{
    const K = Math.max(2.0, Bands);
    const Ph = Clamp(NormH, 0.0, 1.0) * K;
    const Idx = Math.floor(Ph);
    const Rem = Ph - Idx;
    const Half = Mix(0.28, 0.065, Clamp(CliffCrispness, 0.0, 1.0));
    const Stepped = Smoothstep(0.46 - Half, 0.46 + Half, Rem);
    const Combined = Mix(Rem, Stepped * 0.86 + Rem * 0.14, 0.92);
    return (Idx + Combined) / K;
}

export function Hash01(Seed, A, B = 0, C = 0)
{
    let H = Math.imul((Seed | 0) ^ 0x9e3779b9, 0x85ebca6b);
    H ^= Math.imul((A | 0) ^ 0xc2b2ae35, 0x27d4eb2f);
    H ^= Math.imul((B | 0) ^ 0x165667b1, 0x9e3779b1);
    H ^= Math.imul((C | 0) ^ 0x85ebca6b, 0xc2b2ae35);
    H ^= H >>> 15; H = Math.imul(H, 0x2c1b3c6d);
    H ^= H >>> 12; H = Math.imul(H, 0x297a2d39);
    H ^= H >>> 15;
    return (H >>> 0) / 4294967296;
}

const DEG = Math.PI / 180.0;
export function StrataHardnessAt(State, I, X, Z)
{
    const P = State.params;
    const H = State.h[I];
    const DipRad = P.strataDipDeg * DEG;
    // 3D cross-beds: phase varies with world position AND elevation (dipping beds).
    const Phase = H * P.strataFreqPerM + X * Math.sin(DipRad) * 0.06 + Z * Math.cos(DipRad) * 0.06;
    const Band = 0.5 + 0.5 * Math.sin(Phase * Math.PI * 2.0);
    const Softness = 1.0 - P.strataStrength;         // fraction of soft interbeds
    const StrataH = 1.0 - Softness * (1.0 - Band);   // soft beds = low hardness
    return Clamp(StrataH, 0.12, 1.0);
}
export function StepWind(State, Climate, DtDays)
{
    const { nx: Nx, nz: Nz, stepX: SX, stepZ: SZ, h: H, sand: Sand, hard: Hard, sdf2D: Sdf } = State;
    const P = State.params;
    if (!Climate) return;
    const U = Climate.windSpeedMs;
    if (U < 0.4) return;
    const WindDirX = Math.cos(Climate.windRad), WindDirZ = Math.sin(Climate.windRad);

    // Running canyon floor (min filter) for the saltation bounce layer.
    const Floor = new Float32Array(Nx * Nz);
    for (let Z = 0; Z < Nz; ++Z)
    {
        for (let X = 0; X < Nx; ++X)
        {
            const I = Z * Nx + X;
            let M = 1e9;
            for (let Dz = -1; Dz <= 1; ++Dz) for (let Dx = -1; Dx <= 1; ++Dx)
            {
                const Xc = Clamp(X + Dx, 0, Nx - 1), Zc = Clamp(Z + Dz, 0, Nz - 1);
                M = Math.min(M, H[Zc * Nx + Xc]);
            }
            Floor[I] = M;
        }
    }

    const Flux = new Float32Array(Nx * Nz);
    for (let Z = 1; Z < Nz - 1; ++Z)
    {
        for (let X = 1; X < Nx - 1; ++X)
        {
            const I = Z * Nx + X;
            if (Sdf[I] >= 0) continue;

            // --- Venturi canyon-corridor acceleration ---
            const Surround = (H[I - 1] + H[I + 1] + H[I - Nx] + H[I + Nx]) * 0.25;
            const Constrict = Clamp((Surround - H[I]) / 40.0, 0, 1.5);
            const SlopeX = (H[I + 1] - H[I - 1]) * 0.5 / SX;
            const SlopeZ = (H[I + Nx] - H[I - Nx]) * 0.5 / SZ;
            const SlopeLen = Math.hypot(SlopeX, SlopeZ) + 1e-5;
            // Streamline steering: wind aligned with the canyon axis (downslope) accelerates.
            const Align = Clamp((-SlopeX * WindDirX - SlopeZ * WindDirZ) / SlopeLen, -1, 1);
            const Venturi = 1.0 + P.venturiGain * Constrict * Math.max(0, Align);
            const Ueff = U * Venturi * (0.82 + 0.36 * Hash01(State.seed, I, 900 + ((State.day / 7) | 0)));

            // --- Bagnold/Kawamura saltation flux (normalized saltation intensity 0..3) ---
            // Threshold is on the 10 m wind speed (Bagnold ~5.5 m/s), reduced over loose sand.
            const Uthr = P.saltationThresholdMs * (1.0 + 1.6 * State.moist[I]) * (Sand[I] < 0.02 ? 1.35 : 1.0);
            if (Ueff <= Uthr) continue;
            const SandAvail = 0.3 + 0.7 * Clamp(Sand[I] / 0.25, 0, 1);
            const Intensity = Clamp((Ueff / Uthr - 1.0) * 1.6, 0, 3);
            Flux[I] = P.sandSupply * Intensity * SandAvail;

            // --- Saltation-curtain basal undercutting (0.2–2.5 m bounce zone) ---
            const HeightAboveFloor = H[I] - Floor[I];
            const BasalBoost = 1.0 + P.undercutGain * (1.0 - Smoothstep(0.2, P.undercutZoneM, HeightAboveFloor));
            const Strata = StrataHardnessAt(State, I, X, Z);
            const Abrasion = P.windAbrasionK * Flux[I] * BasalBoost * (1.35 - 0.85 * Hard[I] * Strata) * DtDays;
            if (Abrasion > 1e-6)
            {
                // Soft interbeds under hard caprock undercut first → alcoves, fins, yardangs.
                const Cut = Math.min(Abrasion, 0.45);
                H[I] -= Cut;
                State.wearMap[I] += Cut * 0.6;
                Sand[I] += Cut * 0.35;            // abraded grains join the sand sheet
                State.stats.incisedM += Cut * 0.5;
            }
        }
    }

    // --- Advect sand downwind + slipface 34° avalanches ---
    const Sand2 = Sand.slice();
    const Slip = Math.tan(P.slipfaceDeg * DEG);
    for (let Z = 1; Z < Nz - 1; ++Z)
    {
        for (let X = 1; X < Nx - 1; ++X)
        {
            const I = Z * Nx + X;
            if (Sdf[I] >= 0) continue;
            // Saltation hop: move a fraction of sand along wind direction.
            const TargetX = Clamp(X + Math.round(WindDirX), 1, Nx - 2);
            const TargetZ = Clamp(Z + Math.round(WindDirZ), 1, Nz - 2);
            const J = TargetZ * Nx + TargetX;
            if (J !== I && Sdf[J] < 0 && Flux[I] > 0)
            {
                const Move = Math.min(Sand2[I], Flux[I] * DtDays * 3.2 + Sand2[I] * 0.12);
                Sand[I] -= Move;
                Sand[J] += Move * 0.94;
            }
            // Slipface avalanche in the windward/leeward direction (angle of repose).
            for (const [Dx, Dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
            {
                const K = I + Dz * Nx + Dx;
                if (Sdf[K] >= 0) continue;
                const Dh = (H[I] + Sand[I]) - (H[K] + Sand[K]);
                const Dist = Dx ? SX : SZ;
                const Tan = Dh / Dist;
                if (Tan > Slip && Sand[I] > 0.01)
                {
                    const Move = Math.min(Sand[I] * 0.22, (Tan - Slip) * Dist * 0.16);
                    Sand[I] -= Move;
                    Sand[K] += Move;
                }
            }
        }
    }
    // Wind polishes exposed sand-free bedrock (deflation) & packs sand sheets.
    for (let I = 0; I < Nx * Nz; ++I)
    {
        if (Sdf[I] >= 0) { Sand[I] = 0; continue; }
        if (Sand[I] > 2.2) Sand[I] = 2.2;
    }
}

// CPU adaptation of TerrainWorldEditor/Engine/Simulation/ErosionShaders5079.js
// (wind shelter, excess shear, saturation lag and Exner balance). The editor's
// StepWind caps loose cover at 2.2 m. Keep the full erg mobile in this pass.
// Sweep +X, interpolating the upwind row along each seeded wind direction.
export function shapeErg(state, angle, speed, passes) {
 const {nx:w, nz:rows, h:bed, sand, stepX:dx}=state;
 const surface=new Float32Array(sand.length),flux=new Float32Array(rows),wake=new Float32Array(rows);
 const slip=Math.tan(state.params.slipfaceDeg*DEG)*dx;
 for(let pass=0;pass<passes;pass++){
  const theta=Math.min(Math.PI/4,angle+.14*Math.sin(pass*.47)),az=Math.tan(theta),distance=dx/Math.cos(theta);
  const power=speed/8*(1+.16*Math.cos(pass*1.17));
  const response=1-Math.exp(-1.35*distance/Mix(8,30,Math.min(1,power/1.4)));
  for(let i=0;i<sand.length;i++)surface[i]=bed[i]+sand[i];
  flux.fill(0);wake.fill(-1e4);
  for(let x=1;x<w-1;x++){
   // Increasing row order leaves row z+1 available from the previous column.
   for(let z=1,i=w+x;z<rows-1;z++,i+=w){
    const here=surface[i];
    const up=Mix(surface[i-1],surface[i-1+w],az),down=Mix(surface[i+1],surface[i+1-w],az);
    const slope=(down-up)/(2*distance);
    const horizon=Mix(wake[z],wake[z+1],az)-distance*.21;
    wake[z]=Math.max(here,horizon);
    const exposed=1-Smoothstep(0,1.7,horizon-here);
    const shear=power*exposed*Clamp(1+1.45*slope,.22,1.36);
    const threshold=.24*Clamp(1+.45*slope,.55,1.75);
    const excess=Clamp((shear*shear-threshold*threshold)/(1-threshold*threshold),0,1.75);
    const gate=Math.min(1.35,excess*2.4);
    const capacity=Smoothstep(-.14,.32,slope)*Math.min(sand[i],.4)*gate*power*power*2.6;
    const incoming=Mix(flux[z],flux[z+1],az);
    const outgoing=Math.min(incoming+sand[i]*.16,Mix(incoming,capacity,response));
    sand[i]+=incoming-outgoing;flux[z]=outgoing;
   }
  }
  // Relax oversteep lee slopes along both grid axes, alternating sweep direction.
  for(let sweep=0;sweep<2;sweep++){
   const sign=sweep?-1:1;
   for(let j=w+1;j<sand.length-w-1;j++){
    const i=sweep?sand.length-1-j:j;
    if(i%w===0||i%w===w-1)continue;
    for(let stride=1;stride<=w;stride+=w-1){
     const k=i+sign*stride,d=bed[i]+sand[i]-bed[k]-sand[k];
     if(d>slip){const move=Math.min(sand[i],.46*(d-slip));sand[i]-=move;sand[k]+=move}
    }
   }
  }
 }
}
