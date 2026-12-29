// 电影级后期调色 Pass：克制胶片分离色调 (暗部午夜蓝紫 / 高光微暖香槟) + 柔和暗角 + 细腻胶片颗粒
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export function buildColorGradePass(isMobile = false) {
  return new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uGrain: { value: isMobile ? 0.0 : 0.018 },
      uVignette: { value: 0.34 },
      uWarmth: { value: 0.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `precision highp float;
      uniform sampler2D tDiffuse;
      uniform float uTime, uGrain, uVignette, uWarmth;
      varying vec2 vUv;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        vec4 tex = texture2D(tDiffuse, vUv);
        vec3 col = clamp(tex.rgb, vec3(0.0), vec3(12.0));

        // 亮度计算
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));

        // 克制胶片分离色调：暗部轻柔午夜蓝紫，高光微暖香槟金
        vec3 shadowTint = vec3(0.95, 0.97, 1.06);
        vec3 highTint   = mix(vec3(1.04, 1.01, 0.96), vec3(1.08, 1.03, 0.94), uWarmth);
        col *= mix(shadowTint, highTint, smoothstep(0.08, 0.78, lum));

        // 轻微 S 曲线微润对比度（保留暗部细节与高光通透）
        col = mix(col, col * col * (3.0 - 2.0 * col), 0.12);

        // 柔和电影暗角
        vec2 d = (vUv - 0.5) * vec2(1.18, 1.0);
        float vig = 1.0 - smoothstep(0.42, 0.96, length(d)) * uVignette;
        col *= vig;

        // 极轻胶片细腻颗粒（消除深空渐变色带）
        if (uGrain > 0.0001) {
          float g = (hash12(vUv * 900.0 + fract(uTime * 1.73)) - 0.5) * uGrain;
          col += g * (0.45 + 0.55 * (1.0 - lum));
        }

        gl_FragColor = vec4(max(col, vec3(0.0)), tex.a);
      }`
  });
}
