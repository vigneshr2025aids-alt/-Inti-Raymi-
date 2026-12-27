export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const WORLD_MARGIN = 26;
export const EPSILON = 0.01;
export const ANGLE_STEP = 15;

export function normalizeAngle(deg) {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function snapAngle(deg, step = ANGLE_STEP) {
  const snapped = Math.round(deg / step) * step;
  return normalizeAngle(snapped);
}

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

export function angleToDir(deg) {
  const rad = degToRad(deg);
  return {
    x: Math.cos(rad),
    y: Math.sin(rad)
  };
}

export function normalizeVector(x, y) {
  const len = Math.hypot(x, y);
  if (len < 1e-12) {
    return { x: 1, y: 0 };
  }
  return { x: x / len, y: y / len };
}

export function dot(a, b) {
  return a.x * b.x + a.y * b.y;
}

export function reflectDirection(dir, normal) {
  const dDotN = dot(dir, normal);
  return normalizeVector(dir.x - 2 * dDotN * normal.x, dir.y - 2 * dDotN * normal.y);
}

/**
 * Ray-Segment intersection:
 * Ray: O + t * D (t > eps)
 * Segment: A + u * (B - A) (0 <= u <= 1)
 */
export function intersectRaySegment(origin, dir, a, b, eps = EPSILON) {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const wx = a.x - origin.x;
  const wy = a.y - origin.y;

  const denom = dir.x * vy - dir.y * vx;
  if (Math.abs(denom) < 1e-8) {
    return null;
  }

  const t = (wx * vy - wy * vx) / denom;
  const u = (wx * dir.y - wy * dir.x) / denom;

  if (t <= eps || u < -1e-6 || u > 1 + 1e-6) {
    return null;
  }

  const segLen = Math.hypot(vx, vy);
  if (segLen < 1e-8) return null;

  let nx = -vy / segLen;
  let ny = vx / segLen;
  if (dir.x * nx + dir.y * ny > 0) {
    nx = -nx;
    ny = -ny;
  }

  return {
    t,
    u: Math.max(0, Math.min(1, u)),
    point: {
      x: origin.x + dir.x * t,
      y: origin.y + dir.y * t
    },
    normal: { x: nx, y: ny }
  };
}

/**
 * Ray-Circle intersection:
 * Ray: O + t * D (t > eps)
 */
export function intersectRayCircle(origin, dir, cx, cy, radius, eps = EPSILON) {
  const mx = origin.x - cx;
  const my = origin.y - cy;
  const b = mx * dir.x + my * dir.y;
  const c = mx * mx + my * my - radius * radius;

  if (c > 0 && b > 0) {
    return null;
  }

  const discr = b * b - c;
  if (discr < 0) {
    return null;
  }

  const sqrtD = Math.sqrt(discr);
  let t = -b - sqrtD;
  if (t <= eps) {
    t = -b + sqrtD;
    if (t <= eps) {
      return null;
    }
  }

  const px = origin.x + dir.x * t;
  const py = origin.y + dir.y * t;
  const normal = normalizeVector(px - cx, py - cy);

  return {
    t,
    point: { x: px, y: py },
    normal
  };
}

/**
 * Ray-Oriented Rectangle intersection (center cx, cy, dimensions width x height, rotated by angleDeg).
 */
export function intersectRayOrientedRect(origin, dir, cx, cy, width, height, angleDeg = 0, eps = EPSILON) {
  const rad = degToRad(-angleDeg);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const relX = origin.x - cx;
  const relY = origin.y - cy;

  const localOx = relX * cos - relY * sin;
  const localOy = relX * sin + relY * cos;

  const localDx = dir.x * cos - dir.y * sin;
  const localDy = dir.x * sin + dir.y * cos;

  const halfW = width / 2;
  const halfH = height / 2;

  let tMin = -Infinity;
  let tMax = Infinity;
  let hitNormalLocal = { x: 0, y: 0 };

  if (Math.abs(localDx) < 1e-8) {
    if (localOx < -halfW || localOx > halfW) return null;
  } else {
    let tx1 = (-halfW - localOx) / localDx;
    let tx2 = (halfW - localOx) / localDx;
    let n1 = { x: -1, y: 0 };
    let n2 = { x: 1, y: 0 };
    if (tx1 > tx2) {
      [tx1, tx2] = [tx2, tx1];
      [n1, n2] = [n2, n1];
    }
    if (tx1 > tMin) {
      tMin = tx1;
      hitNormalLocal = n1;
    }
    if (tx2 < tMax) {
      tMax = tx2;
    }
    if (tMin > tMax) return null;
  }

  if (Math.abs(localDy) < 1e-8) {
    if (localOy < -halfH || localOy > halfH) return null;
  } else {
    let ty1 = (-halfH - localOy) / localDy;
    let ty2 = (halfH - localOy) / localDy;
    let n1 = { x: 0, y: -1 };
    let n2 = { x: 0, y: 1 };
    if (ty1 > ty2) {
      [ty1, ty2] = [ty2, ty1];
      [n1, n2] = [n2, n1];
    }
    if (ty1 > tMin) {
      tMin = ty1;
      hitNormalLocal = n1;
    }
    if (ty2 < tMax) {
      tMax = ty2;
    }
    if (tMin > tMax) return null;
  }

  const t = tMin > eps ? tMin : tMax;
  if (t <= eps) {
    return null;
  }

  const wRad = degToRad(angleDeg);
  const wCos = Math.cos(wRad);
  const wSin = Math.sin(wRad);
  const normal = normalizeVector(
    hitNormalLocal.x * wCos - hitNormalLocal.y * wSin,
    hitNormalLocal.x * wSin + hitNormalLocal.y * wCos
  );

  return {
    t,
    point: {
      x: origin.x + dir.x * t,
      y: origin.y + dir.y * t
    },
    normal
  };
}

/**
 * Ray against inner temple boundary box.
 */
export function intersectRayBounds(origin, dir, margin = WORLD_MARGIN) {
  const minX = margin;
  const maxX = WORLD_WIDTH - margin;
  const minY = margin;
  const maxY = WORLD_HEIGHT - margin;

  let bestT = Infinity;
  let normal = { x: 0, y: 0 };

  if (dir.x > 1e-8) {
    const t = (maxX - origin.x) / dir.x;
    if (t > EPSILON && t < bestT) {
      bestT = t;
      normal = { x: -1, y: 0 };
    }
  } else if (dir.x < -1e-8) {
    const t = (minX - origin.x) / dir.x;
    if (t > EPSILON && t < bestT) {
      bestT = t;
      normal = { x: 1, y: 0 };
    }
  }

  if (dir.y > 1e-8) {
    const t = (maxY - origin.y) / dir.y;
    if (t > EPSILON && t < bestT) {
      bestT = t;
      normal = { x: 0, y: -1 };
    }
  } else if (dir.y < -1e-8) {
    const t = (minY - origin.y) / dir.y;
    if (t > EPSILON && t < bestT) {
      bestT = t;
      normal = { x: 0, y: 1 };
    }
  }

  if (!Number.isFinite(bestT)) {
    return null;
  }

  return {
    t: bestT,
    point: {
      x: origin.x + dir.x * bestT,
      y: origin.y + dir.y * bestT
    },
    normal
  };
}

export function getMirrorEndpoints(mirror) {
  const halfLen = (mirror.length ?? 92) / 2;
  const dir = angleToDir(mirror.angle);
  return {
    a: { x: mirror.x - dir.x * halfLen, y: mirror.y - dir.y * halfLen },
    b: { x: mirror.x + dir.x * halfLen, y: mirror.y + dir.y * halfLen }
  };
}
