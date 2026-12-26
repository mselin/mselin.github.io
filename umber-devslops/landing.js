// The product page of Umber DevSlops: the bill, the questions that load, and the sales chat. Nothing
// here is sent or stored. Without this script the page shows without the three: they are hidden in
// the HTML.
//
// This module starts them, in the order the page shows them, and that is all it does. Each is a
// module of its own and can be read alone. They share dom.js, with the demo in portal/.
import { startBill } from './bill.js';
import { startQuestions } from './questions.js';
import { startSales } from './sales.js';

startBill();
startQuestions();
startSales();
