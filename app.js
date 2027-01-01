import { plannerHtml, plannerBind, plannerInit, plannerSummaryHtml } from './menu/planner.js?v=b15';
import { featuresInit, ensureData, linkCarOps, CAR_CATEGORY, finTabHtml, isFinExtraTab, FIN_TABS, dashTop, cushionHtml, cushionGoalRow, categoryLimitInfo, extraReminders,
  viewLists, FEATURE_ADD, FEATURE_ACTIONS, logEvent,
  remView, pendingIncomes, pendingIncomeHtml, EXTRA_ADD, EXTRA_ACTIONS_ALL } from './features.js?v=c14';
import { api, authEnabled, signIn, signOutLocal, validToken, getSession, setAuthLostHandler, economyMode } from './api.js?v=c3';
import { createSync, allOps, isClosed } from './store.js?v=c10';
import { iso, todayIso, daysBetween, upcoming, monthSummary, goalPct } from './core.js?v=c4';

// ---------- помощники ----------
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const read = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const save = () => {
  // Операция, добавленная в закрытый месяц, сразу уходит в его итоги.
  if (SYNC && SYNC.tidy(S)) toast('Месяц закрыт: операция добавлена в его итоги');
  S.updatedAt = Date.now();
  write('as.data', S);
  schedulePush();
};
const money = (n) => `${Math.round(Number(n) || 0).toLocaleString('ru-RU')} ${S.settings.currency}`;
const fmtDate = (s) => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
const monthName = (ym) => { const [y, m] = ym.split('-'); return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }); };
const shiftMonth = (ym, k) => { const d = new Date(ym + '-01T00:00'); d.setMonth(d.getMonth() + k); return iso(d).slice(0, 7); };
const personName = (id) => (S.people.find((p) => p.id === id) || {}).name || '';
const personOpts = () => [['', 'Общее'], ...S.people.map((p) => [p.id, p.name])];
const catAll = () => [...new Set([...S.categories.expense, ...S.categories.income])].map((c) => [c, c]);
const need = (o, keys) => keys.every((k) => o[k] !== '' && o[k] !== undefined && !(typeof o[k] === 'number' && isNaN(o[k])));
const safeUrl = (u) => (/^https?:\/\//.test(u || '') ? esc(u) : '');

// Иконки: один набор линий, один стиль.
const ICON = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  menu: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M17 21V3c-2 1-3 3-3 6s1 4 3 4"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  dots: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  car: '<path d="M5 16v-5l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/><circle cx="7.5" cy="16" r="1.5"/><circle cx="16.5" cy="16" r="1.5"/>',
  house: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  play: '<path d="M7 5l12 7-12 7z"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8c-2-4-6-4-6-1s6 1 6 1zM12 8c2-4 6-4 6-1s-6 1-6 1z"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="M9 21l2-6 3 2v5M8 10l2-3 4 1 2 4M11 14l-2 2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6h14v-6"/>',
  idea: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>'
};
const svg = (name, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
const X = svg('x', 18);

function toast(msg, ms = 1800) {
  document.querySelectorAll('.toast').forEach((x) => x.remove()); // новое сообщение заменяет предыдущее
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

// ---------- тема ----------
// Тема хранится на устройстве (как и «Кто вы»), а не в данных семьи.
function applyTheme(mode) {
  const dark = mode === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#141a16' : '#2f5d50';
}

// ---------- состояние ----------
let S = null;
let ME = null;
let SEC = 'dash';
let FIN_MONTH = todayIso().slice(0, 7);
let FIN_TAB = 'ops';
let OPS_EXPANDED = false;
let GOAL_KIND = 'all';
let REC_KIND = 'expense';

// Разделы: нижняя панель (5 пунктов) и разделы внутри «Ещё».
const SECTIONS = [
  ['dash', 'Главная'], ['menu', 'Меню'], ['fin', 'Финансы'], ['goals', 'Цели'],
  ['rem', 'Напоминания'], ['car', 'Авто']
];
const NAV = [
  ['dash', 'home', 'Главная'], ['menu', 'menu', 'Меню'], ['fin', 'wallet', 'Финансы'],
  ['goals', 'target', 'Цели'], ['more', 'dots', 'Ещё']
];
const MORE_SECTIONS = ['more', 'rem', 'car', 'lists', 'settings'];
const MORE_ITEMS = [['rem', 'calendar', 'Напоминания', 'Свои напоминания и даты'], ['car', 'car', 'Авто', 'Машины, расходы, сроки'],
  ['lists', 'list', 'Списки', 'Покупки и любые списки дел'],
  ['settings', 'gear', 'Настройки', 'Участники, счета, категории, напоминания']];

// ---------- формы ----------
function fieldHtml(f) {
  const id = 'f_' + f.k;
  const val = f.v ?? '';
  if (f.t === 'check') return `<label class="chk"><input type="checkbox" id="${id}" ${f.v ? 'checked' : ''}> ${esc(f.l)}</label>`;
  if (f.t === 'select') {
    return `<label class="field" for="${id}">${esc(f.l)}</label><select id="${id}">${f.opts.map(([v, l]) =>
      `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  }
  if (f.t === 'area') return `<label class="field" for="${id}">${esc(f.l)}</label><textarea id="${id}" rows="2">${esc(val)}</textarea>`;
  const inputmode = f.t === 'number' ? 'decimal' : '';
  return `<label class="field" for="${id}">${esc(f.l)}</label><input id="${id}" type="${f.t || 'text'}" inputmode="${inputmode}" value="${esc(val)}" placeholder="${esc(f.ph || '')}">`;
}

function openForm(title, fields, onSave) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = `<div class="form">${fields.map(fieldHtml).join('')}
    <button class="btn block" id="f-save" style="margin-top:6px">Сохранить</button></div>`;
  $('#modal').classList.remove('hidden');
  $('#f-save').onclick = () => {
    const out = {};
    for (const f of fields) {
      const el = $('#f_' + f.k);
      if (f.t === 'check') out[f.k] = el.checked;
      else if (f.t === 'number') out[f.k] = el.value === '' ? '' : parseFloat(String(el.value).replace(',', '.'));
      else out[f.k] = el.value.trim();
    }
    const err = onSave(out);
    if (err) return toast(err);
    save();
    closeModal();
    render();
  };
}
function closeModal() { $('#modal').classList.add('hidden'); if (renderPending) render(); }

// ---------- общие куски разметки ----------
const liUp = (x) => `<div class="li ${x.overdue ? 'overdue' : ''}">
  <span class="dot ${x.kind}"></span>
  <div class="main"><div class="t">${esc(x.title)}</div>
  <div class="s">${fmtDate(x.date)}${x.personId ? ' · ' + esc(personName(x.personId)) : ''}${x.overdue ? ' · просрочено' : ''}</div></div>
  ${x.amount ? `<div class="amt">${money(x.amount)}</div>` : ''}</div>`;

const goalRow = (g) => `<div class="li" style="display:block">
  <div class="row" style="justify-content:space-between"><span class="t">${esc(g.title)}</span><span class="note">${goalPct(g)}%</span></div>
  <div class="bar"><div style="width:${goalPct(g)}%"></div></div></div>`;

const opRow = (t) => (t.closed ? `<div class="li">
  <div class="main"><div class="t">${esc(t.category)}${t.private ? '<span class="badge-private">личное</span>' : ''}<span class="badge-private">итог</span></div>
  <div class="s">${esc(t.note)}${t.personId ? ' · ' + esc(personName(t.personId)) : ''}</div></div>
  <div class="amt ${t.type === 'income' ? 'inc' : 'exp'}">${t.type === 'income' ? '+' : '−'}${money(t.amount)}</div></div>` : `<div class="li">
  <div class="main"><div class="t">${esc(t.category)}${t.private ? '<span class="badge-private">личное</span>' : ''}</div>
  <div class="s">${fmtDate(t.date)}${t.note ? ' · ' + esc(t.note) : ''}${t.personId ? ' · ' + esc(personName(t.personId)) : ''}${t.carId && carName(t.carId) ? ' · ' + esc(carName(t.carId)) : ''}</div></div>
  <div class="amt ${t.type === 'income' ? 'inc' : 'exp'}">${t.type === 'income' ? '+' : '−'}${money(t.amount)}</div>
  <button class="icon-btn" data-act="editOp" data-id="${t.id}" aria-label="Изменить операцию">${svg('edit', 18)}</button>
  <button class="icon-btn" data-act="del" data-coll="transactions" data-id="${t.id}" aria-label="Удалить">${X}</button></div>`);

// Какой автомобиль подставлять в новые расходы: основной; если основного нет, то единственный активный.
const defaultCarId = () => {
  const act = S.cars.filter((c) => !c.archived);
  const main = act.find((c) => c.main);
  return main ? main.id : act.length === 1 ? act[0].id : '';
};
function bindCarDefault() {
  const cat = $('#f_category');
  const car = $('#f_carId');
  if (!cat || !car) return;
  const type = $('#f_type');
  const label = document.querySelector('label[for="f_carId"]');
  const fill = () => {
    const isCarExpense = cat.value === CAR_CATEGORY && (!type || type.value === 'expense');
    if (label) label.hidden = !isCarExpense;
    car.hidden = !isCarExpense;
    if (isCarExpense && !car.value) car.value = defaultCarId();
  };
  cat.addEventListener('change', fill);
  if (type) type.addEventListener('change', fill);
  fill();
}
// Поле «Автомобиль» в форме операции: только активные автомобили (и текущий автомобиль операции, даже если он в архиве).
const carField = (v) => {
  const list = S.cars.filter((c) => !c.archived || c.id === v);
  return list.length ? [{ k: 'carId', t: 'select', l: 'Автомобиль', opts: [['', 'Без автомобиля'], ...list.map((c) => [c.id, `${c.make} ${c.model}`.trim()])], v }] : [];
};
const CAR_TYPES = { fuel: 'Топливо', service: 'ТО', repair: 'Ремонт', wash: 'Мойка', parking: 'Парковка', fine: 'Штраф', other: 'Прочее' };

// ---------- регулярные платежи: операция появляется только после подтверждения ----------
// Срок платежа в текущем месяце: день из настроек, но не позже последнего дня месяца.
function dueDateOf(r, ym) {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return `${ym}-${String(Math.min(r.day, last)).padStart(2, '0')}`;
}
const payKey = (r, ym) => `${r.id}|${ym}`;

// Платежи, срок которых уже наступил в этом месяце и которые ещё не проведены и не пропущены.
function pendingPayments(today = todayIso()) {
  const ym = today.slice(0, 7);
  const done = S.confirmed || {};
  return S.recurring
    .filter((r) => r.active && dueDateOf(r, ym) <= today && !done[payKey(r, ym)])
    .map((r) => ({ r, ym, date: dueDateOf(r, ym) }));
}

function resolvePayment(rid, ym, status, fact = {}) {
  const r = S.recurring.find((x) => x.id === rid);
  if (!r) return;
  S.confirmed = S.confirmed || {};
  if (status === 'ok') {
    S.transactions.push({
      id: uid(), type: 'expense', amount: fact.amount ?? r.amount, date: fact.date || dueDateOf(r, ym), category: r.category || 'Прочее',
      personId: r.personId || '', private: false,
      note: `Регулярный: ${r.title}`, fromRecurring: r.id,
      ...((r.category || '') === CAR_CATEGORY && defaultCarId() ? { carId: defaultCarId() } : {})
    });
  }
  S.confirmed[payKey(r, ym)] = { status, at: todayIso() };
}

function pendingPaymentsHtml() {
  const list = pendingPayments();
  if (!list.length) return '';
  return `<div class="card pending">
    <div class="setting-title">К подтверждению</div>
    <p class="setting-desc">Проведите платёж, когда он действительно прошёл. Пропущенный в учёт не попадёт.</p>
    ${list.map(({ r, ym, date }) => `<div class="li">
      <div class="main"><div class="t">${esc(r.title)}</div>
      <div class="s">${fmtDate(date)} · ${esc(personName(r.personId) || 'Общее')}</div></div>
      <div class="amt exp">−${money(r.amount)}</div>
      <button class="btn soft" data-act="payOk" data-id="${r.id}" data-ym="${ym}">Провести</button>
      <button class="icon-btn" data-act="paySkip" data-id="${r.id}" data-ym="${ym}" aria-label="Пропустить">${X}</button></div>`).join('')}
  </div>`;
}
function pendingHtml() { return pendingIncomeHtml() + pendingPaymentsHtml(); }

// ---------- графики рассрочки ----------
const paidInstallmentAmount = (p) => (p.records || []).reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
const installmentRemaining = (p) => Math.max(0, (Number(p.amount) || 0) - paidInstallmentAmount(p));
function monthDateAfter(date, months) {
  const [y, m, d] = date.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d, last));
  return iso(target);
}

function installmentCard(d) {
  const payments = d.payments || [];
  const paid = payments.reduce((sum, p) => sum + paidInstallmentAmount(p), 0);
  const total = Number(d.total) || 0;
  const left = Math.max(0, total - paid);
  const complete = payments.filter((p) => installmentRemaining(p) <= 0.009).length;
  const next = payments.map((p, i) => ({ p, i })).filter(({ p }) => installmentRemaining(p) > 0.009)
    .sort((a, b) => String(a.p.date).localeCompare(String(b.p.date)))[0];
  const pct = total > 0 ? Math.min(100, Math.round(paid / total * 100)) : 0;
  const rows = payments.map((p, i) => {
    const due = installmentRemaining(p);
    const records = p.records || [];
    const status = due <= 0.009 ? 'Оплачен' : records.length ? 'Частично оплачен' : p.date < todayIso() ? 'Просрочен' : 'Ожидает оплаты';
    return `<div class="li installment-row">
      <div class="main"><div class="t">Платёж ${i + 1} · ${fmtDate(p.date)}</div>
        <div class="s">${status} · по графику ${money(p.amount)}${records.length ? ` · внесено ${records.map((r) => `${money(r.amount)} (${fmtDate(r.date)})`).join(', ')}` : ''}</div></div>
      ${due > 0.009 ? `<button class="btn soft" data-act="payInstallment" data-id="${d.id}" data-pid="${p.id}">Внести ${money(due)}</button>` : `<span class="pill pill-confirmed">Готово</span>`}
    </div>`;
  }).join('');
  return `<section class="card installment-card">
    <div class="row" style="justify-content:space-between;gap:8px"><div class="setting-title" style="margin:0">${esc(d.title)}</div>
      <button class="icon-btn" data-act="editInstallment" data-id="${d.id}" aria-label="Изменить график">${svg('edit', 18)}</button></div>
    <div class="installment-totals"><div><span>Общая сумма</span><b>${money(total)}</b></div><div><span>Внесено</span><b class="pos">${money(paid)}</b></div><div><span>Осталось</span><b>${money(left)}</b></div></div>
    <div class="goal-track" role="progressbar" aria-label="Внесено ${pct}%" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
    <p class="note">${complete} из ${payments.length} платежей внесено${next ? ` · следующий ${fmtDate(next.p.date)} — ${money(installmentRemaining(next.p))}` : ' · график оплачен'}</p>
    ${rows}</section>`;
}

function installmentsHtml() {
  const list = (S.debts || []).filter((d) => d.kind === 'installment');
  return `<div class="row" style="justify-content:flex-end;margin-bottom:8px"><button class="btn" data-act="addInstallment">+ Рассрочка</button></div>
    ${list.length ? list.map(installmentCard).join('') : '<div class="card empty">Добавьте рассрочку и внесите даты и суммы платежей.</div>'}`;
}

function installmentEditorRow(p, index) {
  const hasRecords = (p.records || []).length > 0;
  return `<div class="installment-edit-row" data-pid="${esc(p.id)}">
    <div class="installment-edit-head"><b>Платёж ${index + 1}</b>
      <button type="button" class="icon-btn" data-remove-plan ${hasRecords ? 'disabled aria-disabled="true"' : ''} aria-label="Удалить платёж">${X}</button></div>
    <label class="field">Дата платежа<input type="date" data-plan-date value="${esc(p.date || '')}"></label>
    <label class="field">Сумма<input type="number" inputmode="decimal" min="0" step="0.01" data-plan-amount value="${p.amount ?? ''}"></label>
    ${hasRecords ? '<p class="note">По этому платежу уже есть внесённые суммы; удалить его нельзя.</p>' : ''}</div>`;
}

function openInstallmentEditor(id = '') {
  const debt = id ? (S.debts || []).find((d) => d.id === id && d.kind === 'installment') : null;
  if (id && !debt) return toast('Рассрочка не найдена');
  const payments = debt ? debt.payments.map((p) => ({ ...p, records: p.records || [] }))
    : Array.from({ length: 6 }, (_, i) => ({ id: uid(), date: monthDateAfter(todayIso(), 3 * (i + 1)), amount: '', records: [] }));
  const expenseCats = S.categories.expense || [];
  const defaultCategory = debt?.category || expenseCats.find((c) => /жиль[её]/i.test(c)) || 'Жильё';
  $('#modal-title').textContent = debt ? 'Изменить рассрочку' : 'Новая рассрочка';
  $('#modal-body').innerHTML = `<div class="form installment-editor">
    <label class="field" for="ins-title">Название</label><input id="ins-title" value="${esc(debt?.title || 'Рассрочка за квартиру')}">
    <label class="field" for="ins-total">Общая сумма долга</label><input id="ins-total" type="number" inputmode="decimal" min="0" step="0.01" value="${debt?.total ?? ''}">
    <label class="field" for="ins-category">Категория расходов</label><select id="ins-category">${[...new Set([...expenseCats, defaultCategory])].map((c) => `<option value="${esc(c)}" ${c === defaultCategory ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <p class="setting-desc">Добавьте даты и суммы. По умолчанию подготовлены 6 дат с интервалом в 3 месяца; их можно изменить. Сумма графика должна равняться общему долгу.</p>
    <div id="ins-plan-rows">${payments.map(installmentEditorRow).join('')}</div>
    <div class="row" style="gap:8px;margin:8px 0"><button type="button" class="btn soft" id="ins-add-row">+ Платёж</button><button type="button" class="btn soft" id="ins-split-total">Распределить сумму поровну</button></div>
    ${debt && payments.some((p) => (p.records || []).length) ? '' : debt ? `<button type="button" class="btn soft" id="ins-delete">Удалить рассрочку</button>` : ''}
    <button type="button" class="btn block" id="ins-save">Сохранить график</button></div>`;
  $('#modal').classList.remove('hidden');
  const root = $('#modal-body');
  const rows = root.querySelector('#ins-plan-rows');
  root.querySelector('#ins-add-row').onclick = () => {
    const dates = [...rows.querySelectorAll('[data-plan-date]')].map((x) => x.value).filter(Boolean).sort();
    const base = dates[dates.length - 1] || todayIso();
    const wrapper = document.createElement('div');
    wrapper.innerHTML = installmentEditorRow({ id: uid(), date: monthDateAfter(base, 3), amount: '', records: [] }, rows.children.length);
    rows.appendChild(wrapper.firstElementChild);
    bindRemove();
  };
  const bindRemove = () => rows.querySelectorAll('[data-remove-plan]').forEach((button) => {
    button.onclick = () => { if (!button.disabled) { button.closest('.installment-edit-row').remove(); renumberRows(); } };
  });
  const renumberRows = () => rows.querySelectorAll('.installment-edit-row').forEach((row, i) => { row.querySelector('b').textContent = `Платёж ${i + 1}`; });
  bindRemove();
  root.querySelector('#ins-split-total').onclick = () => {
    const total = parseFloat(String(root.querySelector('#ins-total').value).replace(',', '.'));
    const amountFields = [...rows.querySelectorAll('[data-plan-amount]')];
    if (!total || total <= 0 || !amountFields.length) return toast('Сначала введите общую сумму долга');
    const cents = Math.round(total * 100);
    const each = Math.floor(cents / amountFields.length);
    let assigned = 0;
    amountFields.forEach((field, i) => {
      const value = i === amountFields.length - 1 ? cents - assigned : each;
      field.value = (value / 100).toFixed(2);
      assigned += value;
    });
  };
  if ($('#ins-delete')) $('#ins-delete').onclick = () => {
    if (!confirm('Удалить этот график рассрочки? История уже внесённых платежей в финансах останется.')) return;
    S.debts = S.debts.filter((d) => d.id !== debt.id);
    save(); closeModal(); render();
  };
  root.querySelector('#ins-save').onclick = () => {
    const title = root.querySelector('#ins-title').value.trim();
    const total = parseFloat(String(root.querySelector('#ins-total').value).replace(',', '.'));
    if (!title || !total || total <= 0) return toast('Укажите название и общую сумму');
    const nextPayments = [...rows.querySelectorAll('.installment-edit-row')].map((row) => {
      const date = row.querySelector('[data-plan-date]').value;
      const amount = parseFloat(String(row.querySelector('[data-plan-amount]').value).replace(',', '.'));
      const old = payments.find((p) => p.id === row.dataset.pid);
      return { id: row.dataset.pid, date, amount, records: old?.records || [] };
    });
    if (!nextPayments.length || nextPayments.some((p) => !p.date || !p.amount || p.amount <= 0)) return toast('Укажите дату и положительную сумму для каждого платежа');
    const scheduled = nextPayments.reduce((sum, p) => sum + p.amount, 0);
    if (Math.round(scheduled * 100) !== Math.round(total * 100)) return toast('Сумма платежей по графику должна совпадать с общим долгом');
    const alreadyPaid = nextPayments.reduce((sum, p) => sum + paidInstallmentAmount(p), 0);
    if (alreadyPaid > total + 0.009 || nextPayments.some((p) => paidInstallmentAmount(p) > p.amount + 0.009)) return toast('Нельзя уменьшить сумму ниже уже внесённой');
    if (debt) Object.assign(debt, { title, total, category: root.querySelector('#ins-category').value, payments: nextPayments });
    else S.debts.push({ id: uid(), kind: 'installment', title, total, category: root.querySelector('#ins-category').value, payments: nextPayments });
    save(); closeModal(); render();
  };
}

function openInstallmentPayment(debtId, paymentId) {
  const debt = S.debts.find((d) => d.id === debtId && d.kind === 'installment');
  const payment = debt && debt.payments.find((p) => p.id === paymentId);
  if (!debt || !payment) return toast('Платёж не найден');
  const due = installmentRemaining(payment);
  const remainingDebt = Math.max(0, Number(debt.total) - debt.payments.reduce((sum, p) => sum + paidInstallmentAmount(p), 0));
  const max = Math.min(due, remainingDebt);
  $('#modal-title').textContent = `Платёж по рассрочке: ${debt.title}`;
  $('#modal-body').innerHTML = `<div class="form">
    <p class="setting-desc">По графику: ${money(payment.amount)} · осталось внести по этому платежу: ${money(due)}.</p>
    <label class="field" for="ins-pay-amount">Фактически внесено</label><input id="ins-pay-amount" type="number" inputmode="decimal" min="0.01" max="${max}" step="0.01" value="${max}">
    <label class="field" for="ins-pay-date">Дата оплаты</label><input id="ins-pay-date" type="date" value="${todayIso()}">
    <button class="btn block" id="ins-pay-save">Записать оплату</button></div>`;
  $('#modal').classList.remove('hidden');
  $('#ins-pay-save').onclick = () => {
    const amount = parseFloat(String($('#ins-pay-amount').value).replace(',', '.'));
    const date = $('#ins-pay-date').value;
    if (!amount || amount <= 0 || amount > max + 0.009 || !date) return toast('Проверьте сумму и дату платежа');
    const recordId = uid();
    const txId = uid();
    payment.records ||= [];
    payment.records.push({ id: recordId, amount, date, txId });
    S.transactions.push({ id: txId, type: 'expense', amount, date, category: debt.category || 'Прочее', personId: '', private: false,
      note: `${debt.title} · платёж ${debt.payments.indexOf(payment) + 1} из ${debt.payments.length}`,
      installmentId: debt.id, installmentPaymentId: payment.id, installmentRecordId: recordId });
    logEvent(`Платёж по рассрочке «${debt.title}»: ${money(amount)}`);
    save(); closeModal(); render();
  };
}

// ---------- разделы ----------
function viewDash() {
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = iso(tomorrowDate);
  const next = upcoming(S, todayIso(), 1).filter((event) => event.date === tomorrow && !event.overdue);
  return `
    ${plannerSummaryHtml()}
    ${dashTop()}
    <div class="tomorrow-card card"><div class="tomorrow-head"><div><div class="eyebrow">Завтра · ${fmtDate(tomorrow)}</div><div class="setting-title">Что впереди</div></div>
      <button class="btn soft" data-act="bell">Все уведомления</button></div>
      ${next.length ? next.slice(0, 1).map(liUp).join('') : '<div class="tomorrow-empty">Пока ничего не запланировано. Можно спокойно выдохнуть.</div>'}</div>
    <div class="home-goals card"><div class="home-goals-head"><div><div class="setting-title">Цели</div></div>
      <button class="btn soft" data-act="sec" data-v="goals">Все цели →</button></div>
      ${cushionGoalRow()}
      ${S.goals.slice(0, 2).map(goalRow).join('')}</div>
    `;
}

function viewFin() {
  const s = monthSummary(S, FIN_MONTH, ME);
  // Прошедший месяц можно закрыть: операции заменяются итогами и перестают занимать место в облаке.
  const rawCount = S.transactions.filter((t) => t.date.startsWith(FIN_MONTH)).length;
  const closeBar = FIN_MONTH >= todayIso().slice(0, 7) ? ''
    : rawCount ? `<div class="row close-bar"><span class="note">${isClosed(S, FIN_MONTH) ? 'Месяц закрыт, есть новые операции' : 'Операций за месяц'}: ${rawCount}</span>
        <button class="btn soft" data-act="closeMonth" data-ym="${FIN_MONTH}">Закрыть месяц</button></div>`
      : isClosed(S, FIN_MONTH) ? `<div class="row close-bar"><span class="pill pill-confirmed">Месяц закрыт</span><span class="note">Хранятся итоги по категориям</span></div>` : '';
  const top = `<div class="fin-monthbar card">
    <button class="icon-btn" data-act="finMonth" data-d="-1" aria-label="Предыдущий месяц">${svg('left', 18)}</button>
    <div><div class="eyebrow">Семейный бюджет</div><strong>${monthName(FIN_MONTH)}</strong></div>
    <button class="icon-btn" data-act="finMonth" data-d="1" aria-label="Следующий месяц">${svg('right', 18)}</button></div>${closeBar}`;
  const net = s.income - s.expense;
  const spendShare = s.income ? Math.min(100, Math.max(0, Math.round(s.expense / s.income * 100))) : 0;
  const stats = `<div class="fin-overview card">
    <div class="fin-net-label">Остаток по операциям за месяц</div><div class="fin-net ${net >= 0 ? 'pos' : 'neg'}">${net >= 0 ? '+' : '−'}${money(Math.abs(net))}</div>
    <div class="fin-stats"><div><span>Доходы</span><b class="pos">${money(s.income)}</b></div><div><span>Расходы</span><b class="neg">${money(s.expense)}</b></div></div>
    <div class="fin-share"><div class="home-spend-track"><i style="width:${spendShare}%"></i></div><span>Расходы составляют ${spendShare}% доходов</span></div></div>`;
  const tabs = `<div class="tabline">${[['ops', 'Операции'], ['rec', 'Регулярные'], ...FIN_TABS]
    .map(([v, l]) => `<button class="${FIN_TAB === v ? 'active' : ''}" data-act="finTab" data-v="${v}">${l}</button>`).join('')}</div>`;

  if (FIN_TAB === 'installments') return top + stats + tabs + installmentsHtml();
  if (isFinExtraTab(FIN_TAB)) return top + stats + tabs + finTabHtml(FIN_TAB, FIN_MONTH);
  let body = '';
  if (FIN_TAB === 'ops') {
    const cats = Object.entries(s.byCategory).sort((a, b) => b[1] - a[1]);
    const lim = categoryLimitInfo(FIN_MONTH);
    const ops = allOps(S)
      .filter((t) => t.date.startsWith(FIN_MONTH) && (!t.private || t.personId === ME))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
      const shownOps = OPS_EXPANDED ? ops : ops.slice(0, 5);
      body += `<div class="card"><div class="setting-title">По категориям</div>
      ${cats.length ? cats.map(([c, v]) => {
        const limit = Number(lim.limits[c]) || 0;
        if (!limit) return `<div style="margin:8px 0">
        <div class="row" style="justify-content:space-between"><span>${esc(c)}</span><b>${money(v)}</b></div>
        <div class="bar"><div style="width:${s.expense ? Math.round((v / s.expense) * 100) : 0}%"></div></div></div>`;
        // Лимит задан: показываем, сколько из него уже израсходовано (личные траты идут в личные лимиты).
        const used = lim.spent[c] || 0;
        const pct = Math.round((used / limit) * 100);
        const cls = pct >= 100 ? 'over' : pct >= 80 ? 'warn' : '';
        return `<div style="margin:8px 0">
        <div class="row" style="justify-content:space-between"><span>${esc(c)}</span><b>${money(v)}</b></div>
        <div class="bar ${cls}" role="progressbar" aria-label="${esc(c)}: использовано ${pct}% лимита" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(pct, 100)}"><div style="width:${Math.min(100, pct)}%"></div></div>
        <div class="note">Лимит ${money(limit)}: использовано ${money(used)} (${pct}%) · ${used > limit ? 'превышение ' + money(used - limit) : 'осталось ' + money(limit - used)}</div></div>`;
      }).join('')
        : '<div class="empty">Расходов нет</div>'}</div>
      <div class="card"><div class="row" style="justify-content:space-between">
        <div class="setting-title">Операции</div><button class="btn" data-act="addOp">+ Операция</button></div>
        ${ops.length ? shownOps.map(opRow).join('') : '<div class="empty">Операций за месяц нет</div>'}
        ${ops.length > 5 ? `<button class="btn soft ops-toggle" data-act="opsToggle" aria-expanded="${OPS_EXPANDED}">${OPS_EXPANDED ? 'Свернуть список' : `Показать все операции · ${ops.length}`}</button>` : ''}</div>`;
  } else if (FIN_TAB === 'rec') {
    body += `<div class="tabline rec-kind-tabs" role="tablist" aria-label="Регулярные операции">
      <button role="tab" aria-selected="${REC_KIND === 'expense'}" class="${REC_KIND === 'expense' ? 'active' : ''}" data-act="recKind" data-v="expense">Расходы</button>
      <button role="tab" aria-selected="${REC_KIND === 'income'}" class="${REC_KIND === 'income' ? 'active' : ''}" data-act="recKind" data-v="income">Доходы</button></div>`;
    if (REC_KIND === 'income') {
      body += pendingIncomeHtml() + finTabHtml('incomes', FIN_MONTH);
    } else {
      const monthly = S.recurring.filter((r) => r.active).reduce((a, r) => a + Number(r.amount), 0);
      body += pendingPaymentsHtml();
      body += `<div class="card"><div class="row" style="justify-content:space-between">
        <div class="setting-title">Регулярные расходы</div><button class="btn" data-act="addRec">+ Расход</button></div>
        ${S.recurring.length ? S.recurring.map((r) => `<div class="li">
          <div class="main"><div class="t">${esc(r.title)}${r.personId ? `<span class="badge-private">${esc(personName(r.personId))}</span>` : ''}</div>
          <div class="s">${r.day}-го числа · ${esc(r.category || '')}${r.active ? '' : ' · на паузе'}</div></div>
          <div class="amt">${money(r.amount)}</div>
          <button class="icon-btn" data-act="editRec" data-id="${r.id}" aria-label="Изменить">${svg('edit', 18)}</button>
          <button class="icon-btn" data-act="toggleRec" data-id="${r.id}" aria-label="${r.active ? 'Пауза' : 'Возобновить'}">${svg(r.active ? 'pause' : 'play', 18)}</button>
          <button class="icon-btn" data-act="del" data-coll="recurring" data-id="${r.id}" aria-label="Удалить">${X}</button></div>`).join('')
          : '<div class="empty">Регулярных расходов нет</div>'}
        <p class="note">Итого в месяц: ${money(monthly)}</p></div>`;
    }
  }
  return top + stats + tabs + body;
}

function goalCard(g) {
  const pct = goalPct(g);
  const left = Math.max(0, (g.target || 0) - (g.saved || 0));
  let perMonth = null;
  if (g.deadline) {
    const months = Math.max(1, Math.ceil(daysBetween(todayIso(), g.deadline) / 30));
    perMonth = left / months;
  }
  return `<article class="goal-card card">
    <div class="goal-card-head"><div class="goal-mark">✦</div><div class="goal-title"><div class="setting-title">${esc(g.title)}</div>
      <div class="note">${personName(g.personId) || 'Общая цель'}${g.deadline ? ' · до ' + fmtDate(g.deadline) : ''}</div></div>
      <button class="icon-btn" data-act="del" data-coll="goals" data-id="${g.id}" aria-label="Удалить">${X}</button></div>
    <div class="goal-amounts"><strong>${money(g.saved)}</strong><span>${pct}%</span></div>
    <div class="goal-track"><i style="width:${pct}%"></i></div>
    <div class="goal-footer"><span>Осталось ${money(left)}${perMonth !== null && left > 0 ? ' · ~' + money(perMonth) + '/мес.' : ''}</span>
      <button class="btn soft" data-act="topUp" data-id="${g.id}">Пополнить +</button></div>
  </article>`;
}

function viewGoals() {
  const tabs = `<div class="tabline">
      <button class="${GOAL_KIND === 'all' ? 'active' : ''}" data-act="goalKind" data-v="all">Цели</button>
      <button class="${GOAL_KIND === 'wish' ? 'active' : ''}" data-act="goalKind" data-v="wish">Вишлист</button></div>`;
  if (GOAL_KIND === 'wish') return tabs + wishHtml();
  const list = S.goals.filter((g) => g.kind !== 'wish');
  return tabs + cushionHtml() + `<div class="row" style="justify-content:flex-end;margin-bottom:8px"><button class="btn" data-act="addGoal">+ Цель</button></div>
    ${list.length ? list.map(goalCard).join('') : '<div class="card empty">Целей этого типа пока нет</div>'}`;
}

// Вишлист внутри «Целей»: желания разделены по тому, чьи они.
function wishHtml() {
  const prio = ['', 'Высокий', 'Средний', 'Низкий'];
  const sorted = (list) => [...list].sort((a, b) => (a.bought - b.bought) || (a.priority - b.priority));
  const known = (id) => S.people.some((p) => p.id === id);
  const groups = [
    ...S.people.map((p) => ({ title: p.name, list: sorted(S.wishes.filter((w) => w.personId === p.id)) })),
    { title: 'Общие', list: sorted(S.wishes.filter((w) => !known(w.personId))) }
  ];
  const row = (w) => `<div class="li">
      <button class="icon-btn" data-act="wishBought" data-id="${w.id}" aria-label="${w.bought ? 'Отметить непокупленным' : 'Отметить купленным'}">${svg(w.bought ? 'check' : 'circle', 18)}</button>
      <div class="main"><div class="t" style="${w.bought ? 'text-decoration:line-through;color:var(--done)' : ''}">${esc(w.title)}</div>
        <div class="s">${w.price ? money(w.price) + ' · ' : ''}${prio[w.priority] || ''}${safeUrl(w.url) ? ` · <a href="${safeUrl(w.url)}" target="_blank" rel="noopener">ссылка</a>` : ''}</div></div>
      <button class="icon-btn" data-act="del" data-coll="wishes" data-id="${w.id}" aria-label="Удалить">${X}</button></div>`;
  return `<div class="row" style="justify-content:flex-end;margin-bottom:8px"><button class="btn" data-act="addWish">+ Желание</button></div>
    ${groups.map((g) => `<div class="card"><div class="setting-title">${esc(g.title)}</div>
      ${g.list.length ? g.list.map(row).join('') : '<div class="empty">Желаний пока нет</div>'}</div>`).join('')}`;
}

function viewRem() {
  return remView();
}

// ---------- Авто ----------
// Расходы на авто берутся из обычных операций (категория «Авто» и поле «Автомобиль»), отдельно их вести не нужно.
// Старые записи раздела (S.carExpenses) остаются в итогах как «прежние».
let CAR_YEAR = null;
let CAR_MONTH = null;
let CAR_FILTER = '';
const CAR_COLORS = ['#2f7d5b', '#d9822b', '#3f7fbf', '#a35bb5', '#c9505b', '#7a8a35'];
const NO_CAR_COLOR = '#aab3ae';
const carYear = () => CAR_YEAR || todayIso().slice(0, 4);
const carLabel = (c) => `${c.make} ${c.model}`.trim();
const carName = (id) => { const c = S.cars.find((x) => x.id === id); return c ? carLabel(c) : ''; };
const carColor = (id) => { const i = S.cars.findIndex((x) => x.id === id); return i < 0 ? NO_CAR_COLOR : CAR_COLORS[i % CAR_COLORS.length]; };
const activeCars = () => S.cars.filter((c) => !c.archived);
// Расходы на авто: операции с автомобилем, операции категории «Авто» без автомобиля и прежние записи раздела.
const carOps = () => {
  const ok = (t) => t.type !== 'income' && (!t.private || t.personId === ME);
  const ops = allOps(S).filter((t) => ok(t) && (t.carId || t.category === CAR_CATEGORY));
  const legacy = (S.carExpenses || []).map((e) => ({ id: e.id, legacy: true, type: 'expense', carId: e.carId, amount: e.amount, date: e.date,
    category: CAR_TYPES[e.type] || 'Авто', note: e.note || '' }));
  return [...ops, ...legacy].filter((t) => !CAR_FILTER || t.carId === CAR_FILTER);
};
const sumAmt = (list) => list.reduce((a, e) => a + (Number(e.amount) || 0), 0);
// Выбранный месяц: свой выбор; иначе текущий, а для прошлых лет последний месяц, в котором были расходы.
const carMonthSel = (year, ops) => {
  if (CAR_MONTH && CAR_MONTH.startsWith(year)) return CAR_MONTH;
  const cur = todayIso().slice(0, 7);
  if (cur.startsWith(year)) return cur;
  const last = ops.map((e) => e.date.slice(0, 7)).filter((ym) => ym.startsWith(year)).sort().pop();
  return last || `${year}-12`;
};
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);

// Срок страховки и техосмотра: сколько осталось дней, красный — если меньше месяца.
function dueNote(label, date) {
  if (!date) return '';
  const left = daysBetween(todayIso(), date);
  const cls = left < 0 ? 'neg' : left <= 30 ? 'warn-text' : '';
  const txt = left < 0 ? `просрочено на ${-left} ${plural(-left, 'день', 'дня', 'дней')}` : left === 0 ? 'сегодня' : `через ${left} ${plural(left, 'день', 'дня', 'дней')}`;
  return `<span class="car-due ${cls}">${label} до ${fmtDate(date)} · ${txt}</span>`;
}

function viewCar() {
  const year = carYear();
  const cur = todayIso().slice(0, 7);
  const head = `<div class="car-head">
    <div class="row" style="gap:4px"><button class="icon-btn" data-act="carYear" data-d="-1" aria-label="Предыдущий год">${svg('left', 18)}</button><strong>${esc(year)}</strong>
      <button class="icon-btn" data-act="carYear" data-d="1" aria-label="Следующий год">${svg('right', 18)}</button></div>
    <div class="row" style="gap:6px">
      ${S.cars.length ? `<button class="btn" data-act="addOp" data-cat="auto">+ Расход</button>` : ''}
      <button class="icon-btn" data-act="carsSettings" aria-label="Настройки автомобилей">⚙</button></div></div>`;
  if (!S.cars.length) {
    return head + `<div class="card empty">Добавьте автомобиль, чтобы видеть расходы за месяц и год.
      <div style="margin-top:10px"><button class="btn" data-act="addCar">+ Автомобиль</button></div></div>`;
  }
  const ops = carOps();
  const yearOps = ops.filter((e) => e.date.startsWith(year));
  const yearTotal = sumAmt(yearOps);
  const monthTotal = sumAmt(ops.filter((e) => e.date.startsWith(cur)));
  const prevYm = (() => { const [y, m] = cur.split('-').map(Number); const d = new Date(y, m - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; })();
  const prevTotal = sumAmt(ops.filter((e) => e.date.startsWith(prevYm)));
  const delta = prevTotal ? Math.round(((monthTotal - prevTotal) / prevTotal) * 100) : null;
  const monthsPassed = year === cur.slice(0, 4) ? Number(cur.slice(5)) : year < cur.slice(0, 4) ? 12 : 0;
  const avg = monthsPassed ? yearTotal / monthsPassed : 0;
  const byCatYear = {};
  for (const e of yearOps) byCatYear[e.category || 'Прочее'] = (byCatYear[e.category || 'Прочее'] || 0) + (Number(e.amount) || 0);
  const top = Object.entries(byCatYear).sort((x, y) => y[1] - x[1])[0];

  const stats = `<div class="grid-2">
      <div class="stat"><div class="lbl">Потрачено в этом месяце</div><div class="val">${money(monthTotal)}</div>
        <div class="note">${delta === null ? 'в прошлом месяце расходов не было' : `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta)}% к прошлому месяцу`}</div></div>
      <div class="stat"><div class="lbl">За ${esc(year)} год</div><div class="val">${money(yearTotal)}</div>
        <div class="note">${avg ? `в среднем ${money(avg)} в месяц` : 'за этот год расходов нет'}</div></div></div>
    ${top ? `<div class="note" style="margin-top:8px">Самая большая статья года: <b>${esc(top[0])}</b> · ${money(top[1])} (${yearTotal ? Math.round((top[1] / yearTotal) * 100) : 0}%)</div>` : ''}`;

  // График: столбец месяца разбит цветами по автомобилям.
  const ids = [...S.cars.map((c) => c.id), ''];
  const perMonth = Array.from({ length: 12 }, (_, i) => {
    const ym = `${year}-${String(i + 1).padStart(2, '0')}`;
    const list = ops.filter((e) => e.date.startsWith(ym));
    const split = ids.map((id) => [id, sumAmt(list.filter((e) => (e.carId || '') === id || (id === '' && !S.cars.some((c) => c.id === e.carId)))) ]).filter(([, v]) => v > 0);
    return { ym, list, split, total: sumAmt(list) };
  });
  const peak = Math.max(1, ...perMonth.map((m) => m.total));
  const sel = carMonthSel(year, ops);
  const MS = ['Я', 'Ф', 'М', 'А', 'М', 'И', 'И', 'А', 'С', 'О', 'Н', 'Д'];
  const cols = perMonth.map((m, i) => `<button class="car-col${m.ym === sel ? ' is-sel' : ''}${m.ym === cur ? ' is-cur' : ''}" data-act="carMonth" data-ym="${m.ym}" aria-pressed="${m.ym === sel}"
      aria-label="${esc(monthName(m.ym))}: ${money(m.total)}">
      <div class="car-plot"><div class="car-stack" style="height:${m.total ? Math.max(4, Math.round((m.total / peak) * 100)) : 2}%">
        ${m.total ? m.split.map(([id, v]) => `<i style="flex:${v} 0 0;background:${id ? carColor(id) : NO_CAR_COLOR}"></i>`).join('') : '<i style="flex:1 0 0;background:var(--row-line)"></i>'}</div></div>
      <span>${MS[i]}</span></button>`).join('');
  const legendIds = ids.filter((id) => (id ? S.cars.some((c) => c.id === id) : perMonth.some((m) => m.split.some(([k]) => k === ''))));
  const legend = legendIds.map((id) => {
    const c = S.cars.find((x) => x.id === id);
    return `<span class="car-leg"><i style="background:${id ? carColor(id) : NO_CAR_COLOR}"></i>${id ? esc(carLabel(c)) + (c.archived ? ' · архив' : '') : 'Автомобиль не указан'}</span>`;
  }).join('');
  const chips = S.cars.length > 1 ? `<div class="car-chips"><button class="${CAR_FILTER ? '' : 'active'}" data-act="carFilter" data-id="">Все</button>${S.cars.map((c) => `<button class="${CAR_FILTER === c.id ? 'active' : ''}" data-act="carFilter" data-id="${c.id}">${esc(carLabel(c))}</button>`).join('')}</div>` : '';

  // Данные выбранного месяца.
  const m = perMonth.find((x) => x.ym === sel) || { list: [], split: [], total: 0 };
  const catMonth = {};
  for (const e of m.list) catMonth[e.category || 'Прочее'] = (catMonth[e.category || 'Прочее'] || 0) + (Number(e.amount) || 0);
  const detail = `<div class="car-detail"><div class="row" style="justify-content:space-between;align-items:baseline"><div class="sub-title" style="margin:0;text-transform:capitalize">${esc(monthName(sel))}</div><b>${money(m.total)}</b></div>
    ${m.split.length > 1 || (m.split.length === 1 && S.cars.length > 1) ? m.split.map(([id, v]) => `<div class="cat-row"><span><i class="car-dot" style="background:${id ? carColor(id) : NO_CAR_COLOR}"></i>${id ? esc(carName(id) || 'Удалённый автомобиль') : 'Автомобиль не указан'}</span><span>${m.total ? Math.round((v / m.total) * 100) : 0}%</span><span>${money(v)}</span></div>`).join('') : ''}
    ${Object.entries(catMonth).length ? `<div class="note" style="margin:8px 0 2px">По категориям</div>${Object.entries(catMonth).sort((x, y) => y[1] - x[1]).map(([c, v]) => `<div class="cat-row"><span>${esc(c)}</span><span>${m.total ? Math.round((v / m.total) * 100) : 0}%</span><span>${money(v)}</span></div>`).join('')}` : ''}
    ${m.list.length ? `<div class="note" style="margin:10px 0 2px">Расходы</div>${[...m.list].sort((x, y) => (x.date < y.date ? 1 : -1)).map((e) => (e.legacy
      ? `<div class="li"><div class="main"><div class="t">${esc(e.category)}<span class="badge-private">прежняя запись</span></div><div class="s">${fmtDate(e.date)}${e.note ? ' · ' + esc(e.note) : ''}</div></div>
        <div class="amt exp">−${money(e.amount)}</div><button class="icon-btn" data-act="del" data-coll="carExpenses" data-id="${e.id}" aria-label="Удалить">${X}</button></div>`
      : opRow(e))).join('')}` : '<div class="empty">В этом месяце расходов на авто нет</div>'}</div>`;

  const garage = activeCars().map((c) => `<div class="car-info"><i class="car-dot" style="background:${carColor(c.id)}"></i>
      <div class="main"><div class="t">${esc(carLabel(c))}${c.main && activeCars().length > 1 ? '<span class="badge-private">основной</span>' : ''}${c.year ? ` <span class="note">${esc(c.year)}</span>` : ''}</div>
        <div class="s">${esc(c.plate || '')}${c.mileage ? (c.plate ? ' · ' : '') + 'пробег ' + Number(c.mileage).toLocaleString('ru-RU') + ' км' : ''}</div>
        <div class="car-dues">${dueNote('Страховка', c.insuranceUntil)}${dueNote('Техосмотр', c.inspectionUntil)}</div></div></div>`).join('');

  return head + `<div class="card">${stats}</div>
    <div class="card"><div class="setting-title">Расходы по месяцам</div>${chips}
      <p class="setting-desc">Нажмите на столбец, чтобы посмотреть данные месяца. Цвета показывают, на какой автомобиль потрачено.</p>
      <div class="car-chart">${cols}</div><div class="car-legend">${legend}</div>${detail}</div>
    ${garage ? `<div class="card"><div class="setting-title">Автомобили</div>${garage}</div>` : ''}`;
}

// Окно настроек: основной автомобиль, правка, архив, добавление.
function carsModalHtml() {
  const row = (c) => `<div class="rc-row${c.archived ? ' is-off' : ''}"><i class="car-dot" style="background:${carColor(c.id)}"></i>
    <div class="main" style="flex:1;min-width:0"><div class="t">${esc(carLabel(c))}</div><div class="s">${esc(c.plate || '')}${c.archived ? (c.plate ? ' · ' : '') + 'в архиве' : ''}</div></div>
    ${c.archived ? '' : `<span class="note">основной</span><button class="rc-switch" role="switch" aria-checked="${Boolean(c.main)}" data-act="carMainToggle" data-id="${c.id}" aria-label="Основной автомобиль: ${esc(carLabel(c))}"><i></i></button>`}
    <button class="icon-btn" data-act="editCar" data-id="${c.id}" aria-label="Изменить">${svg('edit', 18)}</button>
    <button class="btn soft" data-act="carArchive" data-id="${c.id}">${c.archived ? 'Вернуть' : 'В архив'}</button></div>`;
  const act = S.cars.filter((c) => !c.archived);
  const arch = S.cars.filter((c) => c.archived);
  return `<p class="setting-desc">Основной автомобиль подставляется при оформлении трат. Автомобиль из архива не предлагается в новых расходах, но вся его статистика сохраняется. Удалить автомобиль нельзя, чтобы не потерять данные.</p>
    <div class="rc-list">${act.map(row).join('') || '<div class="empty">Нет активных автомобилей</div>'}</div>
    ${arch.length ? `<div class="sub-title">Архив</div><div class="rc-list">${arch.map(row).join('')}</div>` : ''}
    <button class="btn block" data-act="addCar">+ Добавить автомобиль</button>`;
}
const openCarsModal = () => plannerCtx.openModal('Автомобили', carsModalHtml());

// Раздел «Ещё»: всё, что не поместилось в нижнюю панель.
function viewMore() {
  return `<div class="card">${MORE_ITEMS.map(([id, ic, title, sub]) => `
    <button class="more-row" data-act="sec" data-v="${id}">
      <span class="more-ico">${svg(ic, 22)}</span>
      <span class="main"><span class="t">${esc(title)}</span><span class="s">${esc(sub)}</span></span>
      <span class="more-chev">${svg('right', 18)}</span>
    </button>`).join('')}</div>`;
}

function viewPeople() {
  return `
    <div class="sub-title">Участники и вход</div>
    <div class="card"><div class="setting-title">Кто вы</div>
      <p class="setting-desc">Определяет, чьи личные операции вы видите. Это не защита данных: все данные доступны в браузере.</p>
      <select id="me-select">${S.people.map((p) => `<option value="${p.id}" ${p.id === ME ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
    <div class="card"><div class="row" style="justify-content:space-between"><div class="setting-title">Имена</div>
      <button class="btn soft" data-act="addPerson">+ Человек</button></div>
      <p class="setting-desc">Имя показывается в операциях, целях и на главной.</p>
      ${S.people.map((p) => `<div class="li"><div class="main"><label class="field" for="pn_${p.id}">Имя</label>
        <input id="pn_${p.id}" type="text" value="${esc(p.name)}"></div>
        <button class="icon-btn" data-act="del" data-coll="people" data-id="${p.id}" aria-label="Удалить">${X}</button></div>`).join('')}
      <div class="pill-row"><button class="btn" data-act="saveNames">Сохранить имена</button></div></div>
    <div class="card"><div class="setting-title">Аккаунт</div>
      <p class="setting-desc">Вошли как ${esc(getSession() ? getSession().login : '—')}. Выход удаляет данные с этого устройства, в облаке они остаются.</p>
      <div class="pill-row"><button class="btn soft" data-act="logout">Выйти</button></div></div>

    <div class="sub-title">Категории</div>
    <div class="card"><div class="setting-title">Категории</div><p class="setting-desc">Через запятую</p>
      <label class="field" for="cat-exp">Расходы</label><textarea id="cat-exp" rows="2">${esc(S.categories.expense.join(', '))}</textarea>
      <label class="field" for="cat-inc">Доходы</label><textarea id="cat-inc" rows="2">${esc(S.categories.income.join(', '))}</textarea>
      <button class="btn soft" data-act="saveCats">Сохранить категории</button></div>

    <div class="sub-title">Напоминания</div>
    <div class="card"><div class="setting-title">Показывать заранее</div>
      <p class="setting-desc">За сколько дней показывать события в колокольчике.</p>
      <label class="field" for="notify-days">Дней заранее</label><input id="notify-days" type="number" min="0" max="30" value="${S.settings.notifyDaysAhead}">
      <div class="pill-row"><button class="btn soft" data-act="saveSettings">Сохранить</button></div></div>

    <div class="sub-title">Оформление</div>
    <div class="card"><div class="setting-title">Тема</div>
      <label class="chk"><input type="checkbox" id="dark-toggle" ${document.documentElement.dataset.theme === 'dark' ? 'checked' : ''}> Тёмная тема</label></div>

    <div class="sub-title">Данные</div>
    <div class="card"><div class="setting-title">Синхронизация</div>
      <p class="setting-desc">${syncInfoHtml()}</p>
      <div class="pill-row"><button class="btn" data-act="syncNow">Синхронизировать</button>
        <button class="btn soft" data-act="fullSync">Полная сверка</button></div></div>
    <div class="card"><div class="setting-title">Резервная копия</div>
      <p class="setting-desc">Все данные приложения одним файлом. Нажмите кнопку и выберите почтовое приложение: файл прикрепится к письму сам, на телефон ничего сохранять не нужно. В файле ваши финансы, отправляйте только себе.</p>
      <div class="pill-row"><button class="btn" data-act="emailBackup">Отправить копию на почту</button></div></div>`;
}

const TITLE = { ...Object.fromEntries(SECTIONS), settings: 'Настройки', more: 'Ещё', lists: 'Списки' };

const VIEWS = { dash: viewDash, fin: viewFin, goals: viewGoals, rem: viewRem, menu: plannerHtml, car: viewCar, more: viewMore, settings: viewPeople,
  lists: viewLists };

// ---------- колокольчик: напоминания, прочтение и платежи к подтверждению ----------
// Прочтение хранится по каждому участнику: S.reads[ключ] = [id людей, которые открыли].
const remKey = (it) => `${it.kind}|${it.title}|${it.date}`;
const isReadBy = (it, pid) => ((S.reads || {})[remKey(it)] || []).includes(pid);
const reminders = () => [...upcoming(S, todayIso(), S.settings.notifyDaysAhead), ...extraReminders(todayIso(), S.settings.notifyDaysAhead)]
  .sort((a, b) => (a.date < b.date ? -1 : 1));
const unreadCount = () => reminders().filter((it) => !isReadBy(it, ME)).length;
const bellTotal = () => unreadCount() + pendingPayments().length + pendingIncomes().length;

function openBell() {
  const items = reminders();
  const unreadNow = new Set(items.filter((it) => !isReadBy(it, ME)).map(remKey));
  S.reads = S.reads || {};
  for (const it of items) {
    const k = remKey(it);
    const arr = S.reads[k] || [];
    if (ME && !arr.includes(ME)) S.reads[k] = [...arr, ME];
  }
  save();
  const list = items.length
    ? items.map((it) => `<div class="li ${unreadNow.has(remKey(it)) ? 'unread' : ''}">
        <span class="dot ${it.kind}"></span>
        <div class="main"><div class="t">${esc(it.title)}${unreadNow.has(remKey(it)) ? '<span class="new-pill">новое</span>' : ''}</div>
        <div class="s">${fmtDate(it.date)}${it.personId ? ' · ' + esc(personName(it.personId)) : ''}${it.overdue ? ' · просрочено' : ''}</div></div>
        ${it.amount ? `<div class="amt">${money(it.amount)}</div>` : ''}</div>`).join('')
    : '<div class="empty">Ближайших напоминаний нет</div>';
  $('#modal-title').textContent = `Напоминания · ${personName(ME) || 'Гость'}`;
  $('#modal-body').innerHTML = `${pendingHtml()}<p class="note" style="margin:0 8px">За ${S.settings.notifyDaysAhead} дн. вперёд. Открытие списка отмечает всё как прочитанное для вас.</p>${list}`;
  $('#modal').classList.remove('hidden');
}

function refreshBellIfOpen() {
  if (!$('#modal').classList.contains('hidden') && $('#modal-title').textContent.startsWith('Напоминания')) openBell();
}

// ---------- отрисовка ----------
function render() {
  if (!S) return;
  renderPending = false;
  ensureData(S);
  const todayLabel = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  $('#hero-kicker').textContent = SEC === 'dash' ? todayLabel : 'Семейный ассистент';
  $('#hero-title').textContent = SEC === 'dash' ? `Добрый день, ${personName(ME) || 'Гость'}` : TITLE[SEC];
  $('#hero-sub').textContent = SEC === 'dash' ? '' : `${fmtDate(todayIso())} · ${personName(ME) || 'Гость'}`;
  $('#sections').innerHTML = NAV.map(([id, ic, label]) => {
    const active = id === 'more' ? MORE_SECTIONS.includes(SEC) : SEC === id;
    return `<button class="${active ? 'active' : ''}" data-act="sec" data-v="${id}" aria-label="${label}"${active ? ' aria-current="page"' : ''}>${svg(ic, 24)}<span>${label}</span></button>`;
  }).join('');
  $('#main').innerHTML = VIEWS[SEC]();
  const n = bellTotal();
  const bc = $('#bell-count');
  bc.textContent = n > 9 ? '9+' : String(n);
  bc.hidden = n === 0;
  paintSync();
  if (SEC === 'menu') plannerBind();
  bindChange();
}

function bindChange() {
  const me = $('#me-select');
  if (me) me.onchange = () => { ME = me.value; write('as.me', ME); render(); };
  const dt = $('#dark-toggle');
  if (dt) dt.onchange = () => { const mode = dt.checked ? 'dark' : 'light'; write('as.theme', mode); applyTheme(mode); };
}

// ---------- действия (клики) ----------
const ADD = {
  ...FEATURE_ADD,
  ...EXTRA_ADD,
  addOp: (d = {}) => { openForm('Новая операция', [
    { k: 'type', t: 'select', l: 'Тип', opts: [['expense', 'Расход'], ['income', 'Доход']], v: 'expense' },
    { k: 'amount', t: 'number', l: 'Сумма', ph: '0' },
    { k: 'date', t: 'date', l: 'Дата', v: todayIso() },
    { k: 'category', t: 'select', l: 'Категория', opts: catAll(), v: d.cat && catAll().some(([c]) => c === CAR_CATEGORY) ? CAR_CATEGORY : undefined },
    ...carField(d.cat === CAR_CATEGORY ? defaultCarId() : ''),
    { k: 'personId', t: 'select', l: 'Чей', opts: [['', 'Общий'], ...S.people.map((p) => [p.id, p.name])], v: '' },
    { k: 'note', t: 'text', l: 'Комментарий' }
  ], (o) => {
    if (!o.amount || o.amount <= 0) return 'Введите сумму';
    if (!o.date) return 'Укажите дату';
    S.transactions.push({ id: uid(), type: o.type, amount: o.amount, date: o.date, category: o.category || 'Прочее',
      personId: o.personId, private: false, note: o.note,
      ...(o.type === 'expense' && o.category === CAR_CATEGORY && o.carId ? { carId: o.carId } : {}) });
    logEvent(`${o.type === 'income' ? 'Доход' : 'Расход'} ${money(o.amount)}${o.category ? ' · ' + o.category : ''}`);
    return null;
  }); bindCarDefault(); },
  addRec: () => openForm('Регулярный платёж', [
    { k: 'title', t: 'text', l: 'Название', ph: 'Аренда, интернет, подписка' },
    { k: 'amount', t: 'number', l: 'Сумма в месяц' },
    { k: 'day', t: 'number', l: 'День месяца (1–31)', v: 5 },
    { k: 'category', t: 'select', l: 'Категория', opts: catAll() },
    { k: 'personId', t: 'select', l: 'Чей', opts: personOpts(), v: '' }
  ], (o) => {
    if (!o.title || !need(o, ['amount', 'day'])) return 'Заполните название, сумму и день';
    S.recurring.push({ id: uid(), title: o.title, amount: o.amount, day: Math.min(31, Math.max(1, o.day)),
      category: o.category, personId: o.personId, active: true });
    return null;
  }),
  addInstallment: () => { openInstallmentEditor(); return false; },
  addGoal: () => openForm('Новая цель', [
    { k: 'title', t: 'text', l: 'Название' },
    { k: 'target', t: 'number', l: 'Нужная сумма' },
    { k: 'saved', t: 'number', l: 'Уже отложено', v: 0 },
    { k: 'deadline', t: 'date', l: 'Срок (необязательно)' },
    { k: 'personId', t: 'select', l: 'Чья', opts: personOpts(), v: '' }
  ], (o) => {
    if (!o.title || !need(o, ['target'])) return 'Введите название и сумму';
    S.goals.push({ id: uid(), kind: 'long', title: o.title, target: o.target, saved: o.saved || 0, deadline: o.deadline, personId: o.personId });
    return null;
  }),
  addWish: () => openForm('Новое желание', [
    { k: 'title', t: 'text', l: 'Что хочется' },
    { k: 'price', t: 'number', l: 'Примерная цена' },
    { k: 'url', t: 'text', l: 'Ссылка (необязательно)', ph: 'https://' },
    { k: 'priority', t: 'select', l: 'Приоритет', opts: [['1', 'Высокий'], ['2', 'Средний'], ['3', 'Низкий']], v: '2' },
    { k: 'personId', t: 'select', l: 'Для кого', opts: personOpts(), v: '' }
  ], (o) => {
    if (!o.title) return 'Введите название';
    S.wishes.push({ id: uid(), title: o.title, price: o.price || '', url: o.url, priority: Number(o.priority), personId: o.personId, bought: false });
    return null;
  }),
  addCar: () => openForm('Автомобиль', [
    { k: 'make', t: 'text', l: 'Марка' },
    { k: 'model', t: 'text', l: 'Модель' },
    { k: 'year', t: 'number', l: 'Год' },
    { k: 'plate', t: 'text', l: 'Госномер' },
    { k: 'mileage', t: 'number', l: 'Текущий пробег, км' },
    { k: 'insuranceUntil', t: 'date', l: 'Страховка до' },
    { k: 'inspectionUntil', t: 'date', l: 'Техосмотр до' }
  ], (o) => {
    if (!o.make || !o.model) return 'Укажите марку и модель';
    S.cars.push({ id: uid(), make: o.make, model: o.model, year: o.year || '', plate: o.plate, mileage: o.mileage || '',
      insuranceUntil: o.insuranceUntil, inspectionUntil: o.inspectionUntil, main: !S.cars.some((c) => c.main && !c.archived) });
    linkCarOps(S);
    return null;
  }),
  addPerson: () => openForm('Новый человек', [{ k: 'name', t: 'text', l: 'Имя' }], (o) => {
    if (!o.name) return 'Введите имя';
    S.people.push({ id: uid(), name: o.name });
    return null;
  })
};

const ACTIONS = {
  ...FEATURE_ACTIONS,
  ...EXTRA_ACTIONS_ALL,
  logout: () => {
    if (SYNC && SYNC.pendingCount() && !confirm('Есть изменения, которые ещё не ушли в облако. При выходе они пропадут. Выйти?')) return false;
    signOutLocal();
    // Вместе с данными стираем и память синхронизации (as.sync.ydb-production), иначе после входа приложение
    // считает, что всё уже загружено, остаётся пустым и может пометить облачные записи удалёнными.
    for (const k of ['as.data', 'as.sync', 'as.sync.ydb-production', 'as.lastPull']) localStorage.removeItem(k);
    location.reload();
    return false;
  },
  syncNow: () => { manualSync(false); return false; },
  allowMassDelete: () => {
    if (!confirm('Пометить удалёнными ' + (SYNC ? SYNC.info().blocked : 0) + ' записей в облаке? Убедитесь, что это не пустое устройство.')) return false;
    if (SYNC) SYNC.allowMass();
    runSync();
    return false;
  },
  fullSync: () => { manualSync(true); return false; },
  closeMonth: (d) => { openCloseMonth(d.ym); return false; },
  sec: (d) => { SEC = d.v; },
  finMonth: (d) => { FIN_MONTH = shiftMonth(FIN_MONTH, Number(d.d)); OPS_EXPANDED = false; },
  opsToggle: () => { OPS_EXPANDED = !OPS_EXPANDED; },
  finTab: (d) => { FIN_TAB = d.v; },
  recKind: (d) => { REC_KIND = d.v; },
  editInstallment: (d) => { openInstallmentEditor(d.id); return false; },
  payInstallment: (d) => { openInstallmentPayment(d.id, d.pid); return false; },
  goalKind: (d) => { GOAL_KIND = d.v; },
  del: (d) => {
    if (!confirm('Удалить запись?')) return false;
    if (d.coll === 'transactions') {
      for (const debt of S.debts || []) for (const payment of debt.payments || []) {
        payment.records = (payment.records || []).filter((record) => record.txId !== d.id);
      }
    }
    S[d.coll] = S[d.coll].filter((x) => x.id !== d.id);
  },
  // Правка уже внесённой операции: те же поля, что при создании, с текущими значениями.
  editOp: (d) => {
    const t = S.transactions.find((x) => x.id === d.id);
    if (!t) { toast('Операция не найдена: возможно, её уже удалили на другом устройстве'); return false; }
    const cats = catAll();
    if (t.category && !cats.some(([c]) => c === t.category)) cats.unshift([t.category, t.category]);
    openForm('Изменить операцию', [
      { k: 'type', t: 'select', l: 'Тип', opts: [['expense', 'Расход'], ['income', 'Доход']], v: t.type === 'income' ? 'income' : 'expense' },
      { k: 'amount', t: 'number', l: 'Сумма', v: t.amount },
      { k: 'date', t: 'date', l: 'Дата', v: t.date },
      { k: 'category', t: 'select', l: 'Категория', opts: cats, v: t.category },
      ...carField(t.carId || ''),
      { k: 'personId', t: 'select', l: 'Чей', opts: [['', 'Общий'], ...S.people.map((p) => [p.id, p.name])], v: t.personId || '' },
      { k: 'note', t: 'text', l: 'Комментарий', v: t.note || '' }
    ], (o) => {
      if (!o.amount || o.amount <= 0) return 'Введите сумму';
      if (!o.date) return 'Укажите дату';
      if (t.installmentRecordId && o.type !== 'expense') return 'Платёж по рассрочке должен оставаться расходом';
      Object.assign(t, { type: o.type, amount: o.amount, date: o.date, category: o.category || 'Прочее', personId: o.personId, note: o.note });
      if (o.type === 'expense' && o.category === CAR_CATEGORY && o.carId) t.carId = o.carId; else delete t.carId;
      if (t.installmentRecordId) for (const debt of S.debts || []) for (const payment of debt.payments || []) {
        const record = (payment.records || []).find((x) => x.id === t.installmentRecordId);
        if (record) { record.amount = o.amount; record.date = o.date; }
      }
      logEvent(`Изменена операция: ${money(o.amount)} · ${o.category || 'Прочее'}`);
      return null;
    });
    bindCarDefault();
    return false;
  },
  toggleRec: (d) => { const r = S.recurring.find((x) => x.id === d.id); r.active = !r.active; },
  editRec: (d) => {
    const r = S.recurring.find((x) => x.id === d.id);
    if (!r) return false;
    openForm('Регулярный платёж', [
      { k: 'title', t: 'text', l: 'Название', v: r.title },
      { k: 'amount', t: 'number', l: 'Сумма в месяц', v: r.amount },
      { k: 'day', t: 'number', l: 'День месяца (1–31)', v: r.day },
      { k: 'category', t: 'select', l: 'Категория', opts: catAll(), v: r.category },
      { k: 'personId', t: 'select', l: 'Чей', opts: personOpts(), v: r.personId || '' }
    ], (o) => {
      if (!o.title || !need(o, ['amount', 'day'])) return 'Заполните название, сумму и день';
      Object.assign(r, { title: o.title, amount: o.amount, day: Math.min(31, Math.max(1, o.day)),
        category: o.category, personId: o.personId });
      return null;
    });
    return false;
  },
  payOk: (d) => {
    const r = S.recurring.find((x) => x.id === d.id);
    if (!r) return false;
    openForm(`Платёж: ${r.title}`, [
      { k: 'amt', t: 'number', l: 'Сумма, которая списалась', v: r.amount },
      { k: 'date', t: 'date', l: 'Дата платежа', v: dueDateOf(r, d.ym) }
    ], (o) => {
      if (!o.amt || o.amt <= 0) return 'Введите сумму';
      resolvePayment(d.id, d.ym, 'ok', { amount: o.amt, date: o.date || dueDateOf(r, d.ym) });
      logEvent('Проведён регулярный платёж');
      refreshBellIfOpen();
      return null;
    });
    return false;
  },
  paySkip: (d) => { resolvePayment(d.id, d.ym, 'skip'); refreshBellIfOpen(); },
  wishBought: (d) => { const w = S.wishes.find((x) => x.id === d.id); w.bought = !w.bought; },
  topUp: (d) => {
    const g = S.goals.find((x) => x.id === d.id);
    openForm('Пополнить: ' + g.title, [{ k: 'amt', t: 'number', l: 'Сумма' }], (o) => {
      if (!o.amt || o.amt <= 0) return 'Введите сумму';
      g.saved = (g.saved || 0) + o.amt;
      return null;
    });
    return false;
  },
  editCar: (d) => {
    const c = S.cars.find((x) => x.id === d.id);
    if (!c) { toast('Автомобиль не найден: возможно, его уже удалили на другом устройстве'); return false; }
    openForm('Изменить автомобиль', [
      { k: 'make', t: 'text', l: 'Марка', v: c.make },
      { k: 'model', t: 'text', l: 'Модель', v: c.model },
      { k: 'year', t: 'number', l: 'Год', v: c.year },
      { k: 'plate', t: 'text', l: 'Госномер', v: c.plate || '' },
      { k: 'mileage', t: 'number', l: 'Текущий пробег, км', v: c.mileage },
      { k: 'insuranceUntil', t: 'date', l: 'Страховка до', v: c.insuranceUntil || '' },
      { k: 'inspectionUntil', t: 'date', l: 'Техосмотр до', v: c.inspectionUntil || '' }
    ], (o) => {
      if (!o.make || !o.model) return 'Укажите марку и модель';
      Object.assign(c, { make: o.make, model: o.model, year: o.year || '', plate: o.plate, mileage: o.mileage || '',
        insuranceUntil: o.insuranceUntil, inspectionUntil: o.inspectionUntil });
      return null;
    });
    return false;
  },
  carYear: (d) => { CAR_YEAR = String(Number(carYear()) + Number(d.d)); CAR_MONTH = null; },
  carMonth: (d) => { CAR_MONTH = d.ym; },
  carFilter: (d) => { CAR_FILTER = d.id || ''; },
  carsSettings: () => { openCarsModal(); return false; },
  carMainToggle: (d) => {
    const c = S.cars.find((x) => x.id === d.id);
    if (!c || c.archived) return false;
    const on = !c.main;
    for (const x of S.cars) x.main = false; // основной автомобиль только один
    c.main = on;
    openCarsModal();
  },
  carArchive: (d) => {
    const c = S.cars.find((x) => x.id === d.id);
    if (!c) return false;
    if (!c.archived && !confirm(`Отправить «${carLabel(c)}» в архив? Статистика сохранится, но в новых расходах автомобиль предлагаться не будет.`)) return false;
    c.archived = !c.archived;
    if (c.archived) c.main = false;
    if (CAR_FILTER === c.id && c.archived) CAR_FILTER = '';
    openCarsModal();
  },
  saveNames: () => {
    let changed = 0;
    for (const p of S.people) {
      const v = $('#pn_' + p.id).value.trim();
      if (v && v !== p.name) { p.name = v; changed++; }
    }
    toast(changed ? 'Имена сохранены' : 'Имена без изменений');
  },
  saveCats: () => {
    const split = (id) => $(id).value.split(',').map((s) => s.trim()).filter(Boolean);
    S.categories.expense = split('#cat-exp');
    S.categories.income = split('#cat-inc');
  },
  saveSettings: () => {
    const n = parseInt($('#notify-days').value, 10);
    S.settings.notifyDaysAhead = isNaN(n) ? 3 : Math.min(30, Math.max(0, n));
    toast('Сохранено');
  },
  bell: () => { openBell(); },
  emailBackup: () => { emailBackup(); return false; },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const name = el.dataset.act;
  let changed;
  if (ADD[name]) { ADD[name](el.dataset); return; }
  if (!ACTIONS[name]) return;
  changed = ACTIONS[name](el.dataset);
  if (changed !== false) { save(); render(); }
  else if (renderPending && $('#modal').classList.contains('hidden')) { renderPending = false; render(); }
});

// ---------- контекст для модуля меню ----------
const plannerCtx = {
  S: () => S, esc, money, uid, todayIso, toast, save,
  render: () => { save(); render(); },
  openModal: (title, html) => {
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = html;
    $('#modal').classList.remove('hidden');
  },
  closeModal,
  log: logEvent,
  addTransaction: (t) => S.transactions.push({ id: uid(), ...t }),
};

// ---------- синхронизация ----------
// Никаких опросов по таймеру: сервер запрашивается при открытии приложения, после изменений и по кнопке.
let SYNC = null;
let pushTimer = null;
let syncBusy = false;
let manualAt = 0;
let renderPending = false;
const PUSH_DELAY = 6000;          // правки подряд уходят одним пакетом
const MANUAL_GAP = 30000;         // кнопка — не чаще раза в 30 секунд
// Как давно должен был быть прошлый запрос, чтобы при открытии запросить сервер снова.
const pullGap = (resume) => (economyMode() ? 60 : resume ? 3 : 0.5) * 60000;
const hhmm = (ts) => new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

function schedulePush() {
  if (!SYNC) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => runSync(), PUSH_DELAY);
  paintSync();
}

function paintSync() {
  const btn = $('#sync-btn');
  if (!btn) return;
  btn.classList.toggle('busy', syncBusy);
  btn.disabled = syncBusy || Date.now() - manualAt < MANUAL_GAP;
  const dot = $('#sync-dot');
  if (dot) dot.hidden = !SYNC || syncBusy || SYNC.pendingCount() === 0;
}

// Данные с сервера не перерисовывают экран, пока человек печатает в поле или открыто окно.
function renderSafe() {
  const a = document.activeElement;
  const typing = Boolean(a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName) && $('#main').contains(a));
  if (typing || !$('#modal').classList.contains('hidden')) { renderPending = true; paintSync(); return; }
  render();
}

async function runSync({ full = false } = {}) {
  if (!SYNC || !validToken()) return { ok: false, error: 'Нужен вход' };
  clearTimeout(pushTimer);
  syncBusy = true;
  paintSync();
  const r = await SYNC.sync({ full });
  syncBusy = false;
  if (r.ok) { write('as.lastPull', Date.now()); clearTimeout(quotaRetryTimer); quotaRetryTimer = null; }
  else if (r.status === 429 && SYNC.pendingCount()) scheduleQuotaRetry();
  if (r.changed) renderSafe(); else paintSync();
  return r;
}

let quotaRetryTimer = null;
function scheduleQuotaRetry() {
  clearTimeout(quotaRetryTimer);
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 5, 0, 0);
  quotaRetryTimer = setTimeout(() => {
    quotaRetryTimer = null;
    if (document.visibilityState === 'visible' && SYNC?.pendingCount() && !syncBusy) runSync();
  }, Math.max(1000, nextMonth.getTime() - now.getTime()));
}

async function manualSync(full) {
  if (syncBusy) return;
  if (Date.now() - manualAt < MANUAL_GAP) { toast('Синхронизация доступна раз в 30 секунд'); return; }
  manualAt = Date.now();
  setTimeout(paintSync, MANUAL_GAP + 50);
  const r = await runSync({ full });
  toast(r.ok ? `Данные обновлены · ${hhmm(Date.now())}` : `Не удалось синхронизировать: ${r.error}`, r.ok ? 2200 : 4000);
  if (SEC === 'settings' && $('#modal').classList.contains('hidden')) render();
}

function syncInfoHtml() {
  if (!SYNC) return 'Синхронизация выключена.';
  const i = SYNC.info();
  const pending = SYNC.pendingCount();
  return `${i.last ? `Последняя синхронизация: ${fmtDate(iso(new Date(i.last)))} в ${hhmm(i.last)}.` : 'Синхронизации ещё не было.'}
    ${pending ? `Ждут отправки: ${pending}.` : 'Все изменения отправлены.'}
    ${i.error ? `<br><b>Последняя ошибка:</b> ${esc(i.error)}` : ''}
    ${i.blocked ? `<div class="warn-box" style="margin-top:8px"><b>Защита данных.</b> Приложение хотело пометить удалёнными ${i.blocked} записей в облаке, это больше половины. Так бывает, если на устройстве пусто или данные не загрузились. Ничего не удалено. Если вы действительно удалили столько данных, подтвердите.
      <div class="pill-row" style="margin-top:8px"><button class="btn soft" data-act="allowMassDelete">Подтвердить удаление</button></div></div>` : ''}
    <br>Данные обновляются при открытии приложения, после ваших изменений и по кнопке в шапке. «Полная сверка» перечитывает всё заново.`;
}

function startSync() {
  setAuthLostHandler(() => { toast('Нужно войти заново', 2500); setTimeout(() => location.reload(), 800); });
  SYNC = createSync({
    api, storage: localStorage,
    // Record IDs belong to a backend. Keep T1's old sync map intact for rollback.
    metaKey: 'as.sync.ydb-production',
    getState: () => S,
    setState: (next) => { S = next; ensureData(S); write('as.data', S); }
  });
  const first = !SYNC.info().last;
  const due = Date.now() - read('as.lastPull', 0) > pullGap(false);
  if (first) toast('Первая синхронизация, это может занять до минуты', 3500);
  if (first || due || SYNC.pendingCount()) {
    runSync().then((r) => {
      if (first) toast(r.ok ? 'Синхронизация завершена' : `Синхронизация не удалась: ${r.error}`, 3500);
    });
  } else paintSync();
  // Возврат в приложение после паузы — это действие человека, а не фоновый опрос.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (!syncBusy && (SYNC.pendingCount() || Date.now() - read('as.lastPull', 0) > pullGap(true))) runSync();
    } else if (!syncBusy && SYNC.pendingCount()) runSync();
  });
  window.addEventListener('online', () => { if (!syncBusy && SYNC.pendingCount()) runSync(); });
}

// ---------- закрытие месяца ----------
// Резервная копия письмом: системное окно «Поделиться» прикрепляет файл к выбранному почтовому приложению.
// Если устройство не умеет отправлять файлы (например, компьютер), копия скачивается обычным способом.
async function emailBackup() {
  const stamp = todayIso();
  const name = `assistant-backup-${stamp}.json`;
  const text = JSON.stringify(S, null, 2);
  const file = new File([text], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: `Резервная копия Ассистента ${fmtDate(stamp)}`,
        text: 'Резервная копия данных семейного Ассистента. Файл во вложении.' });
      toast('Копия отправлена в выбранное приложение', 2500);
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return; // человек закрыл окно, ничего не делаем
  }
  downloadJson(name, S);
  toast('На этом устройстве нет отправки файлов: копия скачана, прикрепите её к письму вручную', 5000);
}

function downloadJson(name, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function openCloseMonth(ym) {
  const txs = S.transactions.filter((t) => t.date.startsWith(ym));
  const inc = txs.filter((t) => t.type === 'income').reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const exp = txs.filter((t) => t.type !== 'income').reduce((a, t) => a + (Number(t.amount) || 0), 0);
  plannerCtx.openModal(`Закрыть ${monthName(ym)}`, `
    <p class="setting-desc">Операции за этот месяц заменятся итогами по категориям. Графики, бюджет и вкладка «Год» продолжат показывать суммы,
      а отдельные операции удалятся из приложения и из облака на всех устройствах.</p>
    <div class="grid-2" style="margin-bottom:12px">
      <div class="stat"><div class="lbl">Доходы</div><div class="val pos">${money(inc)}</div></div>
      <div class="stat"><div class="lbl">Расходы</div><div class="val neg">${money(exp)}</div></div></div>
    <p class="note">Операций: ${txs.length}. Итоги и удаления будут отправлены в YDB.</p>
    <div class="warn-box" id="cm-err" hidden></div>
    <button class="btn block" id="cm-go">Закрыть месяц</button>`);
  $('#cm-go').onclick = async () => {
    const btn = $('#cm-go');
    const err = $('#cm-err');
    err.hidden = true;
    btn.disabled = true;
    btn.textContent = 'Закрываю…';
    clearTimeout(pushTimer);
    syncBusy = true;
    paintSync();
    const r = await SYNC.closeMonth(ym, () => logEvent(`Закрыт месяц: ${monthName(ym)}`));
    syncBusy = false;
    write('as.data', S);
    if (r.ok) {
      closeModal();
      render();
      toast(`Месяц закрыт: ${r.count} операций заменены итогами`, 3000);
    } else if (r.localClosed) {
      closeModal();
      render();
      if (r.status === 429) scheduleQuotaRetry();
      toast(`Месяц закрыт на устройстве. ${r.error} Изменения отправятся автоматически после сброса лимита.`, 6000);
    } else {
      err.textContent = `Не удалось закрыть месяц: ${r.error}. Данные не потеряны, попробуйте позже.`;
      err.hidden = false;
      btn.disabled = false;
      btn.textContent = 'Закрыть месяц';
      render();
    }
  };
}

// ---------- вход ----------

function showLogin() {
  const actions = document.querySelector('.hero-actions');
  if (actions) actions.style.display = 'none';
  $('#sections').innerHTML = '';
  $('#hero-title').textContent = 'Вход';
  $('#hero-sub').textContent = 'Семейный ассистент';
  $('#main').innerHTML = `<div class="card">
    <div class="setting-title">Войти в Ассистент</div>
    <p class="setting-desc">Вход нужен один раз на устройство. Регистрация закрыта, аккаунты создаёт владелец.</p>
    <div class="form">
      <label class="field" for="li-email">Логин</label><input id="li-email" type="text" autocomplete="username" autocapitalize="none" spellcheck="false">
      <label class="field" for="li-pass">Пароль</label><input id="li-pass" type="password" autocomplete="current-password">
      <div class="warn-box" id="li-err" hidden></div>
      <button class="btn block" id="li-go">Войти</button></div></div>`;
  const go = async () => {
    const email = $('#li-email').value.trim();
    const password = $('#li-pass').value;
    const err = $('#li-err');
    err.hidden = true;
    if (!email || !password) { err.textContent = 'Введите логин и пароль'; err.hidden = false; return; }
    $('#li-go').disabled = true;
    try {
      await signIn(email, password);
      location.reload();
    } catch (e) {
      const text = e instanceof TypeError || e.name === 'TimeoutError' || e.name === 'AbortError' ? 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.' : (e.message || 'Не удалось войти');
      err.textContent = text;
      err.hidden = false;
      $('#li-go').disabled = false;
    }
  };
  $('#li-go').onclick = go;
  $('#li-pass').onkeydown = (e) => { if (e.key === 'Enter') go(); };
}

// ---------- запуск ----------
async function loadBase() {
  return (await fetch('data.json', { cache: 'no-store' })).json();
}

async function init() {
  applyTheme(read('as.theme', 'light'));
  $('#modal-close').onclick = closeModal;
  $('#modal').onclick = (e) => { if (e.target.id === 'modal') closeModal(); };
  if (authEnabled() && !(await validToken())) { showLogin(); return; }
  try {
    const base = await loadBase();
    S = { ...base, ...read('as.data', {}) };
    S.settings = { ...base.settings, ...(S.settings || {}) };
    ME = read('as.me', null);
    if (!S.people.some((p) => p.id === ME)) ME = S.people[0] ? S.people[0].id : null;
    if (!S.menu) S.menu = structuredClone(base.menu);
    else if ((S.menu.seedVersion || 0) < (base.menu.seedVersion || 0)) {
      // Новые блюда из data.json добавляются к уже сохранённой библиотеке (по названию, без дублей).
      const have = new Set((S.menu.dishes || []).map((d) => d.name));
      S.menu.dishes = [...(S.menu.dishes || []), ...base.menu.dishes.filter((d) => !have.has(d.name))];
      S.menu.seedVersion = base.menu.seedVersion;
    }
    // Супы больше не отдельный тип: это обед.
    for (const d of S.menu.dishes || []) if (d.type === 'soup') d.type = 'lunch';
    featuresInit({
      S: () => S, me: () => ME, esc, money, uid, todayIso, toast, svg, personOpts, personName,
      save, render: () => { save(); render(); }, openForm, openModal: plannerCtx.openModal, closeModal,
    });
    plannerInit(plannerCtx);
    render();
    // Синхронизация в фоне: приложение открывается сразу из данных на устройстве, даже если сервер недоступен.
    // Однократная починка: если на устройстве пусто, а память синхронизации осталась от прежних данных
    // (после выхода из аккаунта), сбрасываем её. Тогда первая синхронизация заново загрузит всё из облака.
    if (!read('as.syncfix1', false)) {
      write('as.syncfix1', true);
      const empty = !(S.transactions || []).length && !Object.keys(S.history_json || {}).length && !(S.lists || []).length;
      if (empty) localStorage.removeItem('as.sync.ydb-production');
    }
    startSync();
  } catch (err) {
    $('#main').innerHTML = `<div class="card">Не удалось загрузить data.json. Откройте приложение по ссылке GitHub Pages или через локальный сервер.<br><span class="muted">${esc(err.message)}</span></div>`;
  }
  // Офлайн-режим и установка на экран телефона.
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

init();
