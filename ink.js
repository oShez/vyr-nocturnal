// Draws the film on the graphics chip. Three things happen here:
// 1. in-between views: every part of the cloth is slid along its own path between two pictures (the paths come from render/flow.py)
// 2. ink: the picture breaks into halftone dots that stream off the cloth and land again
// 3. the blue order screen rises as a halftone that swells until it is solid
// Returns null where WebGL 2 is missing. The film then shows plain pictures.
function Ink(canvas, FILM) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl || gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 3) return null;
  const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D A, B, F; uniform vec2 R, span; uniform vec4 box, grid, cropA, cropB; uniform ivec2 cell; uniform vec3 touch;
uniform float blend, amt, scat, T, pitch, U, flip, rise;
float h(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
vec2 path(int c, vec2 uv) { if (c < 0) return vec2(0); vec2 k = vec2(c % int(grid.x), c / int(grid.x)), q = (k + clamp(uv, .5 / grid.zw, 1. - .5 / grid.zw)) / grid.xy; q.x *= .5; return (vec2(textureLod(F, q, 0.).r, textureLod(F, q + vec2(.5, 0), 0.).r) * 255. - 128.) / 127. * span; }
vec4 look(sampler2D s, vec4 k, vec2 uv, float lod) { uv = (uv - k.xy) / k.zw; return uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1. ? vec4(0) : textureLod(s, uv, lod); }
vec4 film(vec2 px, float lod) { vec2 uv = (px - box.xy) / box.zw; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return vec4(0);
  if (blend <= 0.) return look(A, cropA, uv, lod); vec2 d = path(cell.x, uv) + path(cell.y, uv); return mix(look(A, cropA, uv - d * blend, lod), look(B, cropB, uv + d * (1. - blend), lod), blend); }
float sweep(vec2 px) { vec2 u = (px - box.xy - box.zw * .5) / U; float a = amt <= 0. ? 0. : clamp((amt * 2.3 - (.62 + u.x * .55 - u.y * .75 + (n(u * 4. + 9.) - .5) * .4)) / .5, 0., 1.);
  return touch.z < .01 ? a : max(a, touch.z * smoothstep(1., .1, distance(px, touch.xy) / (U * (.2 + .16 * n(px / U * 7. + T * .3))))); }   // 0 = cloth, 1 = ink. A diagonal front with a torn edge, and a patch under the finger or the mouse
`;
  const make = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, COMMON + s); gl.compileShader(o); gl.attachShader(p, o) } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error([gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map(o => gl.getShaderInfoLog(o))].join('\n')); const at = {}; return { p, u: k => k in at ? at[k] : at[k] = gl.getUniformLocation(p, k) } };
  let cloth, dots, blue, quad, grid, count = 0, flow, wide = 0, tall = 0, step = 0; const pics = new Map();
  const texture = im => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t };
  const pic = im => { let t = pics.get(im); if (t) { pics.delete(im); pics.set(im, t); return t } t = texture(im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); pics.set(im, t); for (const [k, v] of pics) if (pics.size > 5) { gl.deleteTexture(v); pics.delete(k) } return t };
  const buffer = a => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return b };
  function start() {
    const full = `in vec2 p; out vec2 v; void main() { v = vec2(p.x * .5 + .5, .5 - p.y * .5) * R; gl_Position = vec4(p, 0, 1); }`;
    cloth = make(full, `in vec2 v; out vec4 o; void main() { o = film(v, 0.) * (1. - smoothstep(.2, .7, sweep(v))); }`);
    dots = make(`in vec2 p; flat out vec4 col; flat out float rad;
void main() {
  float a = sweep(p); vec4 c = a > 0. ? film(p, 2.) : vec4(0); gl_Position = vec4(2, 2, 0, 1); gl_PointSize = 1.; col = vec4(0); rad = 0.; if (c.a < .04) return;
  float s = scat * smoothstep(.25, 1., a), far = 0.; if (gl_InstanceID > 0) { far = smoothstep(1. - s * .32, 1.2 - s * .3, h(p + 3.7)) * (.3 + .7 * h(p + 1.3)); if (far < .03) return; }      // the second time round, only the dots that fly
  float L = max(dot(c.rgb, vec3(.3, .45, .25)), c.b * .62), red = smoothstep(.03, .12, c.r - max(c.g, c.b) * 1.25), tone = clamp(pow(L, .85) * 1.7 + .035, 0., 1.);
  tone = max(mix(tone, clamp(1.12 - pow(L, .6) * 2., .05, .9), flip), red * .6) * c.a;
  vec2 u = (p - box.xy) / U;
  float th = 6.2832 * (n(u * 1.6 + vec2(T * .05, 2.)) * 1.1 + .16 * n(u * 5. + vec2(4., T * .08))) - 2.3;      // neighbours ride the same current
  vec2 d = vec2(cos(th), sin(th) * .8 - .2) * U * (far * .8 + .016 * s);
  vec2 m = p + d - touch.xy; float mr = U * .16; d += normalize(m + .01) * mr * .55 * touch.z * amt * exp(-dot(m, m) / (mr * mr));      // they part round a finger or the mouse
  rad = pitch * .73 * sqrt(tone) * smoothstep(0., .5, a) * (1. - .5 * far * (1. - .9 * pow(h(p + 5.9), 5.)));
  vec3 k = mix(mix(vec3(.10, .21, .52), vec3(.302, .502, .878), smoothstep(.05, .5, tone)), vec3(.72, .81, .97), smoothstep(.8, 1.1, tone));
  k = mix(k, vec3(.027, .043, .09), flip); col = vec4(mix(k, vec3(.80, .05, .10), red), smoothstep(0., .3, a) * (gl_InstanceID > 0 ? smoothstep(.06, .3, far) * .85 : 1.));
  vec2 q = (p + d) / R; gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0, 1); gl_PointSize = rad * 2. + 2.;
}`, `flat in vec4 col; flat in float rad; out vec4 o; void main() { float a = clamp(rad + .5 - length(gl_PointCoord - .5) * (rad * 2. + 2.), 0., 1.) * col.a; o = vec4(col.rgb * a, a); }`);
    blue = make(full, `in vec2 v; out vec4 o; void main() {
  float g = pitch * 2.1; mat2 m = mat2(.927, .375, -.375, .927); vec2 q = m * v / g, c = (floor(q) + .5), w = c * g * m, u = w / R;     // dots on a 22 degree screen, the angle used for cyan
  float k = (rise * 1.9 - (1. - u.y) - .16 * u.x - .1 * n(w / R.x * 4.)) / .62, r = clamp(k, 0., 1.) * .78, a = clamp((r - length(q - c)) * g + .5, 0., 1.);
  for (int i = 0; i < 4; i++) { vec2 e = c + vec2(i < 2 ? (i < 1 ? 1. : -1.) : 0., i < 2 ? 0. : (i < 3 ? 1. : -1.)); a = max(a, clamp((r - length(q - e)) * g + .5, 0., 1.)); }
  o = vec4(.30196, .50196, .87843, 1) * a; }`);
    quad = buffer([-1, -1, 1, -1, -1, 1, 1, 1]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enableVertexAttribArray(0); pics.clear(); flow = null; wide = 0;
  }
  function screen(W, H, P) {                                                     // the halftone screen: a grid of dots turned 22 degrees
    const a = [], c = Math.cos(.384), s = Math.sin(.384), m = Math.ceil(Math.hypot(W, H) / P / 2);
    for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) { const x = W / 2 + (i * c - j * s) * P, y = H / 2 + (i * s + j * c) * P; if (x > 0 && y > 0 && x < W && y < H) a.push(x, y) }
    if (grid) gl.deleteBuffer(grid); grid = buffer(a); count = a.length / 2; wide = W; tall = H; step = P;
  }
  let lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true }); canvas.addEventListener('webglcontextrestored', () => { start(); lost = false; api.onback?.() });
  start();
  const api = {
    flowFrom(im, kind) { if (!lost) { if (flow) gl.deleteTexture(flow.t); flow = { t: texture(im), ...FILM[kind] } } },
    hasFlow: () => !!flow,
    warm(im) { if (im && !lost && !pics.has(im)) pic(im) },                      // hands over the next picture before it is needed
    draw(s) {                                                                    // s: pictures a and b, blend, cell (path numbers), box, amt, scat, rise, flip, U, pitch, T, touch
      if (lost) return; const W = canvas.width, H = canvas.height; gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const a = s.a && pic(s.a), b = s.b && flow ? pic(s.b) : a;
      const run = (g, buf, mode, n, times = 1) => { gl.useProgram(g.p); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        [['A', a], ['B', b], ['F', flow?.t]].forEach(([k, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t || null); gl.uniform1i(g.u(k), i) });
        gl.uniform2f(g.u('R'), W, H); gl.uniform4f(g.u('box'), ...s.box); if (s.a) { gl.uniform4f(g.u('cropA'), ...s.a.box); gl.uniform4f(g.u('cropB'), ...(s.b || s.a).box) } gl.uniform3f(g.u('touch'), ...s.touch); gl.uniform2i(g.u('cell'), ...s.cell);
        if (flow) { gl.uniform2f(g.u('span'), ...flow.span); gl.uniform4f(g.u('grid'), ...flow.grid) }
        for (const k of ['amt', 'scat', 'T', 'pitch', 'U', 'flip', 'rise']) gl.uniform1f(g.u(k), s[k]); gl.uniform1f(g.u('blend'), b === a ? 0 : s.blend);
        gl.drawArraysInstanced(mode, 0, n, times) };
      if (s.rise > 0) run(blue, quad, gl.TRIANGLE_STRIP, 4);
      if (!a) return;
      if (s.amt < .999) run(cloth, quad, gl.TRIANGLE_STRIP, 4);
      if (s.amt > 0 || s.touch[2] > .01) { if (wide !== W || tall !== H || step !== s.pitch) screen(W, H, s.pitch); run(dots, grid, gl.POINTS, count, s.scat > .02 ? 2 : 1) }
    },
  };
  return api;
}
