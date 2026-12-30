import { lookAt, multiply, normalize, orthographic, scale, type Mat4, type Vec3 } from "./math";
import { STRIDE } from "./sculpt";

const MAX_LIGHTS = 8;
const SHADOW_SIZE = 2048;
const SPRITE_STRIDE = 10;

const LIFT = `
uniform float uRise;
// Pieces with a delay start hidden inside the slab and spring up into place.
vec3 lift(vec3 p, float delay) {
  if (delay <= 0.) return p;
  float t = clamp((uRise - delay) / .42, 0., 1.) - 1.;
  float eased = t * t * (2.4 * t + 1.4) + 1.;
  return p - vec3(0., (1. - eased) * .85, 0.);
}`;

const SOLID_VERTEX = `#version 300 es
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 aColor;
layout(location=3) in vec3 aFinish;
uniform mat4 uModel, uCamera, uShadowCamera;
out vec3 vPosition, vNormal, vColor;
out vec2 vFinish;
out vec4 vShadow;
${LIFT}
void main() {
  vec4 world = uModel * vec4(lift(aPosition, aFinish.z), 1.);
  vPosition = world.xyz;
  vNormal = transpose(inverse(mat3(uModel))) * aNormal;
  vColor = aColor;
  vFinish = aFinish.xy;
  vShadow = uShadowCamera * (world + vec4(normalize(vNormal) * .025, 0.));
  gl_Position = uCamera * world;
}`;

const SOLID_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPosition, vNormal, vColor;
in vec2 vFinish;
in vec4 vShadow;
uniform vec3 uEye, uSun, uSunColor, uSky, uGround;
uniform vec4 uFlash, uLightPosition[${MAX_LIGHTS}];
uniform vec3 uLightColor[${MAX_LIGHTS}];
uniform int uLightCount;
uniform float uRim;
uniform sampler2DShadow uShadow;
out vec4 color;

float shadow() {
  vec3 p = vShadow.xyz / vShadow.w * .5 + .5;
  if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) return 1.;
  float sum = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    sum += texture(uShadow, vec3(p.xy + vec2(x, y) * ${(1.2 / SHADOW_SIZE).toFixed(7)}, p.z - .0012));
  }
  return sum / 9.;
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 view = normalize(uEye - vPosition);
  float gloss = vFinish.y;
  float power = mix(10., 110., gloss);
  float lit = max(dot(n, uSun), 0.) * shadow();
  vec3 light = mix(uGround, uSky, n.y * .5 + .5) + uSunColor * lit;
  vec3 shine = uSunColor * pow(max(dot(n, normalize(uSun + view)), 0.), power) * lit;
  for (int i = 0; i < uLightCount; i++) {
    vec3 to = uLightPosition[i].xyz - vPosition;
    float far = length(to);
    float reach = clamp(1. - pow(far / uLightPosition[i].w, 2.), 0., 1.);
    to /= far;
    vec3 glow = uLightColor[i] * reach * reach;
    light += glow * max(dot(n, to) * .8 + .2, 0.);
    shine += glow * pow(max(dot(n, normalize(to + view)), 0.), power);
  }
  // A cool edge light separates characters from the stone behind them.
  float edge = pow(1. - max(dot(n, view), 0.), 3.) * uRim;
  vec3 c = vColor * light + shine * gloss * 1.3 + vColor * vFinish.x * 2.6 + uSky * edge * 1.6;
  c = mix(c, uFlash.rgb, uFlash.a);
  c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.);
  color = vec4(pow(c, vec3(1. / 2.2)), 1.);
}`;

const SHADOW_VERTEX = `#version 300 es
layout(location=0) in vec3 aPosition;
layout(location=3) in vec3 aFinish;
uniform mat4 uModel, uCamera;
${LIFT}
void main() { gl_Position = uCamera * uModel * vec4(lift(aPosition, aFinish.z), 1.); }`;

const SHADOW_FRAGMENT = `#version 300 es
precision mediump float;
void main() {}`;

const SPRITE_VERTEX = `#version 300 es
layout(location=0) in vec3 aPosition;
layout(location=1) in vec2 aCorner;
layout(location=2) in vec4 aColor;
layout(location=3) in float aSoft;
uniform mat4 uCamera;
out vec2 vCorner;
out vec4 vColor;
out float vSoft;
void main() {
  vCorner = aCorner;
  vColor = aColor;
  vSoft = aSoft;
  gl_Position = uCamera * vec4(aPosition, 1.);
}`;

const SPRITE_FRAGMENT = `#version 300 es
precision mediump float;
in vec2 vCorner;
in vec4 vColor;
in float vSoft;
out vec4 color;
void main() {
  float fall = max(1. - length(vCorner), 0.);
  color = vColor * mix(1., fall * fall, vSoft);
}`;

export interface Mesh {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  count: number;
}

/** A mesh with a pose. Children move with their parent. */
export interface Node {
  mesh: Mesh | null;
  position: Vec3;
  rotation: Vec3;
  size: Vec3;
  visible: boolean;
  children: Node[];
}

export function node(mesh: Mesh | null, position: Vec3 = [0, 0, 0], ...children: Node[]): Node {
  return { mesh, position, rotation: [0, 0, 0], size: [1, 1, 1], visible: true, children };
}

export interface Solid {
  mesh: Mesh;
  matrix: Mat4;
  /** Color and strength of a hit flash. */
  flash: [number, number, number, number];
  rim: number;
}

export interface Light {
  at: Vec3;
  color: Vec3;
  reach: number;
}

export interface Mood {
  sun: Vec3;
  sky: Vec3;
  ground: Vec3;
}

export interface Frame {
  camera: Mat4;
  eye: Vec3;
  solids: Solid[];
  sprites: Sprites;
  lights: Light[];
  mood: Mood;
  /** Seconds since the floor appeared. */
  rise: number;
}

export const SUN: Vec3 = normalize([-0.55, 1, 0.3]);

/** Glows, sparks and floor markings, rebuilt every frame. */
export class Sprites {
  data = new Float32Array(SPRITE_STRIDE * 6 * 256);
  length = 0;
  right: Vec3 = [1, 0, 0];
  up: Vec3 = [0, 1, 0];

  /** `cover` 0 adds light to what is behind, 1 paints over it. */
  private quad(center: Vec3, across: Vec3, along: Vec3, color: Vec3, strength: number, cover: number, soft: number) {
    if (this.length + SPRITE_STRIDE * 6 > this.data.length) {
      const larger = new Float32Array(this.data.length * 2);
      larger.set(this.data);
      this.data = larger;
    }
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
      this.data.set([
        center[0] + across[0] * u + along[0] * v, center[1] + across[1] * u + along[1] * v, center[2] + across[2] * u + along[2] * v,
        u, v, color[0] * strength, color[1] * strength, color[2] * strength, cover * strength, soft,
      ], this.length);
      this.length += SPRITE_STRIDE;
    }
  }

  /** A soft round glow facing the camera. */
  glow(at: Vec3, radius: number, color: Vec3, strength: number) {
    this.quad(at, scale(this.right, radius), scale(this.up, radius), color, strength, 0, 1);
  }

  /** A small solid chip facing the camera. */
  chip(at: Vec3, radius: number, color: Vec3, strength: number) {
    this.quad(at, scale(this.right, radius), scale(this.up, radius), color, strength, 1, 0);
  }

  /** A flat patch lying on the floor. */
  patch(x: number, y: number, z: number, width: number, depth: number, color: Vec3, strength: number, cover = 1, soft = 0) {
    this.quad([x, y, z], [width / 2, 0, 0], [0, 0, depth / 2], color, strength, cover, soft);
  }
}

interface Program {
  id: WebGLProgram;
  at: (name: string) => WebGLUniformLocation | null;
}

/** Draws solids with one shadowed sun, a few point lights and a pass of glowing sprites. */
export class Renderer {
  private gl: WebGL2RenderingContext;
  private solid: Program;
  private shadow: Program;
  private sprite: Program;
  private shadowMap: WebGLTexture;
  private shadowTarget: WebGLFramebuffer;
  private spriteMesh: Mesh;
  private shadowCamera: Mat4;

  /** Throws when WebGL 2 is unavailable, so the caller can fall back to the flat board. */
  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error("WebGL 2 is unavailable");
    this.gl = gl;
    this.solid = this.program(SOLID_VERTEX, SOLID_FRAGMENT);
    this.shadow = this.program(SHADOW_VERTEX, SHADOW_FRAGMENT);
    this.sprite = this.program(SPRITE_VERTEX, SPRITE_FRAGMENT);
    this.shadowCamera = multiply(orthographic(7.6, 1, 30), lookAt(scale(SUN, 15), [0, 0, 0]));

    this.shadowMap = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowMap);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    this.shadowTarget = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowTarget);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowMap, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.spriteMesh = this.upload(null, SPRITE_STRIDE, [3, 2, 4, 1]);
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  mesh(data: number[]): Mesh {
    return this.upload(new Float32Array(data), STRIDE, [3, 3, 3, 3]);
  }

  free({ vao, buffer }: Mesh): void {
    this.gl.deleteVertexArray(vao);
    this.gl.deleteBuffer(buffer);
  }

  resize(width: number, height: number): void {
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  draw({ camera, eye, solids, sprites, lights, mood, rise }: Frame): void {
    const { gl } = this;
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowTarget);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.shadow.id);
    gl.uniformMatrix4fv(this.shadow.at("uCamera"), false, this.shadowCamera);
    gl.uniform1f(this.shadow.at("uRise"), rise);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 2);
    for (const { mesh, matrix } of solids) {
      gl.uniformMatrix4fv(this.shadow.at("uModel"), false, matrix);
      gl.bindVertexArray(mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { at } = this.solid;
    gl.useProgram(this.solid.id);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowMap);
    gl.uniform1i(at("uShadow"), 0);
    gl.uniformMatrix4fv(at("uCamera"), false, camera);
    gl.uniformMatrix4fv(at("uShadowCamera"), false, this.shadowCamera);
    gl.uniform1f(at("uRise"), rise);
    gl.uniform3fv(at("uEye"), eye);
    gl.uniform3fv(at("uSun"), SUN);
    gl.uniform3fv(at("uSunColor"), mood.sun);
    gl.uniform3fv(at("uSky"), mood.sky);
    gl.uniform3fv(at("uGround"), mood.ground);
    const shown = lights.slice(0, MAX_LIGHTS);
    gl.uniform1i(at("uLightCount"), shown.length);
    if (shown.length) {
      gl.uniform4fv(at("uLightPosition"), shown.flatMap(light => [...light.at, light.reach]));
      gl.uniform3fv(at("uLightColor"), shown.flatMap(light => light.color));
    }
    for (const { mesh, matrix, flash, rim } of solids) {
      gl.uniformMatrix4fv(at("uModel"), false, matrix);
      gl.uniform4fv(at("uFlash"), flash);
      gl.uniform1f(at("uRim"), rim);
      gl.bindVertexArray(mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    if (sprites.length) {
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.useProgram(this.sprite.id);
      gl.uniformMatrix4fv(this.sprite.at("uCamera"), false, camera);
      gl.bindVertexArray(this.spriteMesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteMesh.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, sprites.data.subarray(0, sprites.length), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, sprites.length / SPRITE_STRIDE);
    }
    gl.bindVertexArray(null);
  }

  dispose(): void {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  private upload(data: Float32Array<ArrayBuffer> | null, stride: number, sizes: number[]): Mesh {
    const { gl } = this;
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let offset = 0;
    sizes.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4);
      offset += size;
    });
    gl.bindVertexArray(null);
    return { vao, buffer, count: data ? data.length / stride : 0 };
  }

  private program(vertex: string, fragment: string): Program {
    const { gl } = this;
    const id = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader failed");
      gl.attachShader(id, shader);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) ?? "Program failed");
    const known = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(id, name));
      return known.get(name)!;
    };
    return { id, at };
  }
}
