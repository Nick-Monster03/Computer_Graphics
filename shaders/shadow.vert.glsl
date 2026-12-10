#version 300 es
layout(location = 0) in vec3 aPosition;

uniform mat4 uProjectionMatrix;
uniform mat4 uViewMatrix;
uniform mat4 uModelMatrix;
uniform mat4 uShadowMatrix;

void main() {
    vec4 worldPosition  = uModelMatrix * vec4(aPosition, 1.0);   
    vec4 shadowPosition = uShadowMatrix * worldPosition;         
    gl_Position = uProjectionMatrix * uViewMatrix * shadowPosition;
}