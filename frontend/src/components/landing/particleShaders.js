/**
 * VALMEDLS — Elastic Jelly Volumetric Stardust Shaders
 * - 16,000 larger, crisper normal-lit stardust particles (Royal Electric Blue + Warm Gold + Starlight White)
 * - Elastic spring-jelly cursor interaction: gentle outward magnifying-lens swell + spring ripple wobble + strong cursor-follow sway
 * - 7,200 larger outer-shell 3D white stars (strictly OUTSIDE central sphere) with matching elastic jelly ripple & enlargement
 */

export const PARTICLE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uIntro;
  uniform float uIntroPulse;
  uniform float uPixelRatio;
  uniform float uAspect;
  uniform vec2 uMouse;
  uniform vec2 uMouseVel;
  uniform float uMouseActive;
  uniform float uJellyEnergy;
  uniform vec4 uClicks[6];
  uniform float uReducedMotion;

  attribute vec3 aPos1;
  attribute vec3 aPos2;
  attribute vec3 aPos3;
  attribute vec3 aPos4;

  attribute vec3 aCol0;
  attribute vec3 aCol1;
  attribute vec3 aCol2;
  attribute vec3 aCol3;
  attribute vec3 aCol4;

  attribute vec3 aNebulaPos;
  attribute float aSeed;
  attribute float aSize;

  varying vec3 vColor;
  varying float vAlpha;

  float easeInCubic(float t) {
    return t * t * t;
  }

  float easeOutCubic(float t) {
    return 1.0 - pow(1.0 - t, 3.0);
  }

  vec3 rotY(vec3 v, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z);
  }

  void getStageData(int idx, out vec3 p, out vec3 c) {
    if (idx == 0) {
      p = position;
      c = aCol0;
    } else if (idx == 1) {
      p = aPos1;
      c = aCol1;
    } else if (idx == 2) {
      p = aPos2;
      c = aCol2;
    } else if (idx == 3) {
      p = aPos3;
      c = aCol3;
    } else {
      p = aPos4;
      c = aCol4;
    }
  }

  void main() {
    float p = clamp(uProgress, 0.0, 4.0);
    int stageIdx = int(floor(min(p, 3.9999)));
    float f = p - float(stageIdx);

    vec3 pA; vec3 cA;
    vec3 pB; vec3 cB;
    getStageData(stageIdx, pA, cA);
    getStageData(min(stageIdx + 1, 4), pB, cB);

    vec3 pos;
    vec3 col;
    float scatterAmt = 0.0;
    float motionMul = mix(1.0, 0.0, uReducedMotion);

    // Seamless Cosmic Nebula Shatter & Re-assembly (extended stage plateau so sculptures stay locked on each stage):
    if (f < 0.5) {
      float outNorm = clamp((f - 0.14) / 0.36, 0.0, 1.0);
      scatterAmt = easeInCubic(outNorm);
      vec3 swirledNebula = rotY(aNebulaPos, scatterAmt * 1.35 * motionMul);
      pos = mix(pA, swirledNebula, scatterAmt);
      col = mix(cA, cB, scatterAmt * 0.45);
    } else {
      float inNorm = clamp((f - 0.50) / 0.36, 0.0, 1.0);
      float gather = easeOutCubic(inNorm);
      scatterAmt = 1.0 - gather;
      vec3 swirledNebula = rotY(aNebulaPos, -scatterAmt * 1.35 * motionMul);
      pos = mix(pB, swirledNebula, scatterAmt);
      col = mix(cB, cA, scatterAmt * 0.45);
    }

    // Shift scattering 3D particles smoothly to crisp luminous white while dispersing
    float whiteShift = smoothstep(0.05, 0.62, scatterAmt);
    col = mix(col, vec3(0.98, 0.99, 1.0), whiteShift);

    // Cinematic Opening Supernova Convergence (uIntro: 0 -> 1 on Beranda mount)
    float introDelay = aSeed * 0.24;
    float localIntro = clamp((uIntro - introDelay) / max(0.001, 1.0 - introDelay), 0.0, 1.0);
    float introEase = easeOutCubic(localIntro);
    float introDispersion = (1.0 - introEase) * motionMul;
    if (introDispersion > 0.0005) {
      float swirlAngle = introDispersion * (2.55 + aSeed * 1.45);
      vec3 originCloud = rotY(aNebulaPos * 1.38 + vec3(0.0, (aSeed - 0.5) * 1.35, 2.2), swirlAngle);
      pos = mix(pos, originCloud, introDispersion);
      col = mix(col, vec3(0.95, 1.0, 0.86), introDispersion * 0.72);
    }

    // Subtle radial calibration shock-ring sweeping outward as Stage 01 orb locks into focus
    float introRing = 0.0;
    if (uIntroPulse > 0.002 && uIntroPulse < 0.998 && uReducedMotion < 0.5) {
      float r3d = length(pos.xy);
      float waveR = uIntroPulse * 3.6;
      float band = r3d - waveR;
      float ringFade = sin(uIntroPulse * 3.14159265);
      introRing = exp(-(band * band) / 0.14) * ringFade;
      pos.z += introRing * 0.22;
      col = mix(col, vec3(0.92, 1.0, 0.72), introRing * 0.65);
    }

    // Subtle shimmering stardust micro-drift + global soft jelly breathing wobble driven by cursor energy
    float driftT = uTime * 1.05 + aSeed * 31.415;
    float auraAmp = 0.022 + scatterAmt * 0.065;
    pos.x += sin(driftT + pos.y * 1.4) * auraAmp * motionMul;
    pos.y += cos(driftT * 0.85 + pos.x * 1.4) * auraAmp * motionMul;
    pos.z += sin(driftT * 0.72 + pos.z * 1.4) * auraAmp * motionMul;

    // Whole-sculpture elastic jelly shear wobble when cursor glides across screen!
    float globalJelly = sin(pos.y * 1.8 - uTime * 7.5 + aSeed * 1.2) * uJellyEnergy * 0.14 * motionMul;
    pos.x += uMouseVel.x * (0.28 + sin(pos.y * 1.5) * 0.12) * motionMul + globalJelly;
    pos.y += uMouseVel.y * (0.28 + cos(pos.x * 1.5) * 0.12) * motionMul;

    // Project into VIEW space FIRST -> guarantees ZERO mirroring at any 3D rotation!
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    if (mvPosition.z > -0.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vColor = col;
      return;
    }
    float lensFade = smoothstep(-0.5, -1.6, mvPosition.z);

    vec4 clipPos = projectionMatrix * mvPosition;
    vec2 ndcPos = clipPos.xy / max(0.001, clipPos.w);

    // Elastic Jelly Outward Magnifying-Lens Swell + Ripple Wave + Strong Cursor-Follow Drag
    float swell = 0.0;
    float jellyPulse = 0.0;
    if (uMouseActive > 0.005 && uReducedMotion < 0.5) {
      vec2 fromCursor = ndcPos - uMouse;
      vec2 aspectVec = vec2(fromCursor.x * uAspect, fromCursor.y);
      float dist = length(aspectVec);
      float radius = 0.46;
      if (dist < radius) {
        float t = clamp(1.0 - dist / radius, 0.0, 1.0);
        float falloff = t * t * (3.0 - 2.0 * t);
        // Elastic harmonic ripple traveling outward like translucent jelly!
        float ripple = sin(dist * 20.0 - uTime * 8.5 + aSeed * 1.8) * falloff * (0.14 + uJellyEnergy * 0.42);
        float expand = (falloff * 0.42 + ripple * 0.35) * uMouseActive;
        // Stronger smooth cursor-follow wake along uMouseVel
        mvPosition.x += fromCursor.x * expand + uMouseVel.x * falloff * 1.35 * uMouseActive;
        mvPosition.y += fromCursor.y * expand + uMouseVel.y * falloff * 1.35 * uMouseActive;
        mvPosition.z += (falloff * 0.42 + ripple * 0.3) * uMouseActive;
        swell = falloff * uMouseActive;
        jellyPulse = ripple * uMouseActive;
      }
    }

    // Multi-click (up to 6 concurrent) 3D spherical volumetric burst with real Z depth (snappy burst out + slow silky float back)
    float clickBurst = 0.0;
    float clickZBoost = 0.0;
    if (uReducedMotion < 0.5) {
      for (int i = 0; i < 6; i++) {
        vec4 clk = uClicks[i];
        float cStr = clk.z;
        if (cStr > 0.002) {
          vec2 fromClick = ndcPos - clk.xy;
          vec2 clickAspectVec = vec2(fromClick.x * uAspect, fromClick.y);
          float clickDist = length(clickAspectVec);
          float clickRad = max(0.35, clk.w);
          if (clickDist < clickRad) {
            float rNorm = clickDist / clickRad;
            float invR = 1.0 - rNorm;
            float localFalloff = invR * invR * (3.0 - 2.0 * invR);
            float weight = localFalloff * cStr;

            // Outward 2D direction + spherical 3D elevation so center particles burst along +/-Z depth instead of leaving a hollow hole
            float randAng = aSeed * 6.2831853 + float(i) * 1.7;
            vec2 outDirAspect = clickDist > 0.002
              ? normalize(clickAspectVec)
              : vec2(cos(randAng), sin(randAng));
            float xySpread = 0.22 + smoothstep(0.0, 0.72, rNorm) * 0.88;
            float zSign = step(0.5, fract(aSeed * 37.17 + float(i) * 0.31)) * 2.0 - 1.0;
            float zDepth = sqrt(max(0.06, 1.0 - rNorm * rNorm * 0.78)) * zSign;
            vec3 sphereDir = normalize(vec3(outDirAspect * xySpread, zDepth * 1.18));

            // Restrained, punchy 3D spherical puff amplitude with subtle organic variation
            float amp = (0.68 + aSeed * 0.52) * weight;
            float xyAmp = 0.42 * amp;
            float zAmp = 0.82 * amp;
            mvPosition.x += (sphereDir.x / max(0.25, uAspect)) * xyAmp;
            mvPosition.y += sphereDir.y * xyAmp;
            mvPosition.z += sphereDir.z * zAmp;

            clickBurst = max(clickBurst, weight);
            clickZBoost += sphereDir.z * weight;
          }
        }
      }
    }

    gl_Position = projectionMatrix * mvPosition;

    // Larger, jewel-like 3D stardust sparks + elastic jelly & 3D spherical volumetric click burst
    float depthScale = 18.5 / max(1.4, -mvPosition.z);
    float depthContrast = clamp(1.0 + clickZBoost * 0.24, 0.76, 1.32);
    float hoverScale = (1.0 + swell * 0.72 + jellyPulse * 0.45 + clickBurst * 0.16 + introRing * 0.28) * depthContrast;
    float nebulaScale = mix(1.0, 0.76, max(scatterAmt, introDispersion * 0.65));
    float maxPx = mix(9.4, 13.8, max(swell, max(clickBurst * 0.45, introRing * 0.55))) * uPixelRatio;
    gl_PointSize = clamp(
      aSize * uPixelRatio * depthScale * hoverScale * nebulaScale,
      2.4 * uPixelRatio,
      maxPx
    );

    vec3 pulsedCol = mix(col, vec3(0.98, 0.99, 1.0), max(clickBurst * 0.58, introRing * 0.38));
    float depthLight = clamp(1.0 + clickZBoost * 0.18, 0.82, 1.2);
    vColor = min(pulsedCol * depthLight * (1.28 + swell * 0.14 + clickBurst * 0.1 + introRing * 0.18), vec3(1.0));

    // Subtle sparkle twinkle per particle
    float sparkle = 0.78 + 0.22 * sin(uTime * (2.0 + aSeed * 2.5) + aSeed * 62.83);
    float nebulaVisibility = mix(1.0, 0.56 + 0.4 * step(0.4, aSeed), smoothstep(0.25, 0.95, scatterAmt));
    float introFade = mix(1.0, smoothstep(0.0, 0.22, uIntro), motionMul);
    float depthFade = smoothstep(26.0, 2.2, -mvPosition.z);
    vAlpha = clamp(depthFade * sparkle * nebulaVisibility * lensFade * introFade * (1.1 + swell * 0.12 + clickBurst * 0.12 + introRing * 0.18), 0.0, 1.0);
  }
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Crisp luminous orb core + smooth radiant halo
    float radial = clamp(1.0 - d * 2.0, 0.0, 1.0);
    float darkCore = smoothstep(0.5, 0.14, d);
    float darkGlow = pow(radial, 1.35);
    float shape = mix(darkGlow, darkCore, 0.58);

    vec3 finalCol = min(vColor + vec3(0.22) * pow(radial, 2.1), vec3(1.0));
    gl_FragColor = vec4(finalCol, shape * vAlpha);
  }
`;

/**
 * Larger 3D Outer Background Starfield (Strictly OUTSIDE the central 3D sphere!)
 * - 7,200 larger crisp white stars in outer shell (r = 5.6..34.0)
 * - Matching elastic jelly outward magnifying-lens swell + ripple wobble + cursor-follow sway
 */
export const STAR_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntro;
  uniform float uPixelRatio;
  uniform float uAspect;
  uniform vec2 uMouse;
  uniform vec2 uMouseVel;
  uniform float uMouseActive;
  uniform float uJellyEnergy;
  uniform vec4 uClicks[6];
  uniform float uReducedMotion;

  attribute float aSeed;
  attribute float aStarSize;
  attribute vec3 aDrift;

  varying float vAlpha;

  void main() {
    float motionMul = mix(1.0, 0.0, uReducedMotion);

    vec3 driftedPos = position;
    float starIntroEase = 1.0 - pow(1.0 - clamp(uIntro, 0.0, 1.0), 3.0);

    // Select a sparse handful (~1.4% of 7,200 stars, ~12-20 visible on screen) that wander noticeably livelier & more randomly in 3D
    float fastSelector = fract(aSeed * 73.13 + aDrift.x * 11.7);
    float isFastStar = step(0.986, fastSelector);
    float fastTier = isFastStar * (0.68 + fract(aSeed * 19.41) * 0.44);

    // Base ambient dual-harmonic organic drift for regular background stars
    float baseSpeedX = 0.11 + aDrift.x * 0.17;
    float baseSpeedY = 0.09 + aDrift.y * 0.16;
    float baseSpeedZ = 0.08 + aDrift.z * 0.15;
    float baseAmp = 0.28 + aSeed * 0.36;
    driftedPos.x += (sin(uTime * baseSpeedX + aSeed * 31.41) + 0.45 * cos(uTime * (baseSpeedX * 1.73) + aDrift.z * 23.1)) * baseAmp * motionMul;
    driftedPos.y += (cos(uTime * baseSpeedY + aSeed * 19.73) + 0.45 * sin(uTime * (baseSpeedY * 1.61) + aDrift.x * 29.3)) * baseAmp * motionMul;
    driftedPos.z += (sin(uTime * baseSpeedZ + aSeed * 43.17) + 0.45 * cos(uTime * (baseSpeedZ * 1.49) + aDrift.y * 17.9)) * baseAmp * motionMul;

    // Lively, erratic 3D wandering for the sparse (~1.4%) subset — smooth non-repeating 3-harmonic Lissajous curves without frantic jitter
    if (isFastStar > 0.5) {
      float f1 = (0.36 + aDrift.x * 0.28) * fastTier;
      float f2 = (0.48 + aDrift.y * 0.32) * fastTier;
      float f3 = (0.31 + aDrift.z * 0.25) * fastTier;
      float ph1 = aSeed * 53.7 + aDrift.x * 19.1;
      float ph2 = aSeed * 89.3 + aDrift.y * 27.4;
      float ph3 = aSeed * 41.9 + aDrift.z * 33.8;
      float chaosAmp = (0.95 + aSeed * 0.85) * motionMul;

      driftedPos.x += (sin(uTime * f1 + ph1) * 0.56 + cos(uTime * (f2 * 1.23) - ph2) * 0.42 + sin(uTime * (f3 * 1.71) + ph3) * 0.24) * chaosAmp;
      driftedPos.y += (cos(uTime * (f2 * 0.91) + ph2) * 0.56 + sin(uTime * (f3 * 1.39) + ph1) * 0.42 + cos(uTime * (f1 * 1.63) - ph3) * 0.24) * chaosAmp;
      driftedPos.z += (sin(uTime * (f3 * 1.07) + ph3) * 0.52 + cos(uTime * (f1 * 1.29) + ph2) * 0.38 + sin(uTime * (f2 * 1.57) - ph1) * 0.22) * chaosAmp;
    }

    driftedPos.z += (1.0 - starIntroEase) * 4.2 * motionMul;

    vec4 mvPosition = modelViewMatrix * vec4(driftedPos, 1.0);

    // Clip stars behind camera or too close to camera lens
    if (mvPosition.z > -0.9) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      return;
    }

    float distToCam = -mvPosition.z;
    vec4 clipPos = projectionMatrix * mvPosition;
    vec2 ndcPos = clipPos.xy / max(0.001, clipPos.w);

    // Elastic Jelly Outward Magnifying-Lens Swell + Ripple + Strong Cursor-Follow Sway on Outer Stars!
    float swell = 0.0;
    float jellyPulse = 0.0;
    if (uMouseActive > 0.005 && uReducedMotion < 0.5) {
      vec2 fromCursor = ndcPos - uMouse;
      vec2 aspectVec = vec2(fromCursor.x * uAspect, fromCursor.y);
      float dist = length(aspectVec);
      float radius = 0.48;
      if (dist < radius) {
        float t = clamp(1.0 - dist / radius, 0.0, 1.0);
        float falloff = t * t * (3.0 - 2.0 * t);
        float ripple = sin(dist * 18.0 - uTime * 8.0 + aSeed * 2.0) * falloff * (0.14 + uJellyEnergy * 0.4);
        float depthComp = clamp(distToCam * 0.085, 0.35, 2.2);
        mvPosition.x += fromCursor.x * (falloff + ripple * 0.35) * depthComp * uMouseActive
          + uMouseVel.x * falloff * depthComp * 0.72 * uMouseActive;
        mvPosition.y += fromCursor.y * (falloff + ripple * 0.35) * depthComp * uMouseActive
          + uMouseVel.y * falloff * depthComp * 0.72 * uMouseActive;
        mvPosition.z += (falloff + ripple * 0.3) * min(distToCam * 0.08, 1.15) * uMouseActive;
        swell = falloff * uMouseActive;
        jellyPulse = ripple * uMouseActive;
      }
    }

    // Matching multi-click (6 concurrent) 3D spherical burst across outer background stars
    float clickBurst = 0.0;
    if (uReducedMotion < 0.5) {
      for (int i = 0; i < 6; i++) {
        vec4 clk = uClicks[i];
        float cStr = clk.z;
        if (cStr > 0.002) {
          vec2 fromClick = ndcPos - clk.xy;
          vec2 clickAspectVec = vec2(fromClick.x * uAspect, fromClick.y);
          float clickDist = length(clickAspectVec);
          float clickRad = max(0.4, clk.w * 1.1);
          if (clickDist < clickRad) {
            float rNorm = clickDist / clickRad;
            float invR = 1.0 - rNorm;
            float localFalloff = invR * invR * (3.0 - 2.0 * invR);
            float weight = localFalloff * cStr;
            float depthComp = clamp(distToCam * 0.08, 0.35, 1.85);
            float randAng = aSeed * 6.2831853 + float(i) * 1.7;
            vec2 outDirAspect = clickDist > 0.002
              ? normalize(clickAspectVec)
              : vec2(cos(randAng), sin(randAng));
            float xySpread = 0.25 + smoothstep(0.0, 0.72, rNorm) * 0.85;
            float zSign = step(0.5, fract(aSeed * 29.7 + float(i) * 0.37)) * 2.0 - 1.0;
            float zDepth = sqrt(max(0.06, 1.0 - rNorm * rNorm * 0.78)) * zSign;
            vec3 sphereDir = normalize(vec3(outDirAspect * xySpread, zDepth * 1.15));
            float burstScale = (0.7 + aSeed * 0.5) * weight * depthComp;
            mvPosition.x += (sphereDir.x / max(0.25, uAspect)) * 0.32 * burstScale;
            mvPosition.y += sphereDir.y * 0.32 * burstScale;
            mvPosition.z += sphereDir.z * 0.55 * burstScale;
            clickBurst = max(clickBurst, weight);
          }
        }
      }
    }

    gl_Position = projectionMatrix * mvPosition;

    // Noticeably larger crisp outer white stars with clear 3D perspective depth + elastic jelly & 3D spherical click burst
    float updatedDist = max(1.2, -mvPosition.z);
    float perspectiveSize = (aStarSize * 76.0) / pow(updatedDist, 1.02);
    float hoverScale = 1.0 + swell * 1.15 + jellyPulse * 0.45 + clickBurst * 0.2;
    float maxStarPx = mix(14.0, 20.0, max(swell, clickBurst * 0.35)) * uPixelRatio;
    gl_PointSize = clamp(perspectiveSize * uPixelRatio * hoverScale, 3.0 * uPixelRatio, maxStarPx);

    float depthNorm = clamp(1.0 - (updatedDist - 1.4) / 36.0, 0.0, 1.0);
    // Expressive bright-dim twinkle that never fully vanishes (0.34 -> 1.0)
    float twinkleWave = 0.5 + 0.5 * sin(uTime * (0.95 + aSeed * 1.55) + aSeed * 62.831);
    float twinkle = 0.34 + 0.66 * twinkleWave;

    float nearBoost = mix(0.45, 1.0, depthNorm);
    float nearClipFade = smoothstep(0.9, 2.6, updatedDist);
    float starIntroAlpha = mix(1.0, smoothstep(0.0, 0.45, uIntro), motionMul);
    float fastSparkle = isFastStar * 0.08;
    vAlpha = clamp((nearBoost * twinkle * nearClipFade + swell * 0.28 + clickBurst * 0.14 + fastSparkle) * starIntroAlpha, 0.0, 1.0);
  }
`;

export const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Crisp luminous white outer star with soft halo
    float radial = clamp(1.0 - d * 2.0, 0.0, 1.0);
    float core = smoothstep(0.5, 0.14, d);
    float glow = pow(radial, 1.35);
    float shape = mix(glow, core, 0.62);
    gl_FragColor = vec4(0.98, 0.99, 1.0, shape * vAlpha);
  }
`;
