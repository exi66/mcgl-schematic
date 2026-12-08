// The six sides of a block as the game numbers them: 0 bottom, 1 top, 2 −Z, 3 +Z, 4 −X, 5 +X. The step to the neighbour
// on a side is (SIDE_DX[s], SIDE_DY[s], SIDE_DZ[s]).
export const SIDE_DX: readonly number[] = [0, 0, 0, 0, -1, 1];
export const SIDE_DY: readonly number[] = [-1, 1, 0, 0, 0, 0];
export const SIDE_DZ: readonly number[] = [0, 0, -1, 1, 0, 0];

/** The names of the sides as tile entity records write them, in the order of the side numbers. */
export const SIDE_NAMES = ['down', 'up', 'north', 'south', 'west', 'east'] as const;
