import { activeConsumer } from "../context/active-consumer.ts";
import { marking } from "../context/marking.ts";
import type { Consumer, Producer } from "../types.ts";

/**
 * The producer side's shared state: the consumers reading a producer, and
 * the producer's version. Internal: shared by Signal and Computed.
 *
 * The consumer side's counterpart is DependenciesContainer.
 */
export class ConsumersContainer {
  private readonly consumers = new Set<Consumer>();
  private currentVersion = 0;

  /**
   * @param onFirst Runs when the first consumer arrives (the producer gets its first reader).
   * @param onEmpty Runs when the last consumer leaves (the producer has no reader left).
   */
  constructor(
    private readonly onFirst: () => void = () => {},
    private readonly onEmpty: () => void = () => {},
  ) {}

  /** Increases every time the producer's value really changes. */
  get version(): number {
    return this.currentVersion;
  }

  /** How many consumers are reading the producer. */
  get size(): number {
    return this.consumers.size;
  }

  /** Record that the producer's value really changed. */
  bumpVersion(): void {
    this.currentVersion++;
  }

  add(consumer: Consumer): void {
    if (this.consumers.has(consumer)) {
      return;
    }
    this.consumers.add(consumer);
    if (this.consumers.size === 1) {
      this.onFirst();
    }
  }

  remove(consumer: Consumer): void {
    if (!this.consumers.delete(consumer)) {
      return;
    }
    if (this.consumers.size === 0) {
      this.onEmpty();
    }
  }

  /**
   * Call when `producer` (the owner of this container) has been read.
   * If a consumer is active, link the two: the consumer records the producer
   * and its current version, and the producer records the consumer.
   */
  reportRead(producer: Producer): void {
    const consumer = activeConsumer.get();
    if (consumer) {
      consumer.addDependency(producer);
      this.add(consumer);
    }
  }

  /**
   * Tell every consumer that the producer may have changed. Runs as a
   * marking walk, so no user code runs until the whole graph is marked.
   */
  markAllDirty(): void {
    marking(() => {
      // Loop over a copy: the set can change while consumers react.
      for (const consumer of [...this.consumers]) {
        consumer.markDirty();
      }
    });
  }
}
