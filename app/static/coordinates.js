"use strict";
// Same paper-board convention as app.coordinates; fractional columns animate arcs.
const BoardCoordinates = Object.freeze({
  angle(column) { return -(column - .5) * 15; },
  point(column, radius, offset = 0) {
    const angle = (this.angle(column) - 90 + offset) * Math.PI / 180;
    return {x: 813 + Math.cos(angle) * radius, y: 767 + Math.sin(angle) * radius};
  },
  heading(column, direction) { return this.angle(column) + (direction === 1 ? 90 : -90); },
});
