// The Umber DevSlops demo. Everything on it reacts, and does something slightly different from what was asked.
// All of it lives in this page's memory: nothing is stored, nothing is sent, and a reload undoes it all.
// Without this script the page shows every service one after the other, and the controls stay hidden.
//
// This module starts the parts, in the order the page shows them, and that is all it does. To read
// the demo, begin with views.js, which shows one service at a time, and who.js. Then take any
// service: each is a module of its own, opens by saying what it gets wrong on purpose, and names
// what it borrows from the others.
//
// What the services share: chance.js is every surprise, words.js and clock.js are a few lines each,
// toast.js is the status line, and stats.js the two numbers on the Overview that every service adds
// to. ../dom.js finds and builds elements, for the product page as well.
import { showFirst, startViews } from './views.js';
import { startWho } from './who.js';
import { startOverview } from './overview.js';
import { startBoards } from './boards.js';
import { startRepos } from './repos.js';
import { startPipelines } from './pipelines.js';
import { startTestPlans } from './testplans.js';
import { startArtifacts } from './artifacts.js';
import { startSettings } from './settings.js';
import { startSearch } from './search.js';
import { startSlopilot } from './slopilot.js';

startViews();
startWho();
startOverview();
startBoards();
startRepos();
startPipelines();
startTestPlans();
startArtifacts();
startSettings();
startSearch();
startSlopilot();
// Last, when every service is ready to be shown.
showFirst();
