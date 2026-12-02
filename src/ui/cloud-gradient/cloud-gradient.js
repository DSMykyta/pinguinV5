/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CLOUD GRADIENT                                                      ║
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Анімована WebGL-хмара одного семантичного кольору.                      ║
 * ║ ЗАЛЕЖНОСТІ: WebGL 1, DOM observers, системна тема через CSS --pg-* tokens.        ║
 * ║ ПУБЛІЧНИЙ API: createCloudGradient({ tone, background, cycle }) -> { element, mount, destroy }.║
 * ║ ПРИНЦИП: Незалежний renderer; не залежить від форми або Dialog.            ║
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

const TONES = new Set(['main', 'secondary', 'tertiary']);
const VERTEX = [
  'attribute vec2 position;',
  'void main(){gl_Position=vec4(position,0.0,1.0);}',
].join('\n');

// Verified Suno sine/cosine frequencies, moving hotspot and vignette.
// Pinguin supplies one semantic tone instead of Suno's three-color palette.
const FRAGMENT = [
  'precision highp float;',
  'uniform float time;',
  'uniform vec2 resolution;',
  'uniform vec3 backgroundColor;',
  'uniform vec3 glowColor;',
  'uniform float intensity;',
  'void main(){',
  ' vec2 uv=gl_FragCoord.xy/resolution;',
  ' vec2 p=(uv-0.5)*2.0;',
  ' float a=sin(p.x+time*0.8)*cos(p.y*0.75+time*0.6);',
  ' float b=sin(p.x*1.5-time*0.5)*cos(p.y*1.25-time*0.7);',
  ' float thermal=((a+b*1.15)/2.15)*0.5+0.5;',
  ' float hotspot=1.0-smoothstep(0.5,0.9,length(uv-0.5));',
  ' float detail=sin(p.x*1.5+time*0.3)*cos(p.y*1.5-time*0.4);',
  ' thermal*=hotspot*(detail*0.3+0.7);',
  ' float vignette=smoothstep(0.3,1.0,length(p));',
  ' float opacity=clamp(thermal*0.76*intensity*(1.0-vignette),0.0,1.0);',
  ' vec3 color=mix(backgroundColor,glowColor,opacity);',
  ' float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))',
  ' +time*0.1)*43758.5453);',
  ' color+=vec3((grain-0.5)*0.012*(1.0-vignette));',
  ' gl_FragColor=vec4(color,1.0);',
  '}',
].join('\n');

function parseHex(value) {
  const match = /^#([0-9a-f]{6})$/i.exec(String(value).trim());
  if (!match) return null;
  return [0, 2, 4].map(i => parseInt(match[1].slice(i, i + 2), 16) / 255);
}

function makeShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('WebGL shader allocation failed');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  const message = gl.getShaderInfoLog(shader);
  gl.deleteShader(shader);
  throw new Error('WebGL compilation failed: ' + message);
}

function createRenderer(canvas) {
  let gl;
  try {
    gl = canvas.getContext('webgl', {
      alpha: false, antialias: false, depth: false, stencil: false,
      preserveDrawingBuffer: false, powerPreference: 'low-power',
    });
  } catch { return null; }
  if (!gl) return null;
  let vertex = null, fragment = null, program = null, buffer = null;
  try {
    vertex = makeShader(gl, gl.VERTEX_SHADER, VERTEX);
    fragment = makeShader(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    program = gl.createProgram();
    if (!program) throw new Error('WebGL program allocation failed');
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);
    buffer = gl.createBuffer();
    if (!buffer) throw new Error('WebGL buffer allocation failed');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const location = gl.getAttribLocation(program, 'position');
    if (location < 0) throw new Error('WebGL position attribute unavailable');
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    const time = gl.getUniformLocation(program, 'time');
    const resolution = gl.getUniformLocation(program, 'resolution');
    const background = gl.getUniformLocation(program, 'backgroundColor');
    const glow = gl.getUniformLocation(program, 'glowColor');
    const intensity = gl.getUniformLocation(program, 'intensity');
    if ([time, resolution, background, glow, intensity].some(value => value === null)) {
      throw new Error('WebGL uniform unavailable');
    }
    return {
      paint(width, height, seconds, baseRgb, glowRgb, strength) {
        gl.viewport(0, 0, width, height);
        gl.useProgram(program);
        gl.uniform1f(time, seconds);
        gl.uniform2f(resolution, width, height);
        gl.uniform3fv(background, baseRgb);
        gl.uniform3fv(glow, glowRgb);
        gl.uniform1f(intensity, strength);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      destroy() {
        if (gl.isContextLost()) return;
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
      },
    };
  } catch (error) {
    if (!gl.isContextLost()) console.warn('CloudGradient: CSS fallback', error);
    if (buffer) gl.deleteBuffer(buffer);
    if (program) gl.deleteProgram(program);
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }
}

export function createCloudGradient({ tone = 'tertiary', background = 'page', cycle = false } = {}) {
  if (!TONES.has(tone)) throw new RangeError('Unknown CloudGradient tone');
  if (!['page', 'brand', 'surface'].includes(background)) throw new RangeError('Unknown CloudGradient background');
  if (typeof cycle !== 'boolean') throw new TypeError('CloudGradient cycle must be boolean');
  const backgroundToken = background === 'brand' ? '--pg-color-gradient-base' : background === 'surface' ? '--pg-color-surface' : '--pg-color-page';
  const element = document.createElement('div');
  element.className = 'pg-cloud-gradient';
  element.setAttribute('aria-hidden', 'true');
  element.dataset.pgRenderer = 'fallback';
  element.dataset.pgMotion = 'paused';
  element.style.setProperty('--pg-cloud-gradient-glow',
    'var(--pg-tone-' + tone + '-base)');
  element.style.setProperty('--pg-cloud-gradient-base', 'var(' + backgroundToken + ')');
  const canvas = document.createElement('canvas');
  canvas.className = 'pg-cloud-gradient__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  element.append(canvas);

  const controller = new AbortController();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let renderer = null;
  let resizeObserver = null, visibilityObserver = null, themeObserver = null;
  let mounted = false, destroyed = false, visible = true;
  let frame = 0, previousTime = null, elapsed = 0;
  let baseRgb = null, glow = null;
  let cycleTime = 0, strength = 1;

  function readTheme() {
    const styles = getComputedStyle(element);
    baseRgb = parseHex(styles.getPropertyValue(backgroundToken));
    glow = parseHex(styles.getPropertyValue('--pg-tone-' + tone + '-base'));
  }

  function paint() {
    if (!renderer || !baseRgb || !glow) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.round(element.clientWidth * dpr));
    const height = Math.max(1, Math.round(element.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    renderer.paint(width, height, elapsed, baseRgb, glow, strength);
  }

  function shouldRun() {
    return mounted && !!renderer && visible && !document.hidden &&
      !reduced.matches && element.isConnected;
  }

  function tick(now) {
    frame = 0;
    if (!shouldRun()) { syncMotion(); return; }
    if (previousTime !== null) {
      const dt = Math.min(64, now - previousTime) / 1000;
      if (cycle) {
        cycleTime += dt;
        // The same shader time advances continuously, with no phase reset.
        const wave = (1 - Math.cos(cycleTime * Math.PI * 2 / 14)) / 2;
        const speed = 1 + 3.5 * wave * wave;
        strength = 1 + .25 * Math.sin(cycleTime * Math.PI * 2 / 11);
        elapsed += dt * speed;
      } else elapsed += dt;
    }
    previousTime = now;
    paint();
    frame = window.requestAnimationFrame(tick);
  }

  function syncMotion() {
    const active = shouldRun();
    element.dataset.pgMotion = active ? 'running' : 'paused';
    if (active && !frame) frame = window.requestAnimationFrame(tick);
    if (!active) {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      previousTime = null;
      paint();
    }
  }

  function rebuildRenderer() {
    renderer?.destroy();
    renderer = createRenderer(canvas);
    element.dataset.pgRenderer = renderer ? 'webgl' : 'fallback';
    readTheme();
    paint();
    syncMotion();
  }

  function mount() {
    if (destroyed) throw new Error('Destroyed CloudGradient cannot mount');
    if (mounted) return;
    if (!element.isConnected) throw new Error('Mount CloudGradient after insertion');
    mounted = true;
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      renderer = null;
      element.dataset.pgRenderer = 'fallback';
      syncMotion();
    }, { signal: controller.signal });
    canvas.addEventListener('webglcontextrestored', rebuildRenderer,
      { signal: controller.signal });
    reduced.addEventListener('change', syncMotion, { signal: controller.signal });
    document.addEventListener('visibilitychange', syncMotion,
      { signal: controller.signal });
    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(paint);
      resizeObserver.observe(element);
    } else window.addEventListener('resize', paint, { signal: controller.signal });
    if (typeof IntersectionObserver === 'function') {
      visibilityObserver = new IntersectionObserver(entries => {
        visible = Boolean(entries[entries.length - 1]?.isIntersecting);
        syncMotion();
      });
      visibilityObserver.observe(element);
    }
    if (typeof MutationObserver === 'function') {
      themeObserver = new MutationObserver(() => { readTheme(); paint(); });
      themeObserver.observe(document.documentElement, {
        attributes: true, attributeFilter: ['data-theme'],
      });
    }
    rebuildRenderer();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    mounted = false;
    syncMotion();
    resizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    themeObserver?.disconnect();
    controller.abort();
    renderer?.destroy();
    renderer = null;
    element.remove();
  }

  return Object.freeze({ element, mount, destroy });
}
