"""
Interactive web viewer.

``python -m frontier.fish.viewer`` starts a small local web server with a
dependency-free WebGL viewer (no CDN, no npm — everything is bundled):

* orbit controls (drag to rotate, wheel to zoom)
* species / seed picker with live regeneration
* download buttons for OBJ / glTF / PLY / STL of the current fish

The browser fetches ``/scene`` (mesh + textures as JSON) and renders it
with raw WebGL; ``/export`` streams a file generated on demand.
"""
from __future__ import annotations

import json
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import numpy as np

from .export import export_all
from .procedural import generate
from .species import list_species

_PAGE = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Frontier Fish Viewer</title>
<style>
  :root { color-scheme: dark; }
  html, body { margin:0; height:100%; background:#04121f; overflow:hidden;
               font:13px/1.4 system-ui, sans-serif; color:#dfe9f2; }
  #gl { position:absolute; inset:0; width:100%; height:100%; display:block;
        cursor:grab; }
  #gl.dragging { cursor:grabbing; }
  #panel { position:absolute; top:14px; left:14px; background:rgba(6,22,38,.88);
           border:1px solid #1d4a6e; border-radius:10px; padding:12px 14px;
           width:250px; backdrop-filter:blur(6px); box-shadow:0 6px 24px rgba(0,0,0,.4); }
  #panel h1 { font-size:15px; margin:0 0 2px; letter-spacing:.4px; }
  #panel .sub { color:#7fa8c9; font-size:11px; margin-bottom:10px; }
  label { display:block; margin:8px 0 3px; color:#9fc3e0; font-size:11px;
          text-transform:uppercase; letter-spacing:.6px; }
  select, input, button { width:100%; box-sizing:border-box; background:#0a2438;
           color:#e8f2fa; border:1px solid #2a5f8a; border-radius:6px;
           padding:7px 9px; font-size:13px; }
  button { cursor:pointer; background:#1264a3; border-color:#1f7ec9; font-weight:600; }
  button:hover { background:#1877c2; }
  button:disabled { opacity:.5; cursor:wait; }
  .row { display:flex; gap:8px; }
  .row > * { flex:1; }
  #downloads { display:flex; gap:6px; margin-top:8px; }
  #downloads a { flex:1; text-align:center; padding:6px 4px; border-radius:6px;
           background:#0a2438; border:1px solid #2a5f8a; color:#cfe5f7;
           text-decoration:none; font-size:12px; }
  #downloads a:hover { background:#123a57; }
  #stats { margin-top:9px; color:#7fa8c9; font-size:11px; }
  #hint { position:absolute; bottom:12px; left:50%; transform:translateX(-50%);
          color:#5d87ab; font-size:11px; background:rgba(4,16,28,.7);
          padding:4px 12px; border-radius:12px; }
</style>
</head>
<body>
<canvas id="gl"></canvas>
<div id="panel">
  <h1>Frontier Fish</h1>
  <div class="sub">procedural 3D fish generator</div>
  <label>Species</label>
  <select id="species">__SPECIES_OPTIONS__</select>
  <label>Seed</label>
  <div class="row">
    <input id="seed" type="number" value="0" min="0" step="1">
    <button id="go">Generate</button>
  </div>
  <label>Download</label>
  <div id="downloads">
    <a id="dl-obj" href="#">OBJ</a><a id="dl-gltf" href="#">glTF</a>
    <a id="dl-ply" href="#">PLY</a><a id="dl-stl" href="#">STL</a>
  </div>
  <div id="stats">loading…</div>
</div>
<div id="hint">drag to orbit &nbsp;·&nbsp; scroll to zoom</div>
<script>
"use strict";
const canvas = document.getElementById("gl");
const gl = canvas.getContext("webgl", {antialias:true, alpha:false});
if (!gl) { document.getElementById("stats").textContent = "WebGL unavailable"; throw new Error("no webgl"); }
gl.getExtension("OES_element_index_uint");   // 32-bit indices

/* ---------- tiny mat4 helpers (column-major) ---------- */
const M4 = {
  ident: () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]),
  mul(a,b){ const o=new Float32Array(16);
    for(let c=0;c<4;c++) for(let r=0;r<4;r++){ let s=0;
      for(let k=0;k<4;k++) s+=a[k*4+r]*b[c*4+k]; o[c*4+r]=s; } return o; },
  persp(fovy,asp,n,f){ const t=1/Math.tan(fovy/2), o=new Float32Array(16);
    o[0]=t/asp; o[5]=t; o[10]=(f+n)/(n-f); o[11]=-1; o[14]=2*f*n/(n-f); return o; },
  lookAt(e,c,up){
    let zx=e[0]-c[0], zy=e[1]-c[1], zz=e[2]-c[2];
    let l=Math.hypot(zx,zy,zz); zx/=l; zy/=l; zz/=l;
    let xx=up[1]*zz-up[2]*zy, xy=up[2]*zx-up[0]*zz, xz=up[0]*zy-up[1]*zx;
    l=Math.hypot(xx,xy,xz)||1; xx/=l; xy/=l; xz/=l;
    const yx=zy*xz-zz*xy, yy=zz*xx-zx*xz, yz=zx*xy-zy*xx;
    return new Float32Array([xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
      -(xx*e[0]+xy*e[1]+xz*e[2]), -(yx*e[0]+yy*e[1]+yz*e[2]),
      -(zx*e[0]+zy*e[1]+zz*e[2]), 1]); },
  norm3(m){ return new Float32Array([m[0],m[1],m[2], m[4],m[5],m[6], m[8],m[9],m[10]]); }
};

/* ---------- shaders ---------- */
function sh(type, src){ const s=gl.createShader(type); gl.shaderSource(s,src);
  gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s; }
const prog = gl.createProgram();
gl.attachShader(prog, sh(gl.VERTEX_SHADER, `
  attribute vec3 a_pos; attribute vec3 a_nrm; attribute vec2 a_uv;
  uniform mat4 u_mvp; uniform mat3 u_nm;
  varying vec3 v_n; varying vec2 v_uv; varying vec3 v_p;
  void main(){ gl_Position = u_mvp*vec4(a_pos,1.0);
    v_n = u_nm*a_nrm; v_uv = a_uv; v_p = a_pos; }`));
gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `
  precision mediump float;
  varying vec3 v_n; varying vec2 v_uv; varying vec3 v_p;
  uniform sampler2D u_tex; uniform float u_hastex; uniform vec3 u_color;
  uniform vec3 u_light; uniform vec3 u_cam; uniform float u_alpha;
  void main(){
    vec3 n = normalize(v_n);
    vec3 col = u_color; float a = u_alpha;
    if (u_hastex > 0.5) { vec4 t = texture2D(u_tex, v_uv);
      col = t.rgb; a *= t.a; }
    float diff = max(dot(n, normalize(u_light)), 0.0);
    vec3 V = normalize(u_cam - v_p);
    float rim = pow(1.0 - max(dot(n,V),0.0), 2.0)*0.10;
    col *= (0.72 + 0.30*diff + rim);
    gl_FragColor = vec4(col, a);
  }`));
gl.linkProgram(prog);
if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const loc = {
  pos: gl.getAttribLocation(prog,"a_pos"),
  nrm: gl.getAttribLocation(prog,"a_nrm"),
  uv:  gl.getAttribLocation(prog,"a_uv"),
  mvp: gl.getUniformLocation(prog,"u_mvp"),
  nm:  gl.getUniformLocation(prog,"u_nm"),
  tex: gl.getUniformLocation(prog,"u_tex"),
  hastex: gl.getUniformLocation(prog,"u_hastex"),
  color: gl.getUniformLocation(prog,"u_color"),
  light: gl.getUniformLocation(prog,"u_light"),
  cam: gl.getUniformLocation(prog,"u_cam"),
  alpha: gl.getUniformLocation(prog,"u_alpha"),
};
gl.enableVertexAttribArray(loc.pos);
gl.enableVertexAttribArray(loc.nrm);
gl.enableVertexAttribArray(loc.uv);
gl.enable(gl.DEPTH_TEST);
gl.enable(gl.BLEND);
gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

const FALLBACK = {skin:[0.62,0.65,0.68], fin:[0.75,0.74,0.70], eye:[0.9,0.9,0.9]};

/* ---------- scene state ---------- */
let scene = null;          // parsed /scene payload
let parts = [];            // GPU uploads
let texCache = {};         // material -> WebGLTexture
let cam = {az: 55*Math.PI/180, el: 18*Math.PI/180, r: 2.2, target:[0,0,0.02]};

function b64ToBytes(b64){ const bin = atob(b64); const u = new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u; }

function uploadScene(s){
  scene = s; parts = [];
  for(const m of s.meshes){
    const pos = new Float32Array(m.positions);
    const nrm = new Float32Array(m.normals);
    const uv  = new Float32Array(m.uvs);
    const idx = new Uint32Array(m.indices);
    const bp = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,bp);
    gl.bufferData(gl.ARRAY_BUFFER,pos,gl.STATIC_DRAW);
    const bn = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,bn);
    gl.bufferData(gl.ARRAY_BUFFER,nrm,gl.STATIC_DRAW);
    const bu = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,bu);
    gl.bufferData(gl.ARRAY_BUFFER,uv,gl.STATIC_DRAW);
    const bi = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bi);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
    parts.push({bp,bn,bu,bi,count:idx.length,material:m.material,
                color:FALLBACK[m.material]||[1,1,1]});
  }
  texCache = {};
  for(const [mat,t] of Object.entries(s.textures||{})){
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,t.width,t.height,0,gl.RGBA,
                  gl.UNSIGNED_BYTE, b64ToBytes(t.rgba));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    texCache[mat]=tex;
  }
  document.getElementById("stats").textContent =
    `${s.stats.vertices.toLocaleString()} verts · ${s.stats.faces.toLocaleString()} tris · ` +
    `${s.stats.fins} fins · seed ${s.seed}`;
  const dl = f => `/export?species=${encodeURIComponent(s.species_key)}&seed=${s.seed}&format=${f}`;
  document.getElementById("dl-obj").href = dl("obj");
  document.getElementById("dl-gltf").href = dl("gltf");
  document.getElementById("dl-ply").href = dl("ply");
  document.getElementById("dl-stl").href = dl("stl");
}

async function regenerate(){
  const btn = document.getElementById("go");
  btn.disabled = true;
  try{
    const sp = document.getElementById("species").value;
    const sd = parseInt(document.getElementById("seed").value||"0",10);
    document.getElementById("stats").textContent = "generating…";
    const r = await fetch(`/scene?species=${encodeURIComponent(sp)}&seed=${sd}`);
    if(!r.ok) throw new Error(await r.text());
    uploadScene(await r.json());
  }catch(e){ document.getElementById("stats").textContent = "error: "+e.message; }
  btn.disabled = false;
}
document.getElementById("go").onclick = regenerate;
document.getElementById("species").onchange = regenerate;
document.getElementById("seed").onchange = ()=>{};

/* ---------- orbit controls ---------- */
let dragging=false, lx=0, ly=0;
canvas.addEventListener("mousedown", e=>{dragging=true; lx=e.clientX; ly=e.clientY;
  canvas.classList.add("dragging");});
window.addEventListener("mouseup", ()=>{dragging=false; canvas.classList.remove("dragging");});
window.addEventListener("mousemove", e=>{ if(!dragging) return;
  cam.az -= (e.clientX-lx)*0.008; cam.el += (e.clientY-ly)*0.006;
  cam.el = Math.max(-1.45, Math.min(1.45, cam.el));
  lx=e.clientX; ly=e.clientY; });
canvas.addEventListener("wheel", e=>{ e.preventDefault();
  cam.r *= (e.deltaY>0 ? 1.08 : 0.92);
  cam.r = Math.max(0.7, Math.min(8, cam.r)); }, {passive:false});
canvas.addEventListener("touchstart", e=>{ if(e.touches.length===1){
  lx=e.touches[0].clientX; ly=e.touches[0].clientY; } }, {passive:true});
canvas.addEventListener("touchmove", e=>{ if(e.touches.length===1){
  cam.az -= (e.touches[0].clientX-lx)*0.008;
  cam.el += (e.touches[0].clientY-ly)*0.006;
  cam.el = Math.max(-1.45, Math.min(1.45, cam.el));
  lx=e.touches[0].clientX; ly=e.touches[0].clientY; } }, {passive:true});

/* ---------- render loop ---------- */
function resize(){ const dpr = window.devicePixelRatio||1;
  const w = Math.floor(canvas.clientWidth*dpr), h = Math.floor(canvas.clientHeight*dpr);
  if(canvas.width!==w||canvas.height!==h){ canvas.width=w; canvas.height=h;
    gl.viewport(0,0,w,h); } }
function frame(){
  resize();
  gl.clearColor(0.02,0.07,0.12,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  if(parts.length){
    const ce=Math.cos(cam.el), se=Math.sin(cam.el);
    const eye=[cam.target[0]+cam.r*ce*Math.cos(cam.az),
               cam.target[1]+cam.r*ce*Math.sin(cam.az),
               cam.target[2]+cam.r*se];
    const view=M4.lookAt(eye,cam.target,[0,0,1]);
    const proj=M4.persp(35*Math.PI/180, canvas.width/canvas.height, 0.05, 50);
    const mvp=M4.mul(proj,view), nm=M4.norm3(view);
    gl.uniformMatrix4fv(loc.mvp,false,mvp);
    gl.uniformMatrix3fv(loc.nm,false,nm);
    gl.uniform3fv(loc.light,[-0.4,0.8,0.6]);
    gl.uniform3fv(loc.cam,eye);
    const draw=(pass)=>{ for(const p of parts){
      const isFin = p.material==="fin";
      if((pass===1)!==isFin) continue;
      const t=texCache[p.material];
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t||null);
      gl.uniform1i(loc.tex,0);
      gl.uniform1f(loc.hastex, t?1:0);
      gl.uniform3fv(loc.color,p.color);
      gl.uniform1f(loc.alpha, isFin?0.92:1.0);
      gl.bindBuffer(gl.ARRAY_BUFFER,p.bp); gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,p.bn); gl.vertexAttribPointer(loc.nrm,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,p.bu); gl.vertexAttribPointer(loc.uv,2,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.bi);
      gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_INT,0);
    }};
    draw(0); draw(1);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
regenerate();
</script>
</body>
</html>
"""


class _Handler(BaseHTTPRequestHandler):
    species_cache = {}

    def log_message(self, *args):   # quiet
        pass

    def _send(self, code, body: bytes, ctype="text/plain; charset=utf-8",
              extra=None):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlparse(self.path)
        q = parse_qs(url.query)
        if url.path in ("/", "/index.html"):
            opts = "\n".join(f'<option value="{s}">{s}</option>'
                             for s in list_species())
            page = _PAGE.replace("__SPECIES_OPTIONS__", opts)
            self._send(200, page.encode(), "text/html; charset=utf-8")
        elif url.path == "/scene":
            sp = q.get("species", ["shark"])[0]
            seed = int(q.get("seed", ["0"])[0])
            try:
                fish = self._fish(sp, seed)
                self._send(200, json.dumps(_scene_json(fish, sp, seed)).encode(),
                           "application/json")
            except Exception as e:      # noqa: BLE001
                self._send(500, str(e).encode())
        elif url.path == "/export":
            sp = q.get("species", ["shark"])[0]
            seed = int(q.get("seed", ["0"])[0])
            fmt = q.get("format", ["obj"])[0]
            if fmt not in ("obj", "gltf", "ply", "stl"):
                self._send(400, b"bad format"); return
            import tempfile
            fish = self._fish(sp, seed)
            with tempfile.TemporaryDirectory() as td:
                files = export_all(fish, td, name="fish")
                path = Path(td) / f"fish.{fmt}"
                data = path.read_bytes()
                # include companion files for obj
                if fmt == "obj":
                    extra_files = list(Path(td).glob("fish*"))
                    # serve obj only; textures referenced by mtl are inlined
                    # names — simplest: zip them
                    import io, zipfile
                    buf = io.BytesIO()
                    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
                        for f2 in extra_files:
                            z.write(f2, f2.name)
                    data = buf.getvalue()
                    self._send(200, data, "application/zip",
                               {"Content-Disposition":
                                'attachment; filename="fish_obj.zip"'})
                    return
                self._send(200, data,
                           {"gltf": "model/gltf+json",
                            "ply": "application/octet-stream",
                            "stl": "application/octet-stream"}.get(
                                fmt, "application/octet-stream"),
                           {"Content-Disposition":
                            f'attachment; filename="fish.{fmt}"'})
        else:
            self._send(404, b"not found")

    def _fish(self, sp, seed):
        key = (sp, seed)
        if key not in self.species_cache:
            if len(self.species_cache) > 16:
                self.species_cache.clear()
            self.species_cache[key] = generate(sp, seed=seed, n_u=110,
                                               n_theta=56, texture_size=256)
        return self.species_cache[key]


def _b64(arr: np.ndarray) -> str:
    import base64
    return base64.b64encode(arr.tobytes()).decode()


def _scene_json(fish, species_key: str, seed: int) -> dict:
    meshes = []
    for part in fish.all_meshes():
        meshes.append({
            "name": part.material,
            "material": part.material,
            "positions": [round(float(x), 5) for x in part.positions.reshape(-1)],
            "normals": [round(float(x), 4) for x in part.normals.reshape(-1)],
            "uvs": [round(float(x), 5) for x in part.uvs.reshape(-1)],
            "indices": [int(x) for x in part.faces.reshape(-1)],
        })
    textures = {}
    for mat, tex in (("skin", fish.skin_texture),
                     ("fin", fish.fin_texture),
                     ("eye", fish.eye_texture)):
        textures[mat] = {"width": tex.shape[1], "height": tex.shape[0],
                         "rgba": _b64(tex.astype(np.uint8))}
    return {"species_key": species_key, "species": fish.species, "seed": seed,
            "meshes": meshes, "textures": textures, "stats": fish.stats()}


def serve(port: int = 8765, host: str = "0.0.0.0"):
    httpd = ThreadingHTTPServer((host, port), _Handler)
    print(f"fish viewer on http://{host}:{port}/  (Ctrl-C to stop)")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="frontier.fish web viewer")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--host", default="0.0.0.0")
    a = ap.parse_args()
    serve(port=a.port, host=a.host)
