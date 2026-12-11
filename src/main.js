import './concept.css';
import './mobile.css';
import { bootstrap } from './app/bootstrap.js';
import { showBootstrapError } from './ui/dom/bootstrap-error.js';
let application;
bootstrap()
  .then((app) => {
    application = app;
    if ('serviceWorker' in navigator && !app.native && import.meta.env.PROD)
      navigator.serviceWorker.register('./sw.js').catch(() => {});
  })
  .catch(showBootstrapError);
if (import.meta.hot) import.meta.hot.dispose(() => application?.dispose());
