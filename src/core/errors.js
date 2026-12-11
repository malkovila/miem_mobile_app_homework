export class PersistenceError extends Error {
  constructor(cause) {
    super('Не удалось сохранить данные. Проверь свободное место и повтори действие.', { cause });
    this.name = 'PersistenceError';
  }
}
export class UnsupportedRecordError extends Error {
  constructor() {
    super('Эта версия данных создана более новой версией Orbit. Обнови приложение.');
    this.name = 'UnsupportedRecordError';
  }
}
