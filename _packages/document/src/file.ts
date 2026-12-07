import { decode, encode } from "@msgpack/msgpack";
import { NODE_DEFAULTS, type Project, type SceneNode } from "./model";

/**
 * File `.csuite`: 4 byte magic `CSUI`, versione del formato come uint16
 * big-endian, poi il `Project` serializzato in MessagePack.
 */
export const FILE_EXTENSION = "csuite";
/** 1: nodi piatti. 2: gruppi, `visible`, `locked`, `grow`, `alignSelf`. 3: `presets`, `variables`. */
export const FORMAT_VERSION = 3;

const MAGIC = [0x43, 0x53, 0x55, 0x49];
const HEADER_LENGTH = MAGIC.length + 2;

export function encodeProject(project: Project): Uint8Array {
  const body = encode(project);
  const bytes = new Uint8Array(HEADER_LENGTH + body.length);
  bytes.set(MAGIC, 0);
  new DataView(bytes.buffer).setUint16(MAGIC.length, FORMAT_VERSION);
  bytes.set(body, HEADER_LENGTH);
  return bytes;
}

export class InvalidProjectFileError extends Error {}

export function decodeProject(bytes: Uint8Array): Project {
  if (bytes.length < HEADER_LENGTH || MAGIC.some((byte, i) => bytes[i] !== byte)) {
    throw new InvalidProjectFileError("Il file non è un progetto csuite.");
  }
  const version = new DataView(bytes.buffer, bytes.byteOffset).getUint16(MAGIC.length);
  if (version > FORMAT_VERSION) {
    throw new InvalidProjectFileError(`Il file usa la versione ${version} del formato, più recente di questa app.`);
  }
  const project = decode(bytes.subarray(HEADER_LENGTH)) as Project;
  if (!project || !Array.isArray(project.nodes)) {
    throw new InvalidProjectFileError("Il file è danneggiato.");
  }
  return {
    nodes: project.nodes.map(withDefaults),
    presets: project.presets ?? [],
    variables: project.variables ?? [],
  };
}

/** Completa i campi mancanti nei file di versioni precedenti. */
function withDefaults(node: SceneNode): SceneNode {
  const full = { ...NODE_DEFAULTS, ...node } as SceneNode;
  return full.type === "group" ? { ...full, children: full.children.map(withDefaults) } : full;
}
