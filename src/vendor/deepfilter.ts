// @ts-nocheck
/**
 * DeepFilterNet3 for the browser: the wasm-bindgen glue of @lofcz/deepfilternet-web 0.1.0
 * (MIT OR Apache-2.0, a SIMD build of libDF from github.com/Rikorose/DeepFilterNet; the
 * DeepFilterNet3 weights are baked into the wasm).
 *
 * Changed from the package: the wasm is passed in as bytes we fetched ourselves (so we can show a
 * download bar and serve it from /engine/), and the stream/worklet helpers are left out. The
 * function bodies and import names must match the wasm build exactly, so leave them alone.
 */

let wasm;
let WASM_VECTOR_LEN = 0;
let cachedFloat32ArrayMemory0 = null;
let cachedUint8ArrayMemory0 = null;
let cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
cachedTextDecoder.decode();

function getFloat32ArrayMemory0() {
  if (cachedFloat32ArrayMemory0 === null || cachedFloat32ArrayMemory0.byteLength === 0) cachedFloat32ArrayMemory0 = new Float32Array(wasm.memory.buffer);
  return cachedFloat32ArrayMemory0;
}
function getUint8ArrayMemory0() {
  if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
  return cachedUint8ArrayMemory0;
}
function getArrayF32FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getFloat32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}
function getArrayU8FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}
function getStringFromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}
function passArrayF32ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 4, 4) >>> 0;
  getFloat32ArrayMemory0().set(arg, ptr / 4);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}
function addToExternrefTable0(obj) {
  const idx = wasm.__externref_table_alloc_command_export();
  wasm.__wbindgen_externrefs.set(idx, obj);
  return idx;
}
function handleError(f, args) {
  try {
    return f.apply(this, args);
  } catch (e) {
    const idx = addToExternrefTable0(e);
    wasm.__wbindgen_exn_store_command_export(idx);
  }
}

function __wbg_get_imports() {
  const import0 = {
    __proto__: null,
    __wbg___wbindgen_throw_6b64449b9b9ed33c: function (arg0, arg1) {
      throw new Error(getStringFromWasm0(arg0, arg1));
    },
    __wbg_getRandomValues_cc7f052a444bb2ce: function () {
      return handleError(function (arg0, arg1) {
        globalThis.crypto.getRandomValues(getArrayU8FromWasm0(arg0, arg1));
      }, arguments);
    },
    __wbg_new_from_slice_b6858b485924da4e: function (arg0, arg1) {
      return new Float32Array(getArrayF32FromWasm0(arg0, arg1));
    },
    __wbindgen_init_externref_table: function () {
      const table = wasm.__wbindgen_externrefs;
      const offset = table.grow(4);
      table.set(0, undefined);
      table.set(offset + 0, undefined);
      table.set(offset + 1, null);
      table.set(offset + 2, true);
      table.set(offset + 3, false);
    },
  };
  return { __proto__: null, "./df_bg.js": import0 };
}

/** Instantiates the wasm once from its bytes. */
export async function initDeepFilter(bytes: ArrayBuffer): Promise<void> {
  if (wasm !== undefined) return;
  const { instance } = await WebAssembly.instantiate(bytes, __wbg_get_imports());
  wasm = instance.exports;
  cachedFloat32ArrayMemory0 = null;
  cachedUint8ArrayMemory0 = null;
  wasm.__wbindgen_start();
}

export const isDeepFilterReady = () => wasm !== undefined;

/** One denoiser state: 48 kHz mono, fixed frame length (480 samples). */
export class DeepFilterState {
  frameLength: number;
  private handle: number;
  constructor(attenuationLimitDb: number) {
    this.handle = wasm.df_create_default(attenuationLimitDb) >>> 0;
    this.frameLength = wasm.df_get_frame_length(this.handle) >>> 0;
  }
  process(frame: Float32Array): Float32Array {
    const ptr0 = passArrayF32ToWasm0(frame, wasm.__wbindgen_malloc_command_export);
    return wasm.df_process_frame(this.handle, ptr0, WASM_VECTOR_LEN);
  }
  setPostFilterBeta(beta: number) {
    wasm.df_set_post_filter_beta(this.handle, beta);
  }
  destroy() {
    if (this.handle) wasm.df_free(this.handle);
    this.handle = 0;
  }
}
