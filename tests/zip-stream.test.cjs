const test = require("node:test");
const assert = require("node:assert/strict");
const { createZipStream, bytesToReadableStream } = require("../.test-dist/lib/backup/zip-stream.js");

async function readAll(stream) {
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }

  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function inspectStoredZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const endOffset = bytes.byteLength - 22;
  assert.equal(view.getUint32(endOffset, true), 0x06054b50, "ZIP end-of-central-directory signature");

  const count = view.getUint16(endOffset + 10, true);
  const centralSize = view.getUint32(endOffset + 12, true);
  const centralOffset = view.getUint32(endOffset + 16, true);
  assert.equal(centralOffset + centralSize, endOffset, "central directory ends before EOCD");

  const decoder = new TextDecoder();
  const entries = [];
  let cursor = centralOffset;

  for (let index = 0; index < count; index += 1) {
    assert.equal(view.getUint32(cursor, true), 0x02014b50, "central directory signature");
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const expectedCrc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));

    assert.equal(method, 0, "archive uses the store method");
    assert.equal(compressedSize, uncompressedSize);
    assert.ok(flags & 0x0008, "local header uses a data descriptor");
    assert.ok(flags & 0x0800, "entry name is marked UTF-8");

    assert.equal(view.getUint32(localOffset, true), 0x04034b50, "local file header signature");
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const localName = decoder.decode(
      bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength),
    );
    assert.equal(localName, name);

    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    const data = bytes.slice(dataStart, dataEnd);
    const descriptorOffset = dataEnd;

    assert.equal(view.getUint32(descriptorOffset, true), 0x08074b50, "data descriptor signature");
    assert.equal(view.getUint32(descriptorOffset + 4, true), expectedCrc);
    assert.equal(view.getUint32(descriptorOffset + 8, true), compressedSize);
    assert.equal(view.getUint32(descriptorOffset + 12, true), uncompressedSize);
    assert.equal(crc32(data), expectedCrc, "CRC-32 matches entry bytes");

    entries.push({ name, data });
    cursor += 46 + nameLength + extraLength + commentLength;
  }

  assert.equal(cursor, centralOffset + centralSize);
  return entries;
}

test("createZipStream emits a valid archive with JSON, binary and UTF-8 entries", async () => {
  const json = new TextEncoder().encode(JSON.stringify({ event: "sample", guests: 3 }));
  const binary = new Uint8Array([0, 1, 2, 127, 128, 254, 255]);
  const text = new TextEncoder().encode("Evendia recovery notes");

  const archive = await readAll(createZipStream([
    { name: "event.json", stream: bytesToReadableStream(json) },
    { name: "media/cover.bin", stream: bytesToReadableStream(binary) },
    { name: "notes/招待.txt", stream: bytesToReadableStream(text) },
  ]));

  const entries = inspectStoredZip(archive);
  assert.deepEqual(entries.map((entry) => entry.name), [
    "event.json",
    "media/cover.bin",
    "notes/招待.txt",
  ]);
  assert.deepEqual(entries.map((entry) => [...entry.data]), [
    [...json],
    [...binary],
    [...text],
  ]);
});

test("createZipStream emits a valid empty ZIP archive", async () => {
  const archive = await readAll(createZipStream([]));
  assert.equal(archive.byteLength, 22);
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  assert.equal(view.getUint32(0, true), 0x06054b50);
  assert.equal(view.getUint16(10, true), 0);
});

test("createZipStream rejects absolute and traversal entry names", async () => {
  for (const name of ["/private.txt", "../escape.txt", "media/../escape.txt", "bad\\path.txt"]) {
    const stream = createZipStream([
      { name, stream: bytesToReadableStream(new Uint8Array([1])) },
    ]);
    const reader = stream.getReader();
    await assert.rejects(reader.read(), /Invalid ZIP entry name/);
    reader.releaseLock();
  }
});
