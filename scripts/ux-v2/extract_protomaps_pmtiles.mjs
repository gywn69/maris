import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";
import {
  Compression,
  FetchSource,
  PMTiles,
  TileType,
  zxyToTileId,
} from "pmtiles";

const SOURCE_URL = "https://build.protomaps.com/20261207.pmtiles";
const OUT_DIR = path.join(process.cwd(), "public", "basemap");
const OUT_PMTILES = path.join(OUT_DIR, "teluk-pakedai.pmtiles");
const OUT_MANIFEST = path.join(OUT_DIR, "manifest.json");

function lon2tile(lon, z) {
  return Math.floor(((lon + 180) / 360) * Math.pow(2, z));
}

function lat2tile(lat, z) {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
      Math.pow(2, z)
  );
}

function writeVarint(buf, value) {
  let v = BigInt(value);
  while (v >= 0x80n) {
    buf.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  buf.push(Number(v));
}

function serializeDirectory(entries) {
  const bytes = [];
  writeVarint(bytes, entries.length);
  let lastId = 0;
  for (const e of entries) {
    writeVarint(bytes, e.tileId - lastId);
    lastId = e.tileId;
  }
  for (const e of entries) {
    writeVarint(bytes, e.runLength);
  }
  for (const e of entries) {
    writeVarint(bytes, e.length);
  }
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (i > 0 && e.offset === entries[i - 1].offset + entries[i - 1].length) {
      writeVarint(bytes, 0);
    } else {
      writeVarint(bytes, e.offset + 1);
    }
  }
  return Buffer.from(bytes);
}

function writeUint64LE(buf, offset, val) {
  buf.writeBigUInt64LE(BigInt(val), offset);
}

function encodeHeader(h) {
  const buf = Buffer.alloc(127);
  buf.write("PMTiles", 0, "ascii");
  buf.writeUInt8(3, 7);
  writeUint64LE(buf, 8, h.rootDirectoryOffset);
  writeUint64LE(buf, 16, h.rootDirectoryLength);
  writeUint64LE(buf, 24, h.jsonMetadataOffset);
  writeUint64LE(buf, 32, h.jsonMetadataLength);
  writeUint64LE(buf, 40, h.leafDirectoryOffset);
  writeUint64LE(buf, 48, h.leafDirectoryLength);
  writeUint64LE(buf, 56, h.tileDataOffset);
  writeUint64LE(buf, 64, h.tileDataLength);
  writeUint64LE(buf, 72, h.numAddressedTiles);
  writeUint64LE(buf, 80, h.numTileEntries);
  writeUint64LE(buf, 88, h.numTileContents);
  buf.writeUInt8(h.clustered ? 1 : 0, 96);
  buf.writeUInt8(h.internalCompression, 97);
  buf.writeUInt8(h.tileCompression, 98);
  buf.writeUInt8(h.tileType, 99);
  buf.writeUInt8(h.minZoom, 100);
  buf.writeUInt8(h.maxZoom, 101);
  buf.writeInt32LE(Math.round(h.minLon * 1e7), 102);
  buf.writeInt32LE(Math.round(h.minLat * 1e7), 106);
  buf.writeInt32LE(Math.round(h.maxLon * 1e7), 110);
  buf.writeInt32LE(Math.round(h.maxLat * 1e7), 114);
  buf.writeUInt8(h.centerZoom, 118);
  buf.writeInt32LE(Math.round(h.centerLon * 1e7), 119);
  buf.writeInt32LE(Math.round(h.centerLat * 1e7), 123);
  return buf;
}

class BufferSource {
  constructor(buf) {
    this.buf = buf;
  }
  getKey() {
    return "local-buffer";
  }
  async getBytes(offset, length) {
    const slice = this.buf.subarray(offset, offset + length);
    return {
      data: slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength),
    };
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const pm = new PMTiles(new FetchSource(SOURCE_URL));
  const remoteHeader = await pm.getHeader();
  const remoteMeta = await pm.getMetadata();

  // Tile coverage:
  // - z 0..6: Borneo / Indonesia regional orientation
  // - z 7..13: West Kalimantan / Kubu Raya / Teluk Pakedai regional corridor
  // - z 14: Teluk Pakedai pilot area + Kapuas Kecil mouth
  const ranges = [
    { minZ: 0, maxZ: 5, bbox: [104.0, -4.5, 116.0, 4.5] },
    { minZ: 6, maxZ: 9, bbox: [108.2, -1.6, 110.4, 0.8] },
    { minZ: 10, maxZ: 13, bbox: [108.92, -0.68, 109.42, -0.15] },
    { minZ: 14, maxZ: 14, bbox: [109.06, -0.52, 109.22, -0.32] },
  ];

  const coords = [];
  for (const r of ranges) {
    for (let z = r.minZ; z <= r.maxZ; z++) {
      const xMin = Math.max(0, lon2tile(r.bbox[0], z));
      const xMax = Math.min((1 << z) - 1, lon2tile(r.bbox[2], z));
      const yMin = Math.max(0, lat2tile(r.bbox[3], z));
      const yMax = Math.min((1 << z) - 1, lat2tile(r.bbox[1], z));
      for (let x = xMin; x <= xMax; x++) {
        for (let y = yMin; y <= yMax; y++) {
          coords.push({ z, x, y, tileId: zxyToTileId(z, x, y) });
        }
      }
    }
  }

  // Deduplicate coords and sort by tileId
  const byId = new Map();
  for (const c of coords) byId.set(c.tileId, c);
  const sortedCoords = Array.from(byId.values()).sort((a, b) => a.tileId - b.tileId);
  console.log(`Fetching ${sortedCoords.length} tiles from Protomaps...`);

  const results = new Array(sortedCoords.length);
  let cursor = 0;
  const CONCURRENCY = 12;

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= sortedCoords.length) return;
      const c = sortedCoords[idx];
      const res = await pm.getZxy(c.z, c.x, c.y);
      if (res && res.data && res.data.byteLength > 0) {
        const gz = zlib.gzipSync(Buffer.from(res.data));
        results[idx] = { ...c, gz };
      } else {
        results[idx] = null;
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  const contentMap = new Map();
  const tileChunks = [];
  let tileOffset = 0;
  const entries = [];

  for (const item of results) {
    if (!item) continue;
    const hash = crypto.createHash("sha256").update(item.gz).digest("hex");
    let rec = contentMap.get(hash);
    if (!rec) {
      rec = { offset: tileOffset, length: item.gz.byteLength };
      contentMap.set(hash, rec);
      tileChunks.push(item.gz);
      tileOffset += item.gz.byteLength;
    }
    entries.push({
      tileId: item.tileId,
      offset: rec.offset,
      length: rec.length,
      runLength: 1,
    });
  }

  const rootDirRaw = serializeDirectory(entries);
  const rootDirGz = zlib.gzipSync(rootDirRaw);

  const metaObj = {
    name: "SMR Teluk Pakedai Offline Regional Basemap",
    description:
      "Regional extract from Protomaps OpenStreetMap daily build for Kecamatan Teluk Pakedai and Kalimantan Barat estuary context.",
    attribution: "© OpenStreetMap contributors · Protomaps",
    format: "pbf",
    vector_layers: remoteMeta.vector_layers ?? [],
    extracted_from: SOURCE_URL,
    extracted_etag: remoteHeader.etag ?? null,
  };
  const metaGz = zlib.gzipSync(Buffer.from(JSON.stringify(metaObj), "utf8"));

  const headerSize = 127;
  const rootDirectoryOffset = headerSize;
  const rootDirectoryLength = rootDirGz.byteLength;
  const jsonMetadataOffset = rootDirectoryOffset + rootDirectoryLength;
  const jsonMetadataLength = metaGz.byteLength;
  const tileDataOffset = jsonMetadataOffset + jsonMetadataLength;
  const tileDataLength = tileOffset;

  const headerBuf = encodeHeader({
    rootDirectoryOffset,
    rootDirectoryLength,
    jsonMetadataOffset,
    jsonMetadataLength,
    leafDirectoryOffset: 0,
    leafDirectoryLength: 0,
    tileDataOffset,
    tileDataLength,
    numAddressedTiles: entries.length,
    numTileEntries: entries.length,
    numTileContents: contentMap.size,
    clustered: true,
    internalCompression: Compression.Gzip,
    tileCompression: Compression.Gzip,
    tileType: TileType.Mvt,
    minZoom: 0,
    maxZoom: 14,
    minLon: 104.0,
    minLat: -4.5,
    maxLon: 116.0,
    maxLat: 4.5,
    centerZoom: 11,
    centerLon: 109.133,
    centerLat: -0.418,
  });

  const outBuf = Buffer.concat([headerBuf, rootDirGz, metaGz, ...tileChunks]);
  fs.writeFileSync(OUT_PMTILES, outBuf);

  // Self-verify local PMTiles archive using pmtiles reader
  const verifyPm = new PMTiles(new BufferSource(outBuf));
  const vh = await verifyPm.getHeader();
  const vm = await verifyPm.getMetadata();
  const sampleTile = await verifyPm.getZxy(11, 1644, 1026);
  if (!sampleTile || sampleTile.data.byteLength === 0) {
    throw new Error("Verification failed: sample tile 11/1644/1026 missing in output archive");
  }

  const sha256 = crypto.createHash("sha256").update(outBuf).digest("hex");
  const manifest = {
    file: "teluk-pakedai.pmtiles",
    source: SOURCE_URL,
    source_version: "2026-12-07",
    license: "OpenStreetMap ODbL + Protomaps BSD-3-Clause",
    bbox_high_zoom_10_13: [108.92, -0.68, 109.42, -0.15],
    bbox_zoom_14: [109.06, -0.52, 109.22, -0.32],
    min_zoom: vh.minZoom,
    max_zoom: vh.maxZoom,
    tile_entries: vh.numTileEntries,
    unique_tile_contents: vh.numTileContents,
    size_bytes: outBuf.byteLength,
    sha256,
    vector_layers: (vm.vector_layers ?? []).map((l) => l.id),
    verified_sample_tile_bytes: sampleTile.data.byteLength,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("SUCCESS:", JSON.stringify(manifest, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
