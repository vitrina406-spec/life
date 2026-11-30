import type { Dict } from './index';
export const en: Dict = {
  app: { name: 'LIFE', tagline: 'Your life in one place.' },
  hero: { line1: 'Your day.', line2: 'Your rules.' },
  nav: { finance: 'Finance', home: 'Home', plan: 'Plan', analytics: 'Insights', profile: 'Profile', add: 'Add' },
  common: { copy: 'Copy', copied: 'Copied', save: 'Save', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', next: 'Next', back: 'Back', skip: 'Skip', done: 'Done', retry: 'Retry', loading: 'Loading…', search: 'Search', all: 'All', today: 'Today', none: 'None', confirmDelete: 'Delete permanently?', error: 'Something went wrong', offline: 'No connection to the server', saved: 'Saved', deleted: 'Deleted' },
  greeting: { morning: 'Good morning', day: 'Good afternoon', evening: 'Good evening', night: 'Good night' },
  onboarding: {
    welcomeTitle: 'Welcome to LIFE', welcomeText: 'Tasks, money and notes in one place. Let’s set things up in a minute.',
    languageTitle: 'Language', currencyTitle: 'Main currency', timezoneTitle: 'Time zone', timezoneDetected: 'Detected automatically',
    goalsTitle: 'What will you use LIFE for?', modulesTitle: 'What to turn on?', modulesHint: 'You can change this later in your profile.',
    notificationsTitle: 'Notifications', dailySummary: 'Daily summary', reminders: 'Task reminders', start: 'Get started',
    goals: { productivity: 'Productivity', finance: 'Personal finance', habits: 'Habits', ideas: 'Ideas & notes', family: 'Family', business: 'Business' },
  },
  modules: { tasks: 'Tasks', finance: 'Finance', notes: 'Notes', goals: 'Goals', habits: 'Habits', calendar: 'Calendar' },
  home: { overview: 'Day overview', tasksToday: 'Tasks for today', balance: 'Balance', monthExpenses: 'Spent this month', monthIncome: 'Income this month', recentNotes: 'Recent notes', openTasks: 'Open tasks', overdue: 'Overdue', doneToday: 'Done today', emptyTasks: 'No tasks for today', emptyTasksHint: 'Add one with the “+” button', emptyNotes: 'No notes yet', noAccounts: 'Add an account to see your balance', addAccount: 'Add account' },
  tasks: { noDue: 'No due date', week: 'Week', of: 'of', title: 'Tasks', add: 'New task', titleField: 'What needs to be done?', priority: 'Priority', due: 'Due', notes: 'Notes', filters: { open: 'Open', today: 'Today', done: 'Done', all: 'All' }, priorities: ['No priority', 'Low', 'Medium', 'High'], empty: 'Nothing here yet', emptyHint: 'Create your first task', overdue: 'Overdue' },
  notes: { title: 'Notes', add: 'New note', titleField: 'Title', bodyField: 'Note text', empty: 'No notes yet', favorite: 'Favorite' },
  finance: { accounts: 'Accounts', history: 'History', noTransactions: 'No transactions yet', noTransactionsHint: 'Add your first income or expense with the + button', allCategories: 'All categories', thisMonth: 'This month', totalBalance: 'Total balance', allAccounts: 'All accounts', transaction: 'Transaction', deleteHint: 'To change it, delete and add again', title: 'Finance', addExpense: 'Expense', addIncome: 'Income', amount: 'Amount', account: 'Account', category: 'Category', merchant: 'Where / from whom', note: 'Comment', date: 'Date', newAccount: 'New account', accountName: 'Account name', accountType: 'Type', openingBalance: 'Opening balance', accountTypes: { cash: 'Cash', card: 'Card', bank: 'Bank account', savings: 'Savings', other: 'Other' }, noCategory: 'No category', income: 'Income', expense: 'Expense', needAccount: 'Add an account first' },
  analytics: { title: 'Insights', period: { week: 'Week', month: 'Month', year: 'Year' }, spendingByCategory: 'Spending by category', incomeVsExpense: 'Income and expenses by day', tasksDone: 'Tasks completed', noData: 'No data for this period yet', income: 'Income', expense: 'Expenses' },
  profile: { title: 'Profile', settings: 'Settings', language: 'Language', currency: 'Currency', timezone: 'Time zone', theme: 'Theme', themes: { auto: 'Auto', light: 'Light', dark: 'Dark' }, widgets: 'Home widgets', data: 'Your data', exportData: 'Download my data', deleteAccount: 'Delete account and data', deleteConfirm: 'All your data will be permanently deleted. Continue?', exportHint: 'A JSON file with all your data', privacy: 'Your data is stored on the LIFE server. AI features are not connected yet, so nothing is sent to third-party providers.' },
  errors: { unauthorized: 'Open the app from Telegram', network: 'No connection to the server', generic: 'Something went wrong. Please try again.', invalid_amount: 'Invalid amount', too_many_decimals: 'Too many decimal places' },
};
