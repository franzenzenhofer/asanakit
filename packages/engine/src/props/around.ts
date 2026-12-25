/** The floor and a wall have no end in the room. A picture shows as much of them as the figure needs. */
import type { Skeleton } from '../core/types.js';
import type { Vec3 } from '../core/vec3.js';

/** In statures: how far they reach beyond the joints. The head is the thickest part and stays inside. */
const MARGIN = 0.1;

export const roomAround = ({ scale }: Skeleton): number => MARGIN * scale;

export const bodyPoints = ({ landmarks }: Skeleton): readonly Vec3[] => Object.values(landmarks);
