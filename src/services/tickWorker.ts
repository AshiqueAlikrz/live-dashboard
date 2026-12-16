import { SIMULATOR } from '../utils/config';

setInterval(() => self.postMessage(null), SIMULATOR.tickMs);
