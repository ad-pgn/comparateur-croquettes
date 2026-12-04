import { createInterface } from 'node:readline';

/**
 * Asks questions in the terminal. A question marked `hidden` does not show what is typed (passwords).
 * When the input is not a terminal (e.g. `printf "…" | npm run admin:create`, used by the tests), the answers are
 * read line by line from the input.
 *
 * @param {{ label: string, hidden?: boolean }[]} questions
 * @param {object} [streams]
 * @param {NodeJS.ReadableStream & { isTTY?: boolean }} [streams.input]
 * @param {NodeJS.WritableStream} [streams.output]
 * @returns {Promise<string[]>} One answer per question, in order (empty string when the input ends early).
 */
export async function ask(questions, { input = process.stdin, output = process.stdout } = {}) {
  if (!input.isTTY) {
    const lines = [];
    const reader = createInterface({ input, terminal: false });
    for await (const line of reader) {
      lines.push(line);
    }
    return questions.map((question, index) => {
      output.write(`${question.label}\n`);
      return lines[index] ?? '';
    });
  }

  const reader = createInterface({ input, output, terminal: true });
  let hidden = false;
  const write = reader._writeToOutput.bind(reader);
  // While a hidden answer is typed, the characters are not echoed (the question itself is still shown).
  reader._writeToOutput = (text) => {
    if (!hidden || text.includes('\n')) {
      write(text);
    }
  };

  const answers = [];
  try {
    for (const question of questions) {
      answers.push(
        await new Promise((resolve) => {
          hidden = false;
          reader.question(`${question.label} `, resolve);
          hidden = Boolean(question.hidden);
        }),
      );
    }
  } finally {
    reader.close();
  }
  return answers;
}
