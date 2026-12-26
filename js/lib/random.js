/** A fair random whole number from 0 up to, but not including, max. */
export function randomInt(max) {
  const value = new Uint32Array(1);
  const limit = Math.floor(2 ** 32 / max) * max;
  do crypto.getRandomValues(value);
  while (value[0] >= limit);
  return value[0] % max;
}

export function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
