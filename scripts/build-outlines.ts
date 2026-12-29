/** 오프라인 지도의 나라 외곽선. npx tsx scripts/build-outlines.ts */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import simplify from '@turf/simplify';
import { featureCollection } from '@turf/helpers';
import { loadCountryShapes } from './lib/geo';
import { ROOT } from './lib/cache';

const shapes = [...loadCountryShapes().values()].map((shape) =>
  simplify(shape, { tolerance: 0.045, highQuality: true }),
);
writeFileSync(
  join(ROOT, 'src/data/outlines.json'),
  JSON.stringify(featureCollection(shapes), (_, v: unknown) =>
    typeof v === 'number' ? Number(v.toFixed(4)) : v,
  ) + '\n',
);
