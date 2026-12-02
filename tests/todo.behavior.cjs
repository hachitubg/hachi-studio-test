const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// A deliberately small DOM/storage double. Playwright covers real browser behavior.
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const app = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const key = 'hachi-todo-v1';

class Element {
  constructor(doc, tag) {
    Object.assign(this, {
      doc, tag, children: [], attrs: {}, events: {}, dataset: {},
      textContent: '', hidden: false, value: '',
    });
  }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  get firstElementChild() { return this.children[0]; }
  get lastElementChild() { return this.children.at(-1); }
  focus() { this.doc.activeElement = this; }
  select() {}
  setAttribute(k, v) { this.attrs[k] = v; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(k, f) { (this.events[k] ??= []).push(f); }
  closest(q) {
    return q === 'button[data-filter]' && this.tag === 'button' &&
      this.dataset.filter ? this : null;
  }
  dispatch(k, extra = {}) {
    for (const f of this.events[k] ?? []) {
      f({ target: this, preventDefault() {}, ...extra });
    }
  }
  querySelectorAll(q) {
    const action = q.startsWith('[data-action=') ? q.split('"')[1] : null;
    const match = el => action ? el.dataset.action === action : el.tag === q;
    return this.children.flatMap(el => [
      ...(match(el) ? [el] : []), ...el.querySelectorAll(q),
    ]);
  }
  querySelector(q) { return this.querySelectorAll(q)[0] ?? null; }
}

function boot(map = new Map(), denyWrite = false) {
  const document = { createElement(tag) { return new Element(this, tag); } };
  const elements = {};
  for (const id of [
    'task-list', 'task-title', 'filters', 'storage-error', 'write-conflict', 'undo-notice',
    'summary', 'progress', 'empty', 'status', 'add-form', 'add-error', 'undo',
  ]) elements[id] = document.createElement(id);

  elements.empty.append(document.createElement('strong'), document.createElement('span'));
  for (const name of ['all', 'active', 'done']) {
    const button = document.createElement('button');
    button.dataset.filter = name;
    elements.filters.append(button);
  }
  function find(root, id) {
    for (const el of root.children) {
      if (el.id === id) return el;
      const nested = find(el, id);
      if (nested) return nested;
    }
  }
  document.getElementById = id => elements[id] ?? find(elements['task-list'], id);
  const localStorage = {
    getItem(k) { return map.get(k) ?? null; },
    setItem(k, v) {
      if (denyWrite) throw new Error('Storage denied');
      map.set(k, v);
    },
  };
  new Function('document', 'localStorage', 'window', app)(
    document, localStorage, {
      confirm: () => true,
      addEventListener() {},
      navigator: { locks: { request: (_name, callback) => Promise.resolve().then(callback) } },
    },
  );

  return {
    document, elements, map,
    get stored() { return JSON.parse(map.get(key) ?? '[]'); },
    get rows() { return elements['task-list'].children; },
    get draft() { return document.getElementById('edit-title')?.value; },
    wait: () => new Promise(resolve => setImmediate(resolve)),
    async add(value) {
      elements['task-title'].value = value;
      elements['add-form'].dispatch('submit');
      await this.wait();
    },
    filter(name) {
      elements.filters.dispatch('click', {
        target: elements.filters.children.find(el => el.dataset.filter === name),
      });
    },
    action(title, action) {
      const id = this.stored.find(item => item.title === title)?.id;
      return this.rows.find(el => el.dataset.id === id)
        ?.querySelector('[data-action="' + action + '"]');
    },
    editDraft(value) {
      const input = document.getElementById('edit-title');
      input.value = value;
      input.dispatch('input');
    },
    async submitEdit() {
      this.rows.find(el => el.firstElementChild.tag === 'form')
        .firstElementChild.dispatch('submit');
      await this.wait();
    },
  };
}

function check(ok, description) {
  assert.ok(ok, description);
  console.log('PASS ' + description);
}

async function run() {
  const b = boot();
  check(!b.rows.length && !b.elements.empty.hidden, 'initial empty state');
  await b.add('   ');
  check(!b.rows.length && !b.elements['add-error'].hidden, 'blank add rejected');
  await b.add('  Alpha  ');
  await b.add('Beta');
  check(b.stored.length === 2 && b.stored[1].title === 'Alpha', 'add, trim and persist');

  b.action('Alpha', 'edit').dispatch('click');
  b.editDraft('   ');
  await b.submitEdit();
  check(b.stored[1].title === 'Alpha' &&
    !b.document.getElementById('edit-error').hidden, 'blank edit rejected');

  b.editDraft('Đã sửa');
  const beta = b.action('Beta', 'toggle');
  beta.checked = true;
  beta.dispatch('change');
  await b.wait();
  check(b.draft === 'Đã sửa' && b.stored[0].done &&
    b.elements.summary.textContent === '1 / 2 việc đã xong',
  'toggle and progress retain another task draft');

  b.action('Beta', 'delete').dispatch('click');
  await b.wait();
  check(b.draft === 'Đã sửa' && b.stored.length === 1, 'delete retains another task draft');
  b.filter('done');
  check(b.draft === undefined && !b.rows.length, 'filter hides draft');
  b.filter('all');
  check(b.draft === 'Đã sửa', 'return filter restores draft');
  await b.submitEdit();
  check(b.stored[0].title === 'Đã sửa', 'save exact draft and persist');

  b.elements.undo.dispatch('click');
  await b.wait();
  check(b.stored.length === 2 && b.stored[0].title === 'Beta' && b.stored[0].done,
    'undo restores task and completion state');

  const reboot = boot(b.map);
  check(reboot.rows.length === 2 && reboot.action('Beta', 'toggle').checked,
    'reload rehydrates state');
  reboot.action('Beta', 'delete').dispatch('click');
  await reboot.wait();
  check(boot(b.map).rows.length === 1, 'deletion survives reload');

  const denied = boot(new Map(), true);
  await denied.add('Unsaved');
  check(denied.rows.length === 1 && !denied.elements['storage-error'].hidden &&
    denied.stored.length === 0, 'storage denial warns while memory remains usable');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
