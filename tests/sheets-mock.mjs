// A small imitation of the Google services the backend uses, to run it on this computer.
import fs from 'fs';
import vm from 'vm';
export const read = f => fs.readFileSync(new URL('../apps-script/' + f, import.meta.url), 'utf8');
const books = {}; let n = 0;
class Sheet {
  constructor(name, rows = []) { this.name = name; this.rows = rows; this.bg = {}; this.notes = {}; }
  getName() { return this.name; } getLastRow() { return this.rows.length; } getLastColumn() { return Math.max(0, ...this.rows.map(r => r.length)); }
  appendRow(r) { this.rows.push([...r]); return this; } clear() { this.rows = []; this.bg = {}; return this; }
  deleteRow(r) { this.rows.splice(r - 1, 1); }
  insertColumnBefore(c) { this.rows.forEach(r => r.splice(c - 1, 0, '')); return this; }
  protect() { const S = this, q = { setDescription(d) { q.d = d; return q; }, setWarningOnly() { return q; }, getDescription: () => q.d, remove() { S.pr = (S.pr || []).filter(x => x !== q); }, addEditor() {}, removeEditors() {}, getEditors: () => [], canDomainEdit: () => false }; (this.pr ||= []).push(q); return q; }
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.rows.length), Math.max(1, this.getLastColumn())); }
  getFilter() { return null; } getProtections() { return this.pr || []; }
  getRange(r, c, h = 1, w = 1) {
    const S = this, cell = (i, j) => (S.rows[r - 1 + i] ||= [])[c - 1 + j];
    const o = { getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => cell(i, j) ?? '')), getDisplayValue: () => String(cell(0, 0) ?? ''), getValue: () => cell(0, 0) ?? '',
      setValues: v => { if (v.length !== h || v.some(x => x.length !== w)) throw new Error(`setValues size in ${S.name}`); v.forEach((x, i) => x.forEach((y, j) => { cell(i, j); S.rows[r - 1 + i][c - 1 + j] = typeof y === 'string' && y[0] === "'" ? y.slice(1) : y; })); return p; },
      setValue: v => o.setValues(Array.from({ length: h }, () => Array(w).fill(v))), setNote: t => { S.notes[r + ',' + c] = t; return p; }, setBackground: b => { for (let i = 0; i < h; i++) S.bg[r + i] = b; return p; }, setBackgrounds: b => { b.forEach((x, i) => { S.bg[r + i] = x[0]; }); return p; } };
    const p = new Proxy(o, { get: (t, k) => t[k] || (() => p) }); return p;
  }
}
const chain = (t) => new Proxy(t, { get: (x, k) => (k in x ? (typeof x[k] === 'function' ? x[k].bind(x) : x[k]) : () => {}) });
class Book {
  constructor(name, id) { this.id = id; this.name = name; this.s = []; books[id] = this; }
  getId() { return this.id; } getName() { return this.name; } getUrl() { return `https://docs.google.com/spreadsheets/d/${this.id}/edit`; }
  getSheets() { return this.s.map(chain); } getSheetByName(x) { const s = this.s.find(y => y.name === x); return s ? chain(s) : null; }
  insertSheet(x) { const s = new Sheet(x); this.s.push(s); return chain(s); } deleteSheet() {} setActiveSheet() {} moveActiveSheet() {} addEditor() {}
}
const newBook = (name) => new Book(name, ('BOOK' + ++n).padEnd(30, 'x'));
const props = {}, cache = {}; let locked = 0;
const g = { console, JSON, Math, Date, RegExp, Object, String, Number, Array, Error, parseInt, encodeURIComponent,
  SpreadsheetApp: { openById: id => { if (!books[id]) throw new Error('no book ' + id); return books[id]; }, create: x => { const b = newBook(x); b.insertSheet('Sheet1'); return b; }, flush() {}, WrapStrategy: {}, BorderStyle: {}, ProtectionType: {} },
  PropertiesService: { getScriptProperties: () => ({ getProperties: () => ({ ...props }), getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, setProperties: o => Object.assign(props, o) }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, removeAll: l => l.forEach(k => delete cache[k]) }) },
  LockService: { getScriptLock: () => ({ waitLock() { if (locked) throw new Error('nested lock'); locked = 1; }, tryLock: () => true, releaseLock() { locked = 0; } }) },
  Utilities: { formatDate: (d, z, f) => { const s = new Date(d.getTime() + 72e5).toISOString(); if (f === 'dd/MM/yyyy HH:mm:ss') return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) + ' ' + s.slice(11, 19); return f.includes('HH') ? s.slice(0, 16).replace('T', ' ') : s.slice(0, 10); }, getUuid: () => crypto.randomUUID(), computeDigest: (a, s) => [...String(s)].map(x => x.charCodeAt(0)), base64EncodeWebSafe: x => Buffer.from(x).toString('base64url'), DigestAlgorithm: {}, newBlob: () => { throw new Error('x'); }, sleep() {} },
  ContentService: { createTextOutput: t => ({ setMimeType: () => t }), MimeType: {} }, Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@gie.xyz' }) },
  DriveApp: { getFileById: () => ({ setOwner() {}, getDateCreated: () => new Date() }) }, UrlFetchApp: { fetch: () => { throw new Error('offline'); } }, ScriptApp: { getProjectTriggers: () => [] }, Logger: { log() {} } };
vm.createContext(g);
export const run = code => vm.runInContext(code, g);
export const load = files => files.forEach(f => vm.runInContext(read(f), g, { filename: f }));
export { Sheet, Book, newBook, books, props, cache, g };
