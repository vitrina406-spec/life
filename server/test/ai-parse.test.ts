import { describe, expect, it } from 'vitest';
import { resolveProposal, type CategoryRef } from '../src/ai/parse';

const cats: CategoryRef[] = [{ id: 'c1', name: 'Продукты', kind: 'expense' }, { id: 'c2', name: 'Зарплата', kind: 'income' }];
const base = { kind: 'expense', title: 'продукты', body: null, due_local: null, priority: 0, amount: '45', currency: 'EUR', category: 'продукты', merchant: null, occurred_local: null };
const run = (over: object, forced?: 'task' | 'note' | 'expense' | 'income', tz = 'Europe/Berlin') => resolveProposal({ ...base, ...over }, 'исходный текст', tz, 'EUR', cats, forced);

describe('разбор ответа модели', () => {
  it('расход: сумма, валюта и категория из списка пользователя', () => {
    const p = run({})!;
    expect(p.kind).toBe('expense');
    expect(p.amount).toBe('45');
    expect(p.currency).toBe('EUR');
    expect(p.categoryId).toBe('c1');
  });
  it('десятичная запятая приводится к точке', () => {
    expect(run({ amount: '12,50', currency: null })!.amount).toBe('12.50');
  });
  it('неверная или нулевая сумма — записывать нечего', () => {
    expect(run({ amount: 'abc' })).toBeNull();
    expect(run({ amount: '0' })).toBeNull();
    expect(run({ amount: '10.5', currency: 'JPY' })).toBeNull(); // у иены нет копеек
  });
  it('категория не из списка отбрасывается', () => {
    expect(run({ category: 'Выдуманная' })!.categoryId).toBeNull();
  });
  it('задача: дата и время переводятся из пояса пользователя в UTC', () => {
    const p = run({ kind: 'task', title: 'Позвонить клиенту', due_local: '2026-12-02T15:00', priority: 2, amount: null })!;
    expect(p.dueAt).toBe('2026-12-02T14:00:00.000Z');
    expect(p.priority).toBe(2);
  });
  it('задача с непонятной датой сохраняется без срока', () => {
    expect(run({ kind: 'task', title: 'x', due_local: 'tomorrow', amount: null })!.dueAt).toBeNull();
  });
  it('заметка без заголовка получает его из текста', () => {
    const p = run({ kind: 'note', title: '', body: 'Идея для бизнеса', amount: null })!;
    expect(p.title).toBe('Идея для бизнеса');
  });
  it('unknown и мусор не создают предложение', () => {
    expect(run({ kind: 'unknown' })).toBeNull();
    expect(resolveProposal({ foo: 1 }, 't', 'UTC', 'EUR', cats)).toBeNull();
  });
  it('выбранный пользователем тип имеет приоритет', () => {
    const p = run({ kind: 'unknown', title: '' }, 'note')!;
    expect(p.kind).toBe('note');
    expect(p.body).toBe('исходный текст');
  });
});
