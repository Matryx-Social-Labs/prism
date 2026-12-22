/* The one file that imports direction A's modules, so a change there reaches all three compositions in one place. */
import { dayKey, time, dayShort } from '../../../directions/a/js/util.js';
export * from '../../../directions/a/js/util.js';
export const at = (t, onDay) => (!t ? 'no certain time' : dayKey(t) === onDay ? time(t) : `${dayShort(t)}, ${time(t)}`);   // over direction A's: a report may give a time that is not to be trusted
export { ambience } from '../../../directions/a/js/ambience.js';
export { refract } from '../../../directions/a/js/refract.js';
export const A = '../../directions/a/';
