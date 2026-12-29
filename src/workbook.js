/*
 * 3D打印耗材管家 | 只读工作簿适配器
 * The only public operation accepts bytes. No file handles, storage, URL requests,
 * formula evaluation or workbook writes are performed by this module.
 */
(() => {
  'use strict';
  const MiB = 1024 * 1024;
  const UTF8 = new TextDecoder('utf-8', { fatal: true });
  const R_ID = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const fail = message => { throw new Error(message); };
  const damaged = () => fail('Excel 文件不完整或正在保存，请稍后重试。');
  const children = (node, name) => node.getElementsByTagNameNS('*', name);
  const rid = node => node.getAttributeNS(R_ID, 'id') || node.getAttribute('r:id') ||
    [...node.attributes].find(a => a.localName === 'id')?.value;
  const crcTable = Uint32Array.from({length: 256}, (_, i) => {
    for (let bit = 0; bit < 8; bit++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1;
    return i >>> 0;
  });

  // Bound both advertised and actual expansion. Ignore all parts that are not used.
  function openPackage(input) {
    const bytes = ArrayBuffer.isView(input)
      ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
      : new Uint8Array(input);
    if (bytes.length > 48 * MiB) fail('文件超过 48 MB，请选择耗材整理表。');
    if (bytes.length < 22) damaged();
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = i => dv.getUint16(i, true);
    const u32 = i => dv.getUint32(i, true);
    if (u32(0) === 0xe011cfd0) fail('请在 Excel 中另存为未加密的 .xlsx 文件。');
    if (u32(0) !== 0x04034b50) fail('请选择完整的 .xlsx 文件。');
    let end = bytes.length - 22;
    const lower = Math.max(0, end - 65535);
    while (end >= lower && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--;
    if (end < lower) damaged();
    let pos = u32(end + 16);
    const count = u16(end + 10);
    if (count > 4096 || u16(end + 4) || u16(end + 6)) fail('此文件的压缩结构暂不支持。');
    if (u16(end + 8) !== count || pos + u32(end + 12) !== end) damaged();
    const table = new Map();
    for (let i = 0; i < count; i++) {
      if (pos + 46 > end || u32(pos) !== 0x02014b50) damaged();
      const offset = u32(pos + 42), length = u16(pos + 28);
      const start = pos + 46, next = start + length + u16(pos + 30) + u16(pos + 32);
      if (next > end || offset + 30 > end) damaged();
      const path = UTF8.decode(bytes.subarray(start, start + length));
      if (table.has(path) || /(^|\/)\.\.(\/|$)/.test(path)) damaged();
      if (u16(pos + 8) & 1) fail('请先在 Excel 中另存为未加密的 .xlsx 文件。');
      table.set(path, {offset, method:u16(pos + 10), crc:u32(pos + 16),
        packed:u32(pos + 20), size:u32(pos + 24)});
      pos = next;
    }
    if (pos !== end) damaged();
    const used = new Set();
    let remaining = 96 * MiB;
    async function xml(path) {
      const part = table.get(path);
      if (!part || used.has(path)) damaged();
      used.add(path);
      const {offset, packed, size, method, crc} = part;
      if (size > 20 * MiB || size > remaining) fail('工作表数据量过大，请检查是否有异常填充。');
      remaining -= size;
      if (u32(offset) !== 0x04034b50 || u16(offset + 8) !== method) damaged();
      const head = offset + 30, tail = head + u16(offset + 26);
      const start = tail + u16(offset + 28);
      if (start + packed > end || UTF8.decode(bytes.subarray(head, tail)) !== path) damaged();
      let raw = bytes.subarray(start, start + packed);
      if (method === 8) {
        let unpacker;
        try { unpacker = new DecompressionStream('deflate-raw'); }
        catch { fail('当前浏览器无法解压 Excel，请使用新版 Chrome 或 Edge。'); }
        const reader = new Blob([raw]).stream().pipeThrough(unpacker).getReader();
        const data = new Uint8Array(size);
        let actual = 0;
        try {
          for (;;) {
            const {done, value} = await reader.read();
            if (done) break;
            if (actual + value.byteLength > size) { await reader.cancel(); damaged(); }
            data.set(value, actual);
            actual += value.byteLength;
          }
        } catch { damaged(); }
        if (actual !== size) damaged();
        raw = data;
      } else if (method !== 0 || raw.length !== size) damaged();
      let crc32 = -1;
      for (let i = 0; i < size; i++) crc32 = (crc32 >>> 8) ^ crcTable[(crc32 ^ raw[i]) & 255];
      if ((~crc32 >>> 0) !== crc) damaged();
      const str = UTF8.decode(raw);
      if (/<!DOCTYPE|<!ENTITY/i.test(str)) fail('工作簿的 XML 声明不受支持。');
      const doc = new DOMParser().parseFromString(str, 'application/xml');
      if (children(doc, 'parsererror').length) damaged();
      return doc;
    }
    return {xml, has:path => table.has(path)};
  }

  function resolvePart(path, target) {
    if (!target || /^[a-zA-Z]+:|\\|^\/\//.test(target)) damaged();
    const segments = target.startsWith('/') ? [] : path.split('/').slice(0,-1);
    for (const part of target.split('/')) {
      if (part === '' || part === '.') continue;
      if (part === '..') { if (!segments.length) damaged(); segments.pop(); }
      else segments.push(part);
    }
    return segments.join('/');
  }
  async function relationships(zip, path) {
    const relPath = path.replace(/([^/]+)$/, '_rels/$1.rels');
    const refs = new Map();
    if (!zip.has(relPath)) return refs;
    const doc = await zip.xml(relPath);
    for (const node of children(doc, 'Relationship')) {
      const id = node.getAttribute('Id');
      if (!id || refs.has(id)) damaged();
      refs.set(id, node.getAttribute('Target') || '');
    }
    return refs;
  }
  const normal = v => (v || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  const decodeText = s => s.replace(/_x([\da-f]{4})_/ig, (_, hex) =>
    String.fromCharCode(parseInt(hex, 16))).replace(/\r\n?/g, '\n');
  function richText(el) {
    let out = '';
    for (const node of el.children) {
      if (node.localName === 't') out += node.textContent;
      if (node.localName === 'r') {
        for (const run of node.children) if (run.localName === 't') out += run.textContent;
      }
    }
    return decodeText(out);
  }
  function webLink(s) {
    if (!s || !/^https?:\/\//i.test(s) || /[\u0000-\u001f]/.test(s)) return '';
    try {
      const url = new URL(s);
      return url.hostname && !url.username && !url.password ? s : '';
    } catch { return ''; }
  }
  function cellValue(node, strings) {
    const type = node.getAttribute('t');
    const raw = [...node.children].find(c => c.localName === (type === 'inlineStr' ? 'is' : 'v'));
    if (!raw) return null;
    let value = raw.textContent;
    if (type === 's') {
      if (!/^\d+$/.test(value) || +value >= strings.length) damaged();
      value = strings[+value];
    } else if (type === 'inlineStr') value = richText(raw);
    else if (type === 'str') value = decodeText(value);
    return value.trim() || null;
  }

  // Every value is addressed by its heading, not its physical column.
  // The original row numbers stay available for references back into Excel.
  function tableRows(name, doc, strings, refs, fields, optional) {
    const links = new Map();
    for (const el of children(doc, 'hyperlink')) {
      const addr = el.getAttribute('ref')?.replaceAll('$', '').split(':')[0];
      const dest = refs.get(rid(el)) || el.getAttribute('location');
      if (addr && dest) links.set(addr, dest);
    }
    const body = children(doc, 'sheetData')[0];
    if (!body || body.childElementCount > 60000) fail('请检查「' + name + '」的数据范围。');
    const fieldNames = new Map();
    for (const [field, titles] of Object.entries(fields)) {
      for (const title of [titles].flat()) fieldNames.set(normal(title), field);
    }
    const rows = [];
    let cols = null, lastRow = 0;
    for (const line of body.children) {
      if (line.localName !== 'row') continue;
      const num = +(line.getAttribute('r') || lastRow + 1);
      if (!Number.isInteger(num) || num <= lastRow || num > 1048576) damaged();
      lastRow = num;
      const head = new Map(), record = {row:num, link:{}, location:{}, formula:{}};
      let populated = false;
      for (const c of line.children) {
        if (c.localName !== 'c') continue;
        const addr = c.getAttribute('r');
        const column = addr?.match(/^[A-Z]{1,3}/)?.[0];
        if (!column) damaged();
        if (!cols) {
          const k = fieldNames.get(normal(cellValue(c, strings)));
          if (k) head.set(column, k);
          continue;
        }
        const key = cols.get(column);
        if (!key) continue;
        const value = cellValue(c, strings);
        record[key] = value;
        if (value != null) populated = true;
        const formula = c.firstElementChild?.localName === 'f' ? c.firstElementChild.textContent : null;
        if (formula != null) record.formula[key] = formula;
        const literal = formula?.match(/^\s*(?:_xlfn\.)?HYPERLINK\(\s*"([^"]+)"/i)?.[1];
        const target = links.get(addr);
        if (target) record.location[key] = target;
        if (target || literal || /^https?:\/\//i.test(value || '')) {
          record.link[key] = webLink(target || literal || value);
        }
      }
      if (!cols) {
        if (head.size < 2 && num <= 20) continue;
        const present = new Set(head.values());
        if (present.size !== head.size) fail('「' + name + '」有重复表头，请核对列名。');
        const missing = Object.keys(fields).filter(k => !optional.includes(k) && !present.has(k));
        if (missing.length) fail('「' + name + '」缺少列「' + [fields[missing[0]]].flat()[0] + '」。');
        cols = head;
      } else if (populated) rows.push(record);
    }
    if (!cols || !rows.length) fail('「' + name + '」没有可读取的数据。');
    return rows;
  }

  const catalogFields = {
    brand:'品牌', type:'类型', series:'耗材系列', shelf:'货架展示价（元）', price:'已核线材价（元）',
    detail:'价格对应规格', nozzle:'喷嘴温度（℃）', bed:'热床温度（℃）',
    plate:['打印板适配（点选看依据）','打印板适配'], features:'特点与用途',
    ht:'AMS HT', pro:'AMS 2 Pro', p2s:'P2S', h2d:'H2D', h2c:'H2C', h3c:'H3C',
    tip:'喷嘴尺寸与材质', note:'适用条件与价格备注', product:'商品或商品记录', tech:'技术资料',
    score:'吸湿评分（满分100）', basis:'吸湿评分依据'
  };
  const offerFields = {
    brand:'品牌', series:'耗材系列', channel:'渠道', color:'颜色或组合', code:'色号', pack:'包装',
    price:'规格价(元)', weight:'净重(g)', original:'优惠前(元)', coupon:'首单减(元)', detail:'条件及说明',
    date:'报价日期', product:'商品链接', previous:'原同规格价', productId:'商品编号', skuId:'规格编号', repeat:['复购价(元)','常规购买价(元)','复购价']
  };
  const shadeFields = {brand:'品牌', series:'耗材系列', color:'中文颜色名', code:'色号或厂商SKU', hex:'色值（含透明度）'};
  const variantFields = {
    series:['系列细分（可搜索）','系列细分'], color:'颜色', code:['官方色号','色号或厂商SKU','色号'],
    product:['颜色商品链接','商品或选色页'], weight:['净重','净重(g)']
  };
  const scoreFields = {
    brand:'品牌', series:'耗材系列', score:'吸湿评分（满分100）', basis:'评分依据',
    measured:'本型号吸湿率', reference:'参考材料吸湿率'
  };
  const seriesKey = r => r.brand + '｜' + r.series;
  const compact = a => { while (a.length && a[a.length-1] == null) a.pop(); return a; };
  function necessary(row, table, names) {
    for (const name of names) if (!row[name]) fail('「' + table + '」第 ' + row.row + ' 行信息不完整。');
  }
  function numeric(value, row, label) {
    if (!value || /^(?:—|-|无|未知|不适用|未提供|待核.*|暂无.*|未核.*)$/.test(value)) return null;
    const raw = value.normalize('NFKC').replace(/^[¥￥]\s*/, '').replace(/,/g,'');
    if (!/^\+?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d{1,3})?$/i.test(raw) || !Number.isFinite(+raw)) {
      fail('第 ' + row + ' 行的' + label + '格式有误，请核对 Excel。');
    }
    return +raw;
  }
  function identifier(value) {
    if (!value) return null;
    if (/^\d+(?:\.\d+)?e[+-]?\d+$/i.test(value) && Number.isSafeInteger(+value)) return String(+value);
    return value;
  }
  function reportDate(value, base1904) {
    if (!value) return null;
    if (/^\d{1,6}(\.\d+)?$/.test(value)) {
      const stamp = Date.UTC(base1904 ? 1904 : 1899, base1904 ? 0 : 11, base1904 ? 1 : 30);
      return new Date(stamp + Math.floor(+value) * 86400000).toISOString().slice(0,10);
    }
    const m = value.match(/^(\d{4})[-./年](\d{1,2})[-./月](\d{1,2})(?:日|[T ].*)?$/);
    return m ? m[1] + '-' + m[2].padStart(2,'0') + '-' + m[3].padStart(2,'0') : value;
  }
  function scoreValue(v, row) {
    if (v == null) return null;
    if (/^\d+(?:\.\d+)?$/.test(v) && +v <= 100) return +v;
    if (v === '不适用' || /^待核/.test(v)) return v;
    fail('请核对第 ' + row + ' 行的吸湿评分，范围为 0 至 100。');
  }

  async function read(input) {
    const zip = openPackage(input);
    const wbPath = 'xl/workbook.xml';
    if (!zip.has(wbPath)) fail('该文件不是标准 Excel 工作簿。');
    const wb = await zip.xml(wbPath);
    const defs = await relationships(zip, wbPath);
    const date1904 = /^(1|true)$/i.test(children(wb,'workbookPr')[0]?.getAttribute('date1904') || '');
    const sheets = new Map();
    for (const sheet of children(wb, 'sheet')) {
      const name = sheet.getAttribute('name');
      if (!name || sheets.has(name)) damaged();
      sheets.set(name, resolvePart(wbPath, defs.get(rid(sheet))));
    }
    const mandatory = ['耗材总览','规格报价','品牌色卡'];
    for (const name of mandatory) {
      if (!sheets.has(name)) fail('工作簿缺少「' + name + '」，请选择 3D打印耗材整理表。');
    }

    const strings = [];
    if (zip.has('xl/sharedStrings.xml')) {
      const doc = await zip.xml('xl/sharedStrings.xml');
      for (const si of children(doc,'si')) strings.push(richText(si));
    }
    async function rows(name, fields, linked = true, optional = []) {
      const path = sheets.get(name);
      const refs = linked ? await relationships(zip, path) : new Map();
      return tableRows(name, await zip.xml(path), strings, refs, fields, optional);
    }

    // A price belongs to its offer row, never to every color of a series.
    const offers = [], bySeries = new Map();
    let asof = '';
    const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    for (const r of await rows('规格报价', offerFields, true, ['repeat'])) {
      necessary(r, '规格报价', ['brand','series','channel']);
      const price = numeric(r.price, r.row, '规格价');
      const weight = numeric(r.weight, r.row, '净重');
      if (r.formula.price != null && r.price == null) fail('规格报价第 ' + r.row + ' 行缺少计算结果，请在 Excel 中计算并保存。');
      const date = reportDate(r.date, date1904);
      if (date && /^\d{4}-\d\d-\d\d$/.test(date) && date > asof && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date) && Date.parse(date) <= today) asof = date;
      const product = r.link.product || r.link.price || '';
      const offer = [r.row, r.brand, r.series, r.channel, r.color ?? null, r.code ?? null, r.pack ?? null,
        price, weight || null, numeric(r.coupon, r.row, '首单优惠'), r.detail ?? null, date,
        numeric(r.previous, r.row, '原同规格价'), product];
      if (r.formula.repeat != null && r.repeat == null) fail('规格报价第 ' + r.row + ' 行缺少复购价计算结果，请计算后保存。');
      if (r.original || r.productId || r.skuId || r.repeat) {
        offer.push(numeric(r.original, r.row, '优惠前价格'), identifier(r.productId), identifier(r.skuId), numeric(r.repeat, r.row, '复购价'));
      }
      offers.push(offer);
      const id = seriesKey(r);
      if (!bySeries.has(id)) bySeries.set(id, []);
      bySeries.get(id).push(offer);
    }

    const rawItems = await rows('耗材总览', catalogFields);
    // Some editors drop all cached formula results when resaving. For the
    // workbook's known lookup only, recover scores by brand and series.
    const scores = new Map();
    if (rawItems.some(r => (!r.score && r.formula.score != null) ||
      (!r.basis && r.formula.basis != null)) && sheets.has('吸水能力评分')) {
      const scoreRows = await rows('吸水能力评分', scoreFields, false);
      let limit = null;
      if (scoreRows.some(r => !r.score) && sheets.has('吸湿评分说明')) {
        const doc = await zip.xml(sheets.get('吸湿评分说明'));
        for (const cell of children(doc,'c')) {
          if (cell.getAttribute('r') === 'D6') { limit = numeric(cellValue(cell, strings), 6, '评分上限'); break; }
        }
      }
      for (const r of scoreRows) {
        let score = scoreValue(r.score, r.row);
        if (score == null && limit > 0 && r.formula.score != null &&
          (!r.formula.score || /SQRT\(/i.test(r.formula.score))) {
          const a = numeric(r.measured, r.row, '吸湿率'), b = numeric(r.reference, r.row, '参考吸湿率');
          score = a == null && b == null ? '不适用' : Math.round(100 * Math.sqrt(Math.min(1, Math.max(a || 0, b || 0) / limit)));
        }
        scores.set(seriesKey(r), {score, basis:r.basis});
      }
    }

    const items = [], series = new Set();
    for (const r of rawItems) {
      necessary(r, '耗材总览', ['brand','series']);
      const id = seriesKey(r);
      if (series.has(id)) fail('「耗材总览」第 ' + r.row + ' 行的品牌与系列重复，请检查。');
      series.add(id);
      const pointer = r.location.price?.match(/^#?'?规格报价'?!\$?[A-Z]{1,3}\$?(\d+)$/i);
      const at = pointer ? +pointer[1] : 0;
      const product = r.link.product || '';
      const candidates = bySeries.get(id) || [];
      const linked = product ? candidates.filter(o => o[13] === product) : [];
      // A unique SKU link survives reordering. Never use a stale row as a
      // tiebreaker for several offers. A series page may differ from its only quote.
      const sku = product && [...new URL(product).searchParams.keys()].some(k => k.toLowerCase() === 'skuid');
      const pool = linked.length ? linked : sku ? [] : candidates;
      const exact = r.detail ? pool.filter(o => o[10] === r.detail) : [];
      const priced = exact.filter(o => o[7] != null);
      // The three-sheet template matches the total's spec text to the quote's
      // detail column. Never take a number from a cached total in lieu of a quote.
      let ref = 0;
      if (priced.length === 1) ref = priced[0][0];
      else if (exact.length === 1) ref = exact[0][0];
      else if (linked.length === 1 && (sku || !r.detail || pointer)) ref = linked[0][0];
      else if (pool.length === 1 && (pool[0][0] === at || (!r.detail && !r.location.price))) ref = pool[0][0];
      // Several rows with the same nominal specification can differ by source,
      // condition and date. Only use this subset to identify the specification.
      const scope = exact.length ? exact : linked.length ? linked : (!r.detail && !r.location.price ? pool : []);
      const fallback = scores.get(id);
      const score = scoreValue(r.score, r.row) ?? fallback?.score ?? null;
      const basis = r.basis ?? fallback?.basis ?? null;
      if (score === null && r.formula.score != null) fail('耗材总览第 ' + r.row + ' 行缺少评分结果，请在 Excel 中计算并保存。');
      items.push([r.row, r.brand, r.series, r.type ?? null, numeric(r.price, r.row, '已核线材价'),
        r.detail ?? null, r.nozzle ?? null, r.bed ?? null, r.plate ?? null, r.features ?? null,
        r.ht ?? null, r.pro ?? null, r.p2s ?? null, r.h2d ?? null, r.h2c ?? null, r.h3c ?? null,
        score, r.tip ?? null, r.note ?? null, basis, ref, product, r.link.tech || '', numeric(r.shelf, r.row, '展示价'), scope.map(o => o[0])]);
    }
    const shades = [];
    for (const r of await rows('品牌色卡', shadeFields, false)) {
      necessary(r, '品牌色卡', ['brand','series','color']);
      shades.push(compact([r.brand, r.series, r.color, r.code ?? null, r.hex ?? null]));
    }
    const variants = [], dedicated = new Set();
    for (const name of sheets.keys()) {
      if (!name.endsWith('分类分色')) continue;
      const brand = name.slice(0,-4);
      if (!brand) continue;
      for (const r of await rows(name, variantFields, true, ['weight'])) {
        dedicated.add(brand + '｜' + r.series);
        necessary(r, name, ['series','color']);
        variants.push([brand, r.series, r.color, r.code ?? null, r.weight ?? null, r.row, r.link.product || '']);
      }
    }
    // A three-sheet template also works for new brands without extra sheets.
    // An unpriced shade stays in the palette and never inherits a neighbour's price.
    const derived = new Map();
    function addColor(brand, name, color, code, link) {
      if (!color || dedicated.has(brand + '｜' + name)) return;
      const key = JSON.stringify([brand, name, code ? ['code',code.toLowerCase()] : ['name',color]]);
      const existing = derived.get(key);
      if (existing) {
        if (!existing[6] && link) existing[6] = link;
        return;
      }
      const row = [brand, name, color, code ?? null, null, derived.size + 1, link || ''];
      derived.set(key, row);
      variants.push(row);
    }
    for (const [b,n,c,k] of shades) addColor(b,n,c,k,'');
    for (const o of offers) addColor(o[1],o[2],o[4],o[5],o[13]);
    return {items, offers, shades, variants, asof};
  }
  globalThis.FilamentWorkbook = Object.freeze({read});
})();
