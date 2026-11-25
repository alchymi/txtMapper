'use strict';

// WebM uses EBML IDs and variable-length element sizes.
function webmUnsigned(value, minimumBytes = 1) {
  const bytes = [];
  do {
    bytes.unshift(value % 256);
    value = Math.floor(value / 256);
  } while (value || bytes.length < minimumBytes);
  return Uint8Array.from(bytes);
}

function webmElement(id, ...parts) {
  const size = parts.reduce((total, part) => total + (part instanceof Blob ? part.size : part.byteLength), 0);
  let length = 1;
  while (size >= 2 ** (7 * length) - 1) length++;
  const encodedSize = webmUnsigned(size, length);
  encodedSize[0] |= 1 << (8 - length);
  return new Blob([webmUnsigned(id), encodedSize, ...parts]);
}

function createWebm({ width, height, fps, frameCount }) {
  const element = webmElement;
  const uint = (id, value) => element(id, webmUnsigned(value));
  const string = (id, value) => element(id, new TextEncoder().encode(value));
  const header = element(0x1A45DFA3,
    uint(0x4286, 1), uint(0x42F7, 1), uint(0x42F2, 4), uint(0x42F3, 8),
    string(0x4282, 'webm'), uint(0x4287, 2), uint(0x4285, 2));
  const tickNs = 100_000;
  const duration = new DataView(new ArrayBuffer(8));
  duration.setFloat64(0, frameCount * 1e9 / (fps * tickNs));
  const info = element(0x1549A966, uint(0x2AD7B1, tickNs), element(0x4489, duration),
    string(0x4D80, 'TxtMapper'), string(0x5741, 'TxtMapper'));
  const tracks = element(0x1654AE6B, element(0xAE,
    uint(0xD7, 1), uint(0x73C5, 1), uint(0x83, 1), uint(0x9C, 0),
    string(0x86, 'V_VP8'), uint(0x23E383, Math.round(1e9 / fps)),
    element(0xE0, uint(0xB0, width), uint(0xBA, height))));
  const clusters = [];
  const cues = [];
  let clusterTime;
  let blocks = [];
  let offset = info.size + tracks.size;
  let samples = 0;

  function closeCluster() {
    if (!blocks.length) return;
    const cluster = element(0x1F43B675, uint(0xE7, clusterTime), ...blocks);
    cues.push(element(0xBB, uint(0xB3, clusterTime),
      element(0xB7, uint(0xF7, 1), uint(0xF1, offset))));
    clusters.push(cluster);
    offset += cluster.size;
    blocks = [];
  }

  return {
    add(chunk) {
      const timestamp = Math.round(chunk.timestamp * 1000 / tickNs);
      const keyFrame = chunk.type === 'key';
      if (keyFrame) {
        closeCluster();
        clusterTime = timestamp;
      }
      const relative = timestamp - clusterTime;
      if (!Number.isInteger(relative) || relative < 0 || relative > 32767) {
        throw new Error('Horodatage WebM invalide.');
      }
      const blockHeader = Uint8Array.of(0x81, relative >> 8, relative & 255, keyFrame ? 0x80 : 0);
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      blocks.push(element(0xA3, blockHeader, data));
      samples++;
    },
    finish() {
      if (samples !== frameCount) throw new Error('Le nombre d’images encodées est incomplet.');
      closeCluster();
      const segment = element(0x18538067, info, tracks, ...clusters, element(0x1C53BB6B, ...cues));
      return new Blob([header, segment], { type: 'video/webm' });
    }
  };
}
