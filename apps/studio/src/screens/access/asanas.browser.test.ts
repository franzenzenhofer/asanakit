import { checkStates } from '../../../tests/browser/access/check-states.js';
import { ASANAS } from '../../../tests/browser/access/table.js';
import { openForEachTest } from '../../../tests/browser/builder-tab.js';

openForEachTest();
checkStates(ASANAS);
