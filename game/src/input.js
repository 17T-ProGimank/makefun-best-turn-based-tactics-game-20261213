// input.js — mouse and keyboard wiring. Translates raw events into
// controller calls (clickTile, clickButton, keyAction) with canvas-space
// coordinates, so the game logic never touches DOM events directly.

import { LAYOUT, pixelToTile } from "./render.js";
import { initAudio } from "./audio.js";

export function attachInput(canvas, ui, controller) {
  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * LAYOUT.width,
      y: ((event.clientY - rect.top) / rect.height) * LAYOUT.height,
    };
  }

  canvas.addEventListener("mousemove", (event) => {
    const pos = toCanvas(event);
    ui.mouse = pos;
    controller.hover(pos, pixelToTile(pos.x, pos.y));
  });

  canvas.addEventListener("click", (event) => {
    initAudio();
    const pos = toCanvas(event);
    ui.mouse = pos;
    const btn = [...ui.buttons].reverse().find(
      (b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h
    );
    if (btn) {
      controller.clickButton(btn.id);
      return;
    }
    const tile = pixelToTile(pos.x, pos.y);
    if (tile) controller.clickTile(tile);
  });

  window.addEventListener("keydown", (event) => {
    initAudio();
    const key = event.key.toLowerCase();
    const handled = controller.keyAction(key, event);
    if (handled) event.preventDefault();
  });
}
