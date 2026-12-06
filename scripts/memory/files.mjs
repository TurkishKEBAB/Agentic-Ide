import { closeSync, constants, fstatSync, lstatSync, openSync, readSync } from 'node:fs';

const safeOpenFlags = (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);

export function withRegularFile(file, flags, use, { missing = false } = {}) {
  let fd;
  try {
    fd = openSync(file, flags | safeOpenFlags);
  } catch (error) {
    if (missing && error.code === 'ENOENT') return null;
    throw error;
  }
  try {
    const opened = fstatSync(fd, { bigint: true });
    if (!opened.isFile()) throw new Error('Expected a regular file.');
    // Windows lacks O_NOFOLLOW. Require a regular directory entry for this exact handle.
    const entry = lstatSync(file, { bigint: true });
    if (!entry.isFile() || entry.dev !== opened.dev || entry.ino !== opened.ino)
      throw new Error('File path changed or points to a link.');
    return use(fd, Number(opened.size));
  } finally {
    closeSync(fd);
  }
}

export function readBounded(fd, size, maxBytes) {
  if (size > maxBytes) throw new RangeError('File exceeds the size limit.');
  // Allow one extra byte so growth after fstat cannot silently truncate the input.
  const buffer = Buffer.alloc(size + 1);
  let offset = 0;
  while (offset < buffer.length) {
    const count = readSync(fd, buffer, offset, buffer.length - offset, offset);
    if (count === 0) break;
    offset += count;
  }
  if (offset !== size) throw new Error('File size changed while reading.');
  return buffer.subarray(0, offset);
}

export function readRegularFile(file, maxBytes, options) {
  return withRegularFile(
    file,
    constants.O_RDONLY,
    (fd, size) => readBounded(fd, size, maxBytes),
    options,
  );
}
