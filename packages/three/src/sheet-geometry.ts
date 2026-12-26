/** A sheet as triangles: rows of points of one length, each row above the one before and running to the right. */
import { BufferAttribute, BufferGeometry } from 'three';
import type { Vec3 } from '@franzenzenhofer/asanakit-engine';

export const sheetGeometry = (rows: readonly (readonly Vec3[])[]): BufferGeometry => {
  const across = rows[0]?.length ?? 0;
  const corners = rows.slice(1).flatMap((_, row) => Array.from({ length: across - 1 }, (__, i) => {
    const [here, above] = [row * across + i, (row + 1) * across + i];
    return [here, here + 1, above + 1, here, above + 1, above];
  }).flat());
  const sheet = new BufferGeometry();
  sheet.setAttribute('position', new BufferAttribute(new Float32Array(rows.flat(2)), 3));
  sheet.setIndex(corners);
  return sheet;
};
