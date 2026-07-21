// Reine Editor-Kernlogik für Browser, Node-Tests und später den MCP-Server.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PfsEditor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  let nextId = 1;
  const LINE_TYPES = ['cut', 'mountain', 'valley', 'score', 'perforation', 'print'];
  const OBJECT_TYPES = ['rectangle', 'ellipse', 'star', 'heart', 'polygon', 'bezier', 'polyline', 'glueTab'];
  const clone = value => JSON.parse(JSON.stringify(value));
  const num = value => Number(Number(value).toFixed(4));
  const point = (x, y) => [num(x), num(y)];
  const pathFromPoints = (points, close = true) =>
    'M ' + points.map(p => `${num(p[0])} ${num(p[1])}`).join(' L ') + (close ? ' Z' : '');

  function id(prefix) { return `${prefix}-${Date.now().toString(36)}-${nextId++}`; }
  function transform() { return { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 }; }
  function validateLineType(lineType) { return LINE_TYPES.includes(lineType) ? lineType : 'cut'; }
  function base(type, lineType, points, d) {
    return { id: id(type), type, lineType: validateLineType(lineType), points, d,
      transform: transform() };
  }

  function createDocument(objects = []) { return { version: 1, objects: clone(objects) }; }
  function serializeDocument(document) { return clone(document); }
  function deserializeDocument(raw) {
    if (raw === undefined || raw === null) return createDocument();
    if (typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Editordokument ist ungültig');
    if (!Array.isArray(raw.objects)) throw new Error('Editorobjektliste ist ungültig');
    const document = clone(raw);
    document.version = Number(document.version) || 1;
    for (const object of document.objects) {
      if (!object || typeof object !== 'object') throw new Error('Editorobjekt ist ungültig');
      const validPoints = Array.isArray(object.points) && object.points.length >= 2 &&
        object.points.every(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if (!object || typeof object.id !== 'string' || !object.id || !OBJECT_TYPES.includes(object.type) ||
          typeof object.d !== 'string' || !object.d.startsWith('M ') || !validPoints) {
        throw new Error('Editorobjekt ist ungültig');
      }
      object.transform = { ...transform(), ...(object.transform || {}) };
      if (!['x', 'y', 'rotation', 'scaleX', 'scaleY'].every(key => Number.isFinite(object.transform[key])) ||
          object.transform.scaleX === 0 || object.transform.scaleY === 0) {
        throw new Error('Editortransformation ist ungültig');
      }
      if (object.bounds && (!['x', 'y', 'width', 'height'].every(key => Number.isFinite(object.bounds[key])) ||
          object.bounds.width < 0 || object.bounds.height < 0)) {
        throw new Error('Editorbegrenzung ist ungültig');
      }
      if (object.type === 'glueTab' && (typeof object.parentId !== 'string' ||
          !object.params || !['width', 'inset', 'angle'].every(key => Number.isFinite(object.params[key])) ||
          object.params.width < 0.5 || object.params.inset < 0 ||
          object.params.angle < 20 || object.params.angle > 89 ||
          !Number.isInteger(object.edgeIndex) || object.edgeIndex < 0 ||
          typeof object.cutD !== 'string' || !object.cutD.startsWith('M ') ||
          typeof object.foldD !== 'string' || !object.foldD.startsWith('M '))) {
        throw new Error('Klebelasche ist ungültig');
      }
      if (!LINE_TYPES.includes(object.lineType)) throw new Error('Editor-Linientyp ist ungültig');
      object.lineType = validateLineType(object.lineType);
    }
    const ids = new Set(document.objects.map(object => object.id));
    if (ids.size !== document.objects.length) throw new Error('Editor-IDs sind nicht eindeutig');
    if (document.objects.some(object => object.type === 'glueTab' && !ids.has(object.parentId))) {
      throw new Error('Klebelasche verweist auf keine vorhandene Form');
    }
    for (const object of document.objects.filter(item => item.type === 'glueTab')) {
      const parent = document.objects.find(item => item.id === object.parentId);
      if (!parent || parent.type === 'glueTab' || object.edgeIndex >= parent.points.length) {
        throw new Error('Klebelaschen-Kante ist ungültig');
      }
      const a = parent.points[object.edgeIndex], b = parent.points[(object.edgeIndex + 1) % parent.points.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= object.params.inset * 2) {
        throw new Error('Klebelaschen-Einzug ist ungültig');
      }
    }
    return document;
  }
  function stableStringify(value) {
    const sort = item => {
      if (Array.isArray(item)) return item.map(sort);
      if (item && typeof item === 'object') return Object.keys(item).sort().reduce((out, key) => {
        out[key] = sort(item[key]); return out;
      }, {});
      return item;
    };
    return JSON.stringify(sort(value));
  }

  function createHistory(limit = 100) {
    return { limit: Math.max(100, Number(limit) || 100), undo: [], redo: [] };
  }
  function execute(history, document, command) {
    command.do(document);
    history.undo.push(command);
    if (history.undo.length > history.limit) history.undo.shift();
    history.redo.length = 0;
  }
  function undo(history, document) {
    const command = history.undo.pop();
    if (!command) return false;
    command.undo(document); history.redo.push(command); return true;
  }
  function redo(history, document) {
    const command = history.redo.pop();
    if (!command) return false;
    command.do(document); history.undo.push(command); return true;
  }
  function addObjectCommand(object) {
    const snapshot = clone(object);
    return {
      do(document) { document.objects.push(clone(snapshot)); },
      undo(document) {
        const index = document.objects.findIndex(item => item.id === snapshot.id);
        if (index >= 0) document.objects.splice(index, 1);
      }
    };
  }
  function removeObjectCommand(object) {
    const rootId = object.id;
    let removed = [];
    return {
      do(document) {
        const ids = new Set([rootId, ...document.objects.filter(item => item.parentId === rootId).map(item => item.id)]);
        removed = document.objects.map((item, index) => ({ item: clone(item), index }))
          .filter(entry => ids.has(entry.item.id));
        document.objects = document.objects.filter(item => !ids.has(item.id));
      },
      undo(document) {
        for (const entry of removed.slice().sort((a, b) => a.index - b.index)) {
          document.objects.splice(Math.min(entry.index, document.objects.length), 0, clone(entry.item));
        }
      }
    };
  }
  function replaceObjectCommand(before, after) {
    const oldValue = clone(before), newValue = clone(after);
    const replace = (document, value) => {
      const index = document.objects.findIndex(item => item.id === oldValue.id);
      if (index >= 0) document.objects[index] = clone(value);
    };
    return { do(document) { replace(document, newValue); }, undo(document) { replace(document, oldValue); } };
  }
  function replaceDocumentCommand(before, after) {
    const oldValue = clone(before), newValue = clone(after);
    const apply = (document, value) => { for (const key of Object.keys(document)) delete document[key]; Object.assign(document, clone(value)); };
    return { do(document) { apply(document, newValue); }, undo(document) { apply(document, oldValue); } };
  }

  function snap(value, grid = 0.5) { return num(Math.round(Number(value) / grid) * grid); }
  function snapPoint(p, grid = 0.5) { return [snap(p[0], grid), snap(p[1], grid)]; }

  function createRectangle(x, y, width, height, lineType) {
    const pts = [point(x, y), point(x + width, y), point(x + width, y + height), point(x, y + height)];
    const object = base('rectangle', lineType, pts, pathFromPoints(pts));
    object.bounds = { x: num(x), y: num(y), width: num(width), height: num(height) };
    return object;
  }
  function createEllipse(x, y, width, height, lineType) {
    const rx = width / 2, ry = height / 2, cx = x + rx, cy = y + ry;
    const pts = [point(cx - rx, cy), point(cx, cy - ry), point(cx + rx, cy), point(cx, cy + ry)];
    const d = `M ${num(cx - rx)} ${num(cy)} A ${num(rx)} ${num(ry)} 0 1 0 ${num(cx + rx)} ${num(cy)} A ${num(rx)} ${num(ry)} 0 1 0 ${num(cx - rx)} ${num(cy)} Z`;
    const object = base('ellipse', lineType, pts, d);
    object.bounds = { x: num(x), y: num(y), width: num(width), height: num(height) };
    return object;
  }
  function radialPoints(cx, cy, outer, inner, count) {
    const pts = [];
    for (let i = 0; i < count * 2; i++) {
      const radius = i % 2 ? inner : outer;
      const angle = -Math.PI / 2 + i * Math.PI / count;
      pts.push(point(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius));
    }
    return pts;
  }
  function createStar(cx, cy, outerRadius, innerRadius, tips, lineType) {
    const pts = radialPoints(cx, cy, outerRadius, innerRadius, Math.max(3, Math.round(tips)));
    return base('star', lineType, pts, pathFromPoints(pts));
  }
  function createPolygon(cx, cy, radius, sides, lineType) {
    const pts = [];
    sides = Math.max(3, Math.round(sides));
    for (let i = 0; i < sides; i++) {
      const angle = -Math.PI / 2 + i * Math.PI * 2 / sides;
      pts.push(point(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius));
    }
    return base('polygon', lineType, pts, pathFromPoints(pts));
  }
  function createHeart(cx, cy, width, height, lineType) {
    const x = cx - width / 2, y = cy - height / 2;
    const d = `M ${num(cx)} ${num(y + height)} C ${num(x - width * 0.1)} ${num(y + height * 0.58)}, ${num(x)} ${num(y + height * 0.12)}, ${num(x + width * 0.25)} ${num(y + height * 0.18)} C ${num(x + width * 0.43)} ${num(y - height * 0.03)}, ${num(cx)} ${num(y + height * 0.06)}, ${num(cx)} ${num(y + height * 0.28)} C ${num(cx)} ${num(y + height * 0.06)}, ${num(x + width * 0.57)} ${num(y - height * 0.03)}, ${num(x + width * 0.75)} ${num(y + height * 0.18)} C ${num(x + width)} ${num(y + height * 0.12)}, ${num(x + width * 1.1)} ${num(y + height * 0.58)}, ${num(cx)} ${num(y + height)} Z`;
    const pts = [point(cx, y + height), point(x, y + height * 0.3), point(cx, y + height * 0.2), point(x + width, y + height * 0.3)];
    const object = base('heart', lineType, pts, d);
    object.bounds = { x: num(x), y: num(y), width: num(width), height: num(height) };
    return object;
  }
  function createBezier(points, lineType) {
    if (!Array.isArray(points) || points.length < 4) throw new Error('Bezier benötigt mindestens vier Punkte');
    const pts = points.map(p => point(p[0], p[1]));
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i + 2 < pts.length; i += 3) d += ` C ${pts[i][0]} ${pts[i][1]}, ${pts[i + 1][0]} ${pts[i + 1][1]}, ${pts[i + 2][0]} ${pts[i + 2][1]}`;
    return base('bezier', lineType, pts, d);
  }
  function createPolyline(points, lineType) {
    const pts = points.map(p => point(p[0], p[1]));
    return base('polyline', lineType, pts, pathFromPoints(pts, false));
  }

  function transformObject(object, changes) {
    const result = clone(object);
    result.transform = { ...transform(), ...(result.transform || {}) };
    for (const key of ['x', 'y', 'rotation', 'scaleX', 'scaleY']) {
      if (changes[key] !== undefined) result.transform[key] = key.startsWith('scale')
        ? Number(Number(changes[key]).toFixed(8)) : num(changes[key]);
    }
    if (changes.dx !== undefined) result.transform.x = num(result.transform.x + changes.dx);
    if (changes.dy !== undefined) result.transform.y = num(result.transform.y + changes.dy);
    return result;
  }
  function objectBounds(object) {
    if (object.bounds) return clone(object.bounds);
    const xs = object.points.map(p => p[0]), ys = object.points.map(p => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  }
  function transformedBounds(object) {
    const points = objectBoundsCorners(object).map(p => transformPoint(p, object));
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const cleanDimension = value => {
      const halfGrid = Math.round(value * 2) / 2;
      return Math.abs(value - halfGrid) < 0.001 ? halfGrid : num(value);
    };
    return { x: num(Math.min(...xs)), y: num(Math.min(...ys)),
      width: cleanDimension(Math.max(...xs) - Math.min(...xs)),
      height: cleanDimension(Math.max(...ys) - Math.min(...ys)) };
  }
  function objectBoundsCorners(object) {
    const b = objectBounds(object);
    return [[b.x, b.y], [b.x + b.width, b.y], [b.x + b.width, b.y + b.height], [b.x, b.y + b.height]];
  }
  function transformPoint(p, object) {
    const b = objectBounds(object), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const t = { ...transform(), ...(object.transform || {}) };
    const sx = (p[0] - cx) * t.scaleX, sy = (p[1] - cy) * t.scaleY;
    const angle = t.rotation * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
    return point(cx + sx * cos - sy * sin + t.x, cy + sx * sin + sy * cos + t.y);
  }
  function inverseTransformPoint(p, object) {
    const b = objectBounds(object), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const t = { ...transform(), ...(object.transform || {}) };
    const x = p[0] - cx - t.x, y = p[1] - cy - t.y;
    const angle = -t.rotation * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
    return point(cx + (x * cos - y * sin) / t.scaleX, cy + (x * sin + y * cos) / t.scaleY);
  }
  function createGlueTab(parent, edgeIndex, params = {}) {
    if (!parent || !Array.isArray(parent.points) || parent.points.length < 2) throw new Error('Klebelasche benötigt eine Kante');
    const width = Math.max(0.5, Number(params.width) || 8);
    const inset = Math.max(0, Number(params.inset) || 0);
    const angle = Math.min(89, Math.max(20, Number(params.angle) || 70));
    const a = parent.points[edgeIndex % parent.points.length], b = parent.points[(edgeIndex + 1) % parent.points.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
    if (length <= inset * 2) throw new Error('Einzug ist größer als die Kante');
    const ux = dx / length, uy = dy / length, nx = uy, ny = -ux;
    const start = point(a[0] + ux * inset, a[1] + uy * inset);
    const end = point(b[0] - ux * inset, b[1] - uy * inset);
    const sideOffset = Math.min(width / Math.tan(angle * Math.PI / 180), (length - inset * 2) / 3);
    const outerStart = point(start[0] + ux * sideOffset + nx * width, start[1] + uy * sideOffset + ny * width);
    const outerEnd = point(end[0] - ux * sideOffset + nx * width, end[1] - uy * sideOffset + ny * width);
    const pts = [start, end, outerEnd, outerStart];
    const tab = base('glueTab', 'score', pts, pathFromPoints(pts));
    tab.parentId = parent.id; tab.edgeIndex = edgeIndex;
    tab.params = { width: num(width), inset: num(inset), angle: num(angle) };
    tab.cutD = pathFromPoints([start, outerStart, outerEnd, end], false);
    tab.foldD = pathFromPoints([start, end], false);
    return tab;
  }

  return { LINE_TYPES, createDocument, serializeDocument, deserializeDocument, stableStringify,
    createHistory, execute, undo, redo, addObjectCommand, removeObjectCommand,
    replaceObjectCommand, replaceDocumentCommand, snap, snapPoint, createRectangle, createEllipse,
    createStar, createHeart, createPolygon, createBezier, createPolyline, transformObject,
    objectBounds, transformedBounds, transformPoint, inverseTransformPoint, createGlueTab };
});
