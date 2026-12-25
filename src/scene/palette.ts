// Change the spectrum and particle paths without changing the tree's geometry.
export function nextVariant(old = 0) {
  return old
    ? 1 + ((old + 0.22 + 0.56 * Math.random()) % 1)
    : 1 + Math.random();
}
export const palette = `
uniform float variant;
vec3 spectral(float t){
  return .55+.45*cos(vec3(.0,4.19,2.09)+t*6.283185);
}
`;
