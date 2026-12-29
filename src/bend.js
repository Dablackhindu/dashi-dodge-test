// Curves the far track gently, left and right as you run and always a little downhill. The world itself is built straight.
// It patches three's project_vertex chunk, so anything that includes that chunk bends with it. No uniforms are needed:
// the curve comes from the camera's own place along the track. Shadow cameras are orthographic and stay straight.
import { ShaderChunk } from 'three';
export const START = 7, REACH = 170;
const off = typeof location !== 'undefined' && new URLSearchParams(location.search).get('bend') === '0';
const K = off ? 0 : 1;
const GLSL = `vec4 bentPosition = mvPosition;
#ifdef HAS_NO_BEND
#else
if (projectionMatrix[2][3] < -0.5) {
  float bendD = clamp(-mvPosition.z - ${START.toFixed(1)}, 0.0, ${REACH.toFixed(1)}); bendD *= bendD * ${K.toFixed(1)} * smoothstep(0.3, 0.9, viewMatrix[2][2]); // no curve in the side view
  bentPosition.x += bendD * (0.00085 * sin(cameraPosition.z * 0.0061) + 0.0004 * sin(cameraPosition.z * 0.0137 + 1.3));
  bentPosition.y -= bendD * 0.00034;
}
#endif
gl_Position = projectionMatrix * bentPosition;`;
if (!ShaderChunk.project_vertex.includes('bentPosition')) {
  const was = ShaderChunk.project_vertex; ShaderChunk.project_vertex = was.replace('gl_Position = projectionMatrix * mvPosition;', GLSL);
  if (ShaderChunk.project_vertex === was) console.warn('[bend] three changed project_vertex: the track stays straight');
}
// The same curve for code: how far a point d metres ahead of a camera at height-line z moves sideways and down.
export const bendX = (d, z) => { const b = Math.min(Math.max(d - START, 0), REACH); return K * b * b * (0.00085 * Math.sin(z * 0.0061) + 0.0004 * Math.sin(z * 0.0137 + 1.3)); };
export const bendY = d => { const b = Math.min(Math.max(d - START, 0), REACH); return -K * b * b * 0.00034; };
// Side view: a torii pillar that crosses the strip of picture where he runs is thinned out for that moment, so it never hides him.
// Only things on the camera's side of the path (x over 3.9 m) and only in lit materials. Shadows keep their full shape.
ShaderChunk.clipping_planes_fragment += `
#ifdef STANDARD
{ float aside = 1.0 - smoothstep(0.40, 0.70, viewMatrix[2][2]);
  if (aside > 0.01) { vec3 wp = cameraPosition + (-vViewPosition) * mat3(viewMatrix); float across = vViewPosition.x / vViewPosition.z;
    
    float strip = smoothstep(0.10, 0.16, across) * (1.0 - smoothstep(0.42, 0.50, across));
    if (wp.x > 3.9 && wp.y > 0.5 && wp.y < 7.0 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < aside * strip * 0.8) discard; } }
#endif
`;
// Side view: the hillside behind the path is a little softer and lighter, so he stands out in front of it, most of all in a jump.
ShaderChunk.opaque_fragment += `
#if defined( STANDARD ) && defined( USE_FOG )
{ float aside = 1.0 - smoothstep(0.40, 0.70, viewMatrix[2][2]);
  if (aside > 0.01) { vec3 wp = cameraPosition + (-vViewPosition) * mat3(viewMatrix); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 0.92, aside * 0.34 * smoothstep(-5.6, -11.0, wp.x)); } }
#endif
`;
