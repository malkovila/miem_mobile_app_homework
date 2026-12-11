import { Capacitor } from '@capacitor/core';
import { systemClock } from '../core/clock.js';
import { OrbitRepository } from '../data/repositories/orbit-repository.js';
import { createBrowserStateSource } from '../data/sources/browser-state-source.js';
import { createPreferencesStateSource } from '../data/sources/preferences-state-source.js';
import { createOrbitUseCases } from '../domain/use-cases/orbit-use-cases.js';
import { createPlatform } from '../platform/create-platform.js';
import { OrbitViewModel } from '../ui/orbit-view-model.js';
import { mountView } from '../ui/dom/app-view.js';

/** Composition root: the only place that chooses concrete infrastructure. */
export async function bootstrap() {
  const clock = systemClock;
  const native = Capacitor.isNativePlatform();
  const source = native ? createPreferencesStateSource() : createBrowserStateSource();
  const platform = createPlatform(clock);
  let viewModel;
  const repository = new OrbitRepository(source, {
    clock,
    report: (error) => viewModel?.reportError(error),
  });
  const cleanups = [() => repository.dispose()];
  try {
    await repository.load();
    const useCases = createOrbitUseCases(repository, clock);
    viewModel = new OrbitViewModel({ useCases, clock, platform });
    cleanups.push(() => viewModel.dispose());
    const view = mountView(viewModel);
    cleanups.push(() => view.dispose());
    cleanups.push(
      await platform.lifecycle.listen({
        active: (value) =>
          viewModel.setActive(value).catch((error) => viewModel.reportError(error)),
        back: () => view.back().catch((error) => viewModel.reportError(error)),
      }),
    );
    cleanups.push(
      await platform.notifications.subscribeAction((extra) =>
        viewModel.routeNotification(extra).catch((error) => viewModel.reportError(error)),
      ),
    );
    await viewModel.setActive(platform.lifecycle.visible());
    if (repository.recovered)
      viewModel.reportError(new Error('Восстановлена предыдущая сохранённая копия.'));
    return {
      native,
      dispose() {
        for (const cleanup of cleanups.reverse()) cleanup();
      },
    };
  } catch (error) {
    for (const cleanup of cleanups.reverse()) cleanup();
    throw error;
  }
}
