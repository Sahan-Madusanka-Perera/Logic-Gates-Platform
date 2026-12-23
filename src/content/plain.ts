import type { ModuleId } from './curriculum';

/**
 * Each lesson in everyday words, for students from any stream. Shown before the
 * formal text, so the first thing a beginner meets is something they already know.
 */
export const PLAIN: Record<ModuleId, { idea: string; before: string }> = {
  foundations: {
    idea: 'A light is on or off. A door is open or closed. A computer works with nothing more than that: on is written 1 and off is written 0. In this lesson you learn to list every possible on/off case in a table so that you never miss one.',
    before: 'You need nothing for this lesson. No maths beyond 2 × 2.',
  },
  'basic-gates': {
    idea: 'You already use these three ideas when you talk. “I need my card AND my PIN.” “Ring the front bell OR the back bell.” “If it is NOT raining, we play outside.” A gate is a tiny electronic part that does one of these.',
    before: 'You need: what 0 and 1 mean, and how to read a truth table (lesson 1).',
  },
  'combinational-gates': {
    idea: 'Take AND, then say the opposite: that is NAND. Take OR, then say the opposite: that is NOR. XOR is the staircase light with a switch upstairs and one downstairs: it is on when the two switches are different.',
    before: 'You need: NOT, AND and OR (lesson 2).',
  },
  'switch-circuits': {
    idea: 'Think of water in a pipe with taps. Two taps one after the other: both must be open (AND). Two taps side by side: either one will do (OR). Switches in a circuit work the same way.',
    before: 'You need: AND, OR and NOT (lesson 2). Physics is not needed.',
  },
  'reading-circuits': {
    idea: 'Read a circuit as you read a sentence, from left to right. Write what comes out of each gate on its wire, then carry it into the next gate. The last thing you write is the answer.',
    before: 'You need: the seven gates and their symbols (lessons 2 and 3).',
  },
  'universal-gates': {
    idea: 'Imagine one Lego brick that can build every other brick. NAND is like that, and so is NOR. A factory that makes only one kind of gate saves money, and that is why the exam asks about it.',
    before: 'You need: NAND and NOR (lesson 3).',
  },
  'boolean-laws': {
    idea: '“I will come if it is Monday, or if it is Monday and sunny.” The second half adds nothing: “I will come if it is Monday” says it all. The laws are short rules for removing words that add nothing, so the circuit needs fewer gates.',
    before: 'You need: reading expressions such as A.B + C (lesson 5).',
  },
  'sop-pos': {
    idea: 'Someone gives you a finished truth table and asks for the expression. There are two ways to describe it: list the rows where the answer is yes (SOP), or list the rows where the answer is no and rule them out (POS).',
    before: 'You need: truth tables (lesson 1), and AND, OR and NOT (lesson 2).',
  },
  'karnaugh-maps': {
    idea: 'A K-map is the truth table folded into a grid so that rows that differ in only one letter sit next to each other. Draw rings around neighbouring 1s, and the letters that change inside a ring cancel out. It is simplifying by looking.',
    before: 'You need: truth tables (lesson 1) and SOP (lesson 8).',
  },
  'designing-circuits': {
    idea: 'Now go from a story to a circuit. “The bell rings if the door is open and the alarm is on.” Pick the letters, fill in the table, write the expression, simplify it, draw it. The steps are the same every time.',
    before: 'You need: SOP and POS (lesson 8), and laws or K-maps (lessons 7 and 9).',
  },
  adders: {
    idea: 'When you add 7 + 5 you write 2 and carry 1. A computer adds in the same way, but with only 0 and 1: 1 + 1 is 0 carry 1. Two gates are enough to do it.',
    before: 'You need: XOR and AND (lessons 2 and 3). You do not need to know binary already.',
  },
  'storing-bits': {
    idea: 'A door bell stops when you let go. A light switch stays where you left it. So far every gate was like the bell. This lesson joins two gates so that they stay as you left them, and that is how a computer remembers.',
    before: 'You need: NOR and NAND (lesson 3).',
  },
  'integrated-circuits': {
    idea: 'You cannot buy one gate in a shop. You buy a small black chip with several gates inside, and the legs are numbered. This lesson shows which leg is which.',
    before: 'You need: the gate symbols (lessons 2 and 3).',
  },
  'common-mistakes': {
    idea: 'Most marks are lost to the same few slips, year after year. Here they are, side by side with the right answer, so you can check yourself before the exam does.',
    before: 'Best after all the other lessons, but you can look here at any time.',
  },
};
