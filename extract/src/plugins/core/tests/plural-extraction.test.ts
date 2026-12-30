import assert from "node:assert/strict";
import { mkdtemp, readFile, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as gettextParser from "gettext-parser";
import { describe, test } from "vite-plus/test";

import { defineConfig } from "../../../configuration.ts";
import { run } from "../../../run.ts";
import { parseSource } from "../parse.ts";

describe("plural extraction (#119)", () => {
    const repro = `import { message, message as msg, plural, useTranslations } from "@let-value/translate-react";

export function Page({ count }: { count: number }) {
    const t = useTranslations();

    return [
        plural(message\`literal day\`, message\`literal days\`, 2),
        plural(message\`variable day\`, message\`variable days\`, count),
        plural(message\`expression day\`, message\`expression days\`, count + 1),
        plural(msg\`aliased day\`, msg\`aliased days\`, 2),
        t.plural(message\`member day\`, message\`member days\`, 2),
        t.context\`unit\`.plural(message\`context day\`, message\`context days\`, count),
    ];
}
`;

    test("extracts runtime plural forms and warns on aliased message calls in the issue #119 reproduction", () => {
        const { translations, warnings } = parseSource(repro, "/project/page.tsx");

        assert.deepEqual(
            warnings.map((w) => w.error),
            ["plural() arguments must be message() calls followed by a count"],
        );
        assert.deepEqual(
            translations.map(({ context, id, plural, message }) => ({ context, id, plural, message })),
            [
                {
                    context: "unit",
                    id: "context day",
                    plural: "context days",
                    message: ["context day", "context days"],
                },
                {
                    context: undefined,
                    id: "literal day",
                    plural: "literal days",
                    message: ["literal day", "literal days"],
                },
                {
                    context: undefined,
                    id: "variable day",
                    plural: "variable days",
                    message: ["variable day", "variable days"],
                },
                {
                    context: undefined,
                    id: "expression day",
                    plural: "expression days",
                    message: ["expression day", "expression days"],
                },
                {
                    context: undefined,
                    id: "member day",
                    plural: "member days",
                    message: ["member day", "member days"],
                },
            ],
        );
    });

    test("writes extracted plural entries and unquoted msgctxt to generated .po catalog", async () => {
        const directory = await realpath(await mkdtemp(join(tmpdir(), "translate-plural-119-")));
        const page = join(directory, "page.tsx");
        await writeFile(page, repro);

        const config = defineConfig({
            entrypoints: page,
            defaultLocale: "en",
            locales: ["ru"],
            walk: false,
            plugins: ({ core, po }) => [core(), po()],
        });

        await run(config.entrypoints[0], { config });

        const poPath = join(directory, "translations", "page.ru.po");
        const poText = await readFile(poPath, "utf8");
        const parsed = gettextParser.po.parse(poText);

        assert.deepEqual(Object.keys(parsed.translations[""]).filter(Boolean).sort(), [
            "expression day",
            "literal day",
            "member day",
            "variable day",
        ]);
        assert.equal(parsed.translations[""]["variable day"].msgid_plural, "variable days");
        assert.equal(parsed.translations[""]["expression day"].msgid_plural, "expression days");
        assert.equal(parsed.translations[""]["member day"].msgid_plural, "member days");

        assert.ok(parsed.translations.unit, "expected unquoted 'unit' context without backticks");
        assert.equal(parsed.translations["`unit`"], undefined);
        assert.equal(parsed.translations.unit["context day"].msgid_plural, "context days");
    });

    test("reports warnings instead of silently skipping unextractable plural calls", () => {
        const source = `import { message, message as msg, plural } from "@let-value/translate";

const count = 2;
const dynamicText = "hi";
const dynamicCtx = "unit";

plural(msg\`aliased one\`, msg\`aliased many\`, count);
t.plural(message(dynamicText), message("days"), count);
plural(message("missing count"));
plural(message("a"), message("b"));
t.context(dynamicCtx).plural(message\`a\`, message\`b\`, count);
t.context\`unit\`.plural(msg\`a\`, msg\`b\`, count);
`;

        const { translations, warnings } = parseSource(source, "/project/warnings.ts");

        assert.deepEqual(translations, []);
        assert.deepEqual(
            warnings.map((w) => w.error),
            [
                "plural() arguments must be message() calls followed by a count",
                "plural() arguments must be message() calls followed by a count",
                "plural() arguments must be message() calls followed by a count",
                "plural() arguments must be message() calls followed by a count",
                "plural() arguments must be message() calls followed by a count",
                "plural() arguments must be message() calls followed by a count",
            ],
        );
    });

    test("preserves warnings for unextractable ngettext, npgettext, and pgettext calls", () => {
        const source = `import { message } from "@let-value/translate";

const count = 2;
const dynamic = "hi";
const many = message("many");

t.ngettext(message(dynamic), message("days"), count);
t.ngettext(message\`a\`, message\`b\`, many, count);
t.npgettext("ctx", message(dynamic), message("days"), count);
t.pgettext("ctx", message(dynamic));
`;

        const { translations, warnings } = parseSource(source, "/project/gettext-warnings.ts");

        assert.deepEqual(
            translations.map(({ id }) => id),
            ["many"],
        );
        assert.deepEqual(
            warnings.map((w) => w.error),
            [
                "message() argument must be a string literal, object literal, or template literal",
                "ngettext() arguments must be message() calls or static literals followed by a count",
                "ngettext() arguments must be message() calls or static literals followed by a count",
                "npgettext() arguments must be a context string, message() calls or static literals, and a count",
            ],
        );
    });

    test("rejects unreadable descriptor forms and non-count trailing arguments in plural()", () => {
        const source = `import { message, message as msg, plural } from "@let-value/translate";

const ID = "dynamic";
const count = 2;
const rest: unknown[] = [];

plural(message({ id: ID }), message("b"), count);
plural(message("a"), message({}), message("c"), count);
plural(message\`a\`, ...rest);
plural(message("a"), msg\`b\`);
plural(message("a"), t.message("b"));
`;

        const { translations, warnings } = parseSource(source, "/project/invalid-forms.ts");

        assert.deepEqual(translations, []);
        assert.deepEqual(
            warnings.map((w) => w.error),
            [
                "plural() message argument must be a string literal, object literal, or template literal",
                "plural() message argument must be a string literal, object literal, or template literal",
                "plural() arguments must be message() calls followed by a count",
                "plural() arguments must be message() calls followed by a count",
                "plural() arguments must be message() calls followed by a count",
            ],
        );
    });
});
