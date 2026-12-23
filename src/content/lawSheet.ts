import type { LawName } from '@/lib/logic/laws';

/** What each law says in words, and how to notice that it can be used. */
export const LAW_SHEET: { law: LawName; says: string; spot: string }[] = [
  { law: 'Commutative law', says: 'The order does not matter. “A and B” is the same as “B and A”.', spot: 'You rarely write this as a step. Use it to put equal letters next to each other.' },
  { law: 'Associative law', says: 'With only ANDs, or only ORs, the brackets do not matter.', spot: 'Brackets with the same sign inside and outside can go.' },
  { law: 'Distributive law', says: 'Open a bracket, or take out what two terms share, as in ordinary maths.', spot: 'Two terms share a letter. The second form is special to logic: OR can be shared over AND too.' },
  { law: 'Identity law', says: 'AND with 1 and OR with 0 change nothing. AND with 0 is always 0, and OR with 1 is always 1.', spot: 'There is a 0 or a 1 in the expression.' },
  { law: 'Complement law', says: 'A thing and its opposite: never both (0), but always one of them (1).', spot: 'The same letter appears with a bar and without one.' },
  { law: 'Idempotent law', says: 'Saying the same thing twice adds nothing.', spot: 'The same letter or term appears twice. You can also write a term a second time when you need it for two groups.' },
  { law: 'Double complement law', says: 'NOT twice brings you back to the start.', spot: 'Two bars directly on top of each other, over the same thing.' },
  { law: 'Redundancy law', says: 'A longer term that repeats a shorter one is not needed. If the longer term holds the opposite of the short one, drop just that part.', spot: 'A whole term appears inside another term.' },
  { law: "De Morgan's law", says: 'Break the long bar and change the sign under the break: AND becomes OR, and OR becomes AND.', spot: 'One long bar covers more than one letter.' },
];
