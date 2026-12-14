import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { encodeJKBK, decodeJKBK } from '../src/core/jkbk-format.js';
import { downsampleBakeEntry } from '../src/core/compiled-loader.js';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const strides = [2, 4];

// One dependency key per source raster pack, independent of parcel or world revision.
// Only retain the original in memory while generating its two derivatives.
export function compileMobileBakes(dir, variant, previous = {}) {
  const suffix = variant === 'core' ? '' : '-' + variant;
  const result = {};
  const algorithm = digest(fs.readFileSync(new URL(import.meta.url))) +
    digest(fs.readFileSync(new URL('../src/core/jkbk-format.js', import.meta.url))) + digest(String(downsampleBakeEntry));
  for (const name of ['core-bakes', 'surf-height']) {
    const base = name + suffix;
    const source = fs.readFileSync(path.join(dir, base + '.bin.gz'));
    const key = digest(algorithm + digest(source));
    const prior = previous[name];
    const pack = result[name] = { key };
    let entries;
    for (const ds of strides) {
      const filename = hash => base + '-ds' + ds + '-' + hash + '.bin.gz';
      const old = prior?.[ds];
      if (prior?.key === key && /^[a-f0-9]{64}$/.test(old?.hash) && old.file === filename(old.hash)) {
        const file = path.join(dir, old.file);
        if (fs.existsSync(file) && digest(fs.readFileSync(file)) === old.hash) {
          pack[ds] = old;
          continue;
        }
      }
      if (!entries) {
        const bin = zlib.gunzipSync(source);
        entries = decodeJKBK(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)).entries;
      }
      const maps = Object.entries(entries).map(([name, e]) => ({ name, ...downsampleBakeEntry(e, ds, e.format) }));
      const compressed = zlib.gzipSync(encodeJKBK(maps), { level: 6 });
      const hash = digest(compressed);
      const file = filename(hash);
      pack[ds] = { file, hash };
      const target = path.join(dir, file);
      const tmp = target + '.' + process.pid + '.tmp';
      fs.writeFileSync(tmp, compressed);
      fs.renameSync(tmp, target);
    }
  }
  return result;
}
