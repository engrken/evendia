export type ZipStreamEntry = {
  name: string;
  stream: ReadableStream<Uint8Array>;
};

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function updateCrc32(crc: number, bytes: Uint8Array) {
  let value = crc;
  for (let index = 0; index < bytes.length; index += 1) {
    value = (value >>> 8) ^ crcTable[(value ^ bytes[index]) & 0xff];
  }
  return value >>> 0;
}

function dosTimestamp(date: Date) {
  const year = Math.max(1980, date.getFullYear());
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    day: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

async function* encodeZip(entries: readonly ZipStreamEntry[]): AsyncGenerator<Uint8Array> {
  if (entries.length > 0xffff) throw new Error("Too many files for a standard ZIP archive.");

  const encoder = new TextEncoder();
  const centralDirectory: Uint8Array[] = [];
  const stamp = dosTimestamp(new Date());
  let offset = 0;

  for (const entry of entries) {
    if (
      !entry.name ||
      entry.name.startsWith("/") ||
      entry.name.includes("\\") ||
      entry.name.split("/").some((part) => !part || part === "." || part === "..")
    ) {
      throw new Error("Invalid ZIP entry name.");
    }

    const name = encoder.encode(entry.name);
    if (name.length > 0xffff) throw new Error("ZIP entry name is too long.");
    const localOffset = offset;
    const localHeader = new Uint8Array(30 + name.length);
    const localView = new DataView(localHeader.buffer);

    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0808, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, stamp.time, true);
    localView.setUint16(12, stamp.day, true);
    localView.setUint32(14, 0, true);
    localView.setUint32(18, 0, true);
    localView.setUint32(22, 0, true);
    localView.setUint16(26, name.length, true);
    localView.setUint16(28, 0, true);
    localHeader.set(name, 30);
    yield localHeader;
    offset += localHeader.length;

    let crc = 0xffffffff;
    let size = 0;
    const reader = entry.stream.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!(value instanceof Uint8Array)) throw new Error("ZIP entry stream returned invalid data.");
        size += value.byteLength;
        if (size > 0xffffffff || offset + size > 0xffffffff) {
          throw new Error("ZIP archive exceeds the standard 4 GB size limit.");
        }
        crc = updateCrc32(crc, value);
        yield value;
        offset += value.byteLength;
      }
    } finally {
      reader.releaseLock();
    }
    crc = (crc ^ 0xffffffff) >>> 0;

    const descriptor = new Uint8Array(16);
    const descriptorView = new DataView(descriptor.buffer);
    descriptorView.setUint32(0, 0x08074b50, true);
    descriptorView.setUint32(4, crc, true);
    descriptorView.setUint32(8, size, true);
    descriptorView.setUint32(12, size, true);
    yield descriptor;
    offset += descriptor.length;

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0808, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, stamp.time, true);
    centralView.setUint16(14, stamp.day, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, size, true);
    centralView.setUint32(24, size, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, localOffset, true);
    central.set(name, 46);
    centralDirectory.push(central);
  }

  const centralOffset = offset;
  let centralSize = 0;
  for (const entry of centralDirectory) {
    yield entry;
    offset += entry.length;
    centralSize += entry.length;
  }
  if (centralSize > 0xffffffff || offset > 0xffffffff) {
    throw new Error("ZIP archive exceeds the standard 4 GB size limit.");
  }

  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, centralDirectory.length, true);
  endView.setUint16(10, centralDirectory.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, centralOffset, true);
  endView.setUint16(20, 0, true);
  yield end;
}

export function createZipStream(entries: readonly ZipStreamEntry[]) {
  const iterator = encodeZip(entries);
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await iterator.next();
        if (next.done) controller.close();
        else controller.enqueue(next.value);
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel() {
      await iterator.return(undefined);
    },
  });
}

export function bytesToReadableStream(bytes: Uint8Array) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}
