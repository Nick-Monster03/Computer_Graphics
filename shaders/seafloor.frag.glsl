#version 300 es
precision mediump float;

in vec2 vTexCoord;
in vec3 vNormal;

uniform sampler2D uSandTexture;

uniform vec3 uLightDirection;
uniform vec3 uLightColor;
uniform vec3 uAmbientColor;              

out vec4 outColor;

void main() {
    vec3 sand = texture(uSandTexture, vTexCoord).rgb;

    vec3 N = normalize(vNormal);
    vec3 L = normalize(uLightDirection);
    float diffuse = max(dot(N, L), 0.0);

    vec3 color = sand * (uAmbientColor + diffuse * uLightColor);

    outColor = vec4(color, 1.0);
}