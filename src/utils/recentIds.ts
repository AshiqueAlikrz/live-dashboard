export interface RecentIds {
  add: (id: string) => boolean;
}

export function createRecentIds(generationSize: number): RecentIds {
  let current = new Set<string>();
  let previous = new Set<string>();

  return {
    add: (id) => {
      if (current.has(id) || previous.has(id)) return false;
      if (current.size >= generationSize) {
        previous = current;
        current = new Set();
      }
      current.add(id);
      return true;
    },
  };
}
