import { clone } from '../../core/primitives.js';
import { immutable } from '../../core/immutable.js';
import { systemClock } from '../../core/clock.js';
import { PersistenceError, UnsupportedRecordError } from '../../core/errors.js';
import { freshState, refresh, validateState } from '../../domain/model/index.js';
import { decodeRecord, encodeRecord, presentationFor } from '../mappers/state-record.js';
import { ROUTES } from '../../core/navigation.js';

// Keep the key stable to migrate existing installs without losing their progress.
export const STORAGE_KEY = 'orbit-state-v3';

/** Aggregate repository: a focus session, its currency and rewards commit together. */
export class OrbitRepository {
  #source;
  #clock;
  #data = null;
  #presentation = null;
  #listeners = new Set();
  #queue = Promise.resolve();
  #recovered = false;
  #report;
  #unwatch;

  constructor(source, { clock = systemClock, report = () => {} } = {}) {
    this.#source = source;
    this.#clock = clock;
    this.#report = report;
  }
  get state() {
    return this.#data;
  }
  get presentation() {
    return this.#presentation;
  }
  get recovered() {
    return this.#recovered;
  }
  get queue() {
    return this.#queue;
  }

  async load() {
    const raw = await this.#source.get(STORAGE_KEY);
    let restored;
    if (raw) {
      try {
        restored = decodeRecord(raw, this.#clock.now());
      } catch (error) {
        // A downgrade must never replace a newer install with an old backup.
        if (error instanceof UnsupportedRecordError) throw error;
        const previous = await this.#source.get(`${STORAGE_KEY}-previous`);
        if (!previous) throw error;
        restored = decodeRecord(previous, this.#clock.now());
        this.#recovered = true;
      }
    } else {
      const data = freshState(this.#clock.now());
      restored = { data, presentation: presentationFor(data) };
    }
    this.#publish(restored.data, restored.presentation);
    this.#unwatch = this.#source.watch?.(() => this.reload().catch(this.#report));
    return this.state;
  }

  transact(change, presentationPatch) {
    const run = async () => {
      let base = this.state,
        presentation = this.presentation;
      const raw = await this.#source.get(STORAGE_KEY);
      if (raw) {
        try {
          const current = decodeRecord(raw, this.#clock.now());
          if (current.data.revision > base.revision) ({ data: base, presentation } = current);
        } catch (error) {
          if (!this.#recovered || error instanceof UnsupportedRecordError) throw error;
        }
      }
      const draft = clone(base);
      const result = await change(draft);
      refresh(draft, this.#clock.now());
      const validated = validateState(draft, this.#clock.now());
      validated.revision = base.revision + 1;
      const nextPresentation = { ...presentation, ...presentationPatch };
      if (!ROUTES.includes(nextPresentation.screen)) throw new Error('Неизвестный экран.');
      try {
        await this.#source.set(`${STORAGE_KEY}-previous`, encodeRecord(base, presentation));
        await this.#source.set(STORAGE_KEY, encodeRecord(validated, nextPresentation));
      } catch (error) {
        throw new PersistenceError(error);
      }
      this.#recovered = false;
      this.#publish(validated, nextPresentation);
      return result == null ? result : immutable(clone(result));
    };
    const task = this.#queue.then(() => (this.#source.lock ? this.#source.lock(run) : run()));
    this.#queue = task.catch(() => {});
    return task;
  }

  savePresentation(patch) {
    return this.transact(() => {}, patch);
  }
  async reload() {
    await this.#queue;
    const raw = await this.#source.get(STORAGE_KEY);
    if (!raw) return;
    const incoming = decodeRecord(raw, this.#clock.now());
    if (incoming.data.revision > this.state.revision)
      this.#publish(incoming.data, incoming.presentation);
  }
  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
  dispose() {
    this.#unwatch?.();
    this.#listeners.clear();
  }
  #publish(data, presentation) {
    this.#data = immutable(data);
    this.#presentation = immutable(presentation);
    for (const listener of this.#listeners) {
      try {
        listener(this.#data);
      } catch (error) {
        // A broken observer cannot turn a successful disk commit into a failure.
        try {
          this.#report(error);
        } catch {
          /* Reporting must not break persistence. */
        }
      }
    }
  }
}
