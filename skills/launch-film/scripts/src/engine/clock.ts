/** Parts of the film run at fewer pictures a second than the rest and stand still between two of their own. */
export const stepped = (frame: number, first: number, every: number): number =>
  Math.round(first + Math.floor((frame - first + 0.5) / every + 1e-9) * every);
