import { withComment } from "./comment.ts";
import { messageArg, messageArgs } from "./message.ts";
import { createInvalidPluralQuery, extractPluralForms } from "./plural-utils.ts";
import type { QuerySpec } from "./types.ts";
import { callPattern } from "./utils.ts";

const msgCall = callPattern("message", messageArgs).replace(/@call/g, "@msg").replace(/@func/g, "@msgfn");
const plainMsg = `(${messageArg}) @msg`;
const msgArg = `[${msgCall} ${plainMsg}]`;

export const npgettextQuery: QuerySpec = withComment({
    pattern: callPattern(
        "npgettext",
        `(arguments (string (string_fragment) @msgctxt) "," ${msgArg} "," ${msgArg} ("," ${msgArg})* "," (_) @n)`,
    ),
    extract: extractPluralForms("npgettext"),
});

export const npgettextInvalidQuery: QuerySpec = createInvalidPluralQuery(
    "npgettext",
    "npgettext() arguments must be a context string, message() calls or static literals, and a count",
);
