import type Parser from "@keqingmoe/tree-sitter";
import { withComment } from "./comment.ts";
import { messageArgs } from "./message.ts";
import { extractPluralForms } from "./plural-utils.ts";
import type { QuerySpec } from "./types.ts";
import { callPattern } from "./utils.ts";

const msgCall = callPattern("message", messageArgs, false).replace(/@call/g, "@msg").replace(/@func/g, "@msgfn");

function isContextMember(call: Parser.SyntaxNode): boolean {
    const fn = call.childForFieldName("function");
    const obj = fn?.type === "member_expression" ? fn.childForFieldName("object") : null;
    const objFn = obj?.type === "call_expression" ? obj.childForFieldName("function") : null;
    return (
        objFn?.text === "context" ||
        (objFn?.type === "member_expression" && objFn.childForFieldName("property")?.text === "context")
    );
}

const extractPlural = extractPluralForms("plural");

export const pluralQuery: QuerySpec = withComment({
    pattern: callPattern("plural", `(arguments ${msgCall} ("," ${msgCall})* "," (_) @n)`),
    extract(match) {
        const call = match.captures.find((c) => c.name === "call")?.node;
        if (!call || isContextMember(call)) {
            return undefined;
        }
        return extractPlural(match);
    },
});

export const pluralInvalidQuery: QuerySpec = {
    pattern: callPattern("plural", "(arguments)"),
    extract(match) {
        const call = match.captures.find((c) => c.name === "call")?.node;
        if (!call) {
            return undefined;
        }
        return {
            node: call,
            error: "plural() arguments must be message() calls followed by a count",
        };
    },
};
