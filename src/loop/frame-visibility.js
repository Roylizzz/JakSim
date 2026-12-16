export function overviewVisible(previous, zoom) {
  return zoom < (previous ? .66 : .60);
}

export function updateDetailVisibility(state, ped, signs, zoom, ppm, cel) {
  state.ped = zoom > (state.ped ? .80 : .92);
  state.signs = ppm > (state.signs ? .54 : .58);
  if (ped) ped.visible = !cel && state.ped;
  if (signs) signs.visible = !cel && state.signs;
}

// Compare rendered poses, not goals. A bookmark or world switch can have zero velocity.
export function historyCut(jit, pose, cel, overview, viewSpan = 0) {
  const panLim = Math.max(60, viewSpan * 0.35);
  const cut = !jit.had || jit.cel !== cel || jit.overview !== overview ||
    Math.abs(pose.x - jit._px) > panLim || Math.abs(pose.z - jit._pz) > panLim ||
    pose.zoom > jit._pzm * 1.25 || jit._pzm > pose.zoom * 1.25 ||
    Math.abs(pose.proj - jit._proj) > .25 || Math.cos(pose.yaw - jit.yaw) < .95;
  jit._px = pose.x;
  jit._pz = pose.z;
  jit._pzm = pose.zoom;
  jit._proj = pose.proj;
  jit.cel = cel;
  jit.overview = overview;
  return cut;
}
