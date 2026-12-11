const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./load-ts.cjs');
const { CAT_TIMING, catPose, catWakePose, createRoomCat } = loadTs('src/components/roomCat.ts');

test('cat trots toward the armchair, crouches, and leaps onto the cushion cleanly', () => {
  const start = catPose(0.5);
  const midWalk = catPose(1.5);
  const takeoff = catPose(CAT_TIMING.crouchEnd);
  const airborne = catPose((CAT_TIMING.crouchEnd + CAT_TIMING.jumpEnd) / 2);
  const landing = catPose(CAT_TIMING.jumpEnd);

  assert.ok(midWalk.x > start.x, 'cat progresses toward the armchair during arrival');
  assert.ok(midWalk.walkBlend > 0.5, 'walk gait is active during arrival');
  assert.ok(Math.abs(takeoff.y) < 1e-6, 'takeoff begins grounded on the rug');
  assert.ok(airborne.y > landing.y + 0.18, 'parabolic arc clears the cushion front rim');
  assert.ok(Math.abs(landing.y - CAT_TIMING.seatY) < 1e-6, 'cat lands cleanly on the seat surface');
  assert.ok(Math.abs(landing.x - CAT_TIMING.sleepX) < 1e-6);
  assert.ok(Math.abs(landing.z - CAT_TIMING.sleepZ) < 1e-6);
});

test('cat curls up and stays peacefully asleep on the chair without replaying automatically', () => {
  for (const time of [7, 30, 120, 3600]) {
    const pose = catPose(time);
    assert.equal(pose.sleeping, true);
    assert.equal(pose.stride, 0);
    assert.equal(pose.curl, 1);
    assert.ok(Math.abs(pose.y - CAT_TIMING.seatY) < 1e-6);
    assert.ok(pose.seatSquish > 0.1, 'sleeping cat subtly depresses the seat cushion');
  }
});

test('wake easter egg wakes, stretches, spins 360 degrees, and returns to sleep', () => {
  const stretch = catWakePose(1.3);
  const midSpin = catWakePose(3.15);
  const finished = catWakePose(CAT_TIMING.wakeDuration + 0.1);

  assert.equal(stretch.sleeping, false);
  assert.ok(stretch.stretchBow > 0.7, 'cat performs bow stretch');
  assert.ok(midSpin.rotation > 2.5, 'cat rotates during spin phase');
  assert.equal(finished.sleeping, true);
  assert.equal(finished.curl, 1);
});

test('reduced motion starts with a curled sleeping cat and no breathing animation', () => {
  const pose = catPose(0, true);
  assert.equal(pose.sleeping, true);
  assert.equal(pose.breath, 0);
  assert.equal(pose.stride, 0);
  assert.equal(pose.curl, 1);
});

test('cat rig updates cleanly across all phases including wake routine with finite transforms', () => {
  const { cat, update } = createRoomCat();
  for (const time of [0, 0.8, 1.8, 2.8, 3.4, 3.6, 4.02, 4.45, 5.2, 6.6, 12, 90]) {
    update(time, false);
    cat.updateMatrixWorld(true);
    cat.traverse((object) => assert.ok(object.matrixWorld.elements.every(Number.isFinite)));
  }
  for (const wakeTime of [0, 0.6, 1.3, 2.1, 3.1, 4.5, 5.4]) {
    update(15, false, wakeTime);
    cat.updateMatrixWorld(true);
    cat.traverse((object) => assert.ok(object.matrixWorld.elements.every(Number.isFinite)));
  }
});
