export interface RingBuffer<T> {
  push: (item: T) => boolean;
  toArray: () => T[];
  drain: () => T[];
  resize: (capacity: number) => void;
}

export function createRingBuffer<T>(initialCapacity: number): RingBuffer<T> {
  let capacity = initialCapacity;
  let items: T[] = [];
  let oldest = 0;

  const toArray = () => [...items.slice(oldest), ...items.slice(0, oldest)];

  return {
    push: (item) => {
      if (items.length < capacity) {
        items.push(item);
        return false;
      }
      // Full: overwrite the oldest item instead of shifting the whole array.
      items[oldest] = item;
      oldest = (oldest + 1) % capacity;
      return true;
    },
    toArray,
    drain: () => {
      const drained = toArray();
      items = [];
      oldest = 0;
      return drained;
    },
    resize: (nextCapacity) => {
      items = toArray().slice(-nextCapacity);
      oldest = 0;
      capacity = nextCapacity;
    },
  };
}
