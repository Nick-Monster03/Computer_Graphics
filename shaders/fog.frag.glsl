#version 300 es
precision highp float;   

in vec2 vTexCoord;

uniform sampler2D uColorTexture;   // colori della scena disegnata nella prima passata
uniform sampler2D uDepthTexture;   // profondita' della scena 

uniform vec3  uFogColor;
uniform float uFogDensity;
uniform float uNear;
uniform float uFar;

out vec4 outColor;

void main() {
    vec3  color = texture(uColorTexture, vTexCoord).rgb;
    float depth = texture(uDepthTexture, vTexCoord).r;   // zw riportata in [0, 1]

    float zNdc = depth * 2.0 - 1.0;
    float dist = 2.0 * uNear * uFar / (uFar + uNear - zNdc * (uFar - uNear));

    float f = uFogDensity * dist;
    float fogFactor = 1.0 - exp(-f * f);
    outColor = vec4(mix(color, uFogColor, fogFactor), 1.0);
}