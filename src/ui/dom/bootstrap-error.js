export function showBootstrapError(error) {
  const box = document.querySelector('.orb-screen');
  box.replaceChildren();
  const page = document.createElement('section');
  page.className = 'orb-page orb-empty';
  const title = document.createElement('h1');
  title.textContent = 'Не удалось открыть твой космос';
  const text = document.createElement('p');
  text.className = 'orb-note';
  text.textContent =
    'Сохранённые данные оставлены на устройстве. Попробуй открыть Orbit ещё раз. ' + error.message;
  const button = document.createElement('button');
  button.className = 'orb-btn';
  button.textContent = 'Повторить';
  button.onclick = () => location.reload();
  page.append(title, text, button);
  box.append(page);
}
