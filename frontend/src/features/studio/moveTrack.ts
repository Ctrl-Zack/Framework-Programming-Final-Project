type Numbered = { id: string; trackNumber: number };
type SetNumber = (trackId: string, trackNumber: number) => Promise<unknown>;

export async function swapTracks(
  a: Numbered,
  b: Numbered,
  all: Numbered[],
  setNumber: SetNumber,
): Promise<void> {
  const spare = Math.max(...all.map((t) => t.trackNumber)) + 1;
  await setNumber(a.id, spare);
  await setNumber(b.id, a.trackNumber);
  await setNumber(a.id, b.trackNumber);
}
