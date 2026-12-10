#version 300 es

layout(location = 0) in vec2 aPosition;

out vec2 vTexCoord;

void main() {
    vTexCoord   = aPosition * 0.5 + 0.5;        // da [-1, 1] a [0, 1] per leggere le texture
    gl_Position = vec4(aPosition, 0.0, 1.0);
}