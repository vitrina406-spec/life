import type { Lang } from './index';

/** Стартовые категории, создаются при первом входе на языке пользователя. */
export const defaultCategories: Record<Lang, { expense: [string, string][]; income: [string, string][] }> = {
  ru: { expense: [['🛒', 'Продукты'], ['🚌', 'Транспорт'], ['🏠', 'Дом'], ['💊', 'Здоровье'], ['☕', 'Кафе и рестораны'], ['🎬', 'Развлечения'], ['📱', 'Подписки и связь'], ['👕', 'Одежда'], ['📦', 'Другое']], income: [['💼', 'Зарплата'], ['💸', 'Подработка'], ['🎁', 'Подарки'], ['📦', 'Другое']] },
  en: { expense: [['🛒', 'Groceries'], ['🚌', 'Transport'], ['🏠', 'Home'], ['💊', 'Health'], ['☕', 'Eating out'], ['🎬', 'Entertainment'], ['📱', 'Subscriptions & phone'], ['👕', 'Clothing'], ['📦', 'Other']], income: [['💼', 'Salary'], ['💸', 'Side income'], ['🎁', 'Gifts'], ['📦', 'Other']] },
  de: { expense: [['🛒', 'Lebensmittel'], ['🚌', 'Verkehr'], ['🏠', 'Wohnen'], ['💊', 'Gesundheit'], ['☕', 'Essen gehen'], ['🎬', 'Freizeit'], ['📱', 'Abos & Telefon'], ['👕', 'Kleidung'], ['📦', 'Sonstiges']], income: [['💼', 'Gehalt'], ['💸', 'Nebeneinkommen'], ['🎁', 'Geschenke'], ['📦', 'Sonstiges']] },
  uk: { expense: [['🛒', 'Продукти'], ['🚌', 'Транспорт'], ['🏠', 'Дім'], ['💊', 'Здоров’я'], ['☕', 'Кафе та ресторани'], ['🎬', 'Розваги'], ['📱', 'Підписки та зв’язок'], ['👕', 'Одяг'], ['📦', 'Інше']], income: [['💼', 'Зарплата'], ['💸', 'Підробіток'], ['🎁', 'Подарунки'], ['📦', 'Інше']] },
};
