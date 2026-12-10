#version 300 es
precision mediump float;

// colore d'ombra: nero semitrasparente, mescolato con la sabbia
uniform float uShadowAlpha;

out vec4 outColor;

void main() {
    outColor = vec4(0.0, 0.0, 0.0, uShadowAlpha);
}