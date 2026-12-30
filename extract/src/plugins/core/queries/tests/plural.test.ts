import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "vite-plus/test";
import { messageQuery } from "../message.ts";
import { pluralQuery } from "../plural.ts";
import { getMatches } from "./utils.ts";

const fixture = readFileSync(new URL("./fixtures/plural.ts", import.meta.url)).toString();

const paths = ["test.js", "test.jsx", "test.ts", "test.tsx"];

describe("should extract plural messages", () =>
    paths.forEach((path) => {
        test(path, () => {
            const matches = getMatches(fixture, path, pluralQuery);

            assert.deepEqual(
                matches.map(({ translation, error }) => ({ translation, error })),
                [
                    {
                        error: undefined,
                        translation: {
                            id: "hello",
                            plural: "hellos",
                            message: ["hello", "hellos"],
                        },
                    },
                    {
                        error: undefined,
                        translation: {
                            id: "${count} apple",
                            plural: "${count} apples",
                            message: ["${count} apple", "${count} apples"],
                            comments: {
                                extracted: "comment",
                            },
                        },
                    },
                    {
                        error: undefined,
                        translation: {
                            id: "greeting",
                            plural: "greetings",
                            message: ["Hello, world!", "Hello, worlds!"],
                        },
                    },
                    {
                        error: undefined,
                        translation: {
                            id: "Hello, ${name}!",
                            plural: "Hello, ${name}!",
                            message: ["Hello, ${name}!", "Hello, ${name}!"],
                        },
                    },
                    {
                        error: "plural() template expressions must be simple identifiers",
                        translation: undefined,
                    },
                ],
            );
        });
    }));

describe("message query should ignore plural arguments", () =>
    paths.forEach((path) => {
        test(path, () => {
            const matches = getMatches(fixture, path, messageQuery);
            assert.equal(matches.length, 0);
        });
    }));

describe("plural query handles variable counts, expressions, and member calls", () => {
    const source = `
const count = 2;
plural(message\`variable day\`, message\`variable days\`, count);
plural(message\`expression day\`, message\`expression days\`, count + 1);
t.plural(message\`member day\`, message\`member days\`, 2);
t.plural(
    // singular
    message\`member var day\`,
    /* plural */
    message\`member var days\`,
    count, // trailing
);
plural(message("only"), count);
t.context\`unit\`.plural(message\`ctx day\`, message\`ctx days\`, count);
plural(message("missing count"));
plural(message("a"), message("b"));
plural(foo, bar, count);
`;

    for (const path of paths) {
        test(path, () => {
            const matches = getMatches(source, path, pluralQuery);
            assert.deepEqual(
                matches.map(({ translation, error }) => ({ translation, error })),
                [
                    {
                        error: undefined,
                        translation: {
                            id: "variable day",
                            plural: "variable days",
                            message: ["variable day", "variable days"],
                        },
                    },
                    {
                        error: undefined,
                        translation: {
                            id: "expression day",
                            plural: "expression days",
                            message: ["expression day", "expression days"],
                        },
                    },
                    {
                        error: undefined,
                        translation: {
                            id: "member day",
                            plural: "member days",
                            message: ["member day", "member days"],
                        },
                    },
                    {
                        error: undefined,
                        translation: {
                            id: "member var day",
                            plural: "member var days",
                            message: ["member var day", "member var days"],
                        },
                    },
                    {
                        error: undefined,
                        translation: {
                            id: "only",
                            plural: undefined,
                            message: ["only"],
                        },
                    },
                ],
            );

            assert.equal(getMatches(source, path, messageQuery).length, 0);
        });
    }
});
