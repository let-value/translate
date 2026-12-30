import type Parser from "@keqingmoe/tree-sitter";
import { extractMessage } from "./message.ts";
import type { MessageMatch, QuerySpec, Translation } from "./types.ts";
import { callPattern, isDescendant } from "./utils.ts";

export function extractContext(node: Parser.SyntaxNode): { text?: string; error?: string } {
    if (node.type === "template_string") {
        for (const child of node.children) {
            if (child.type !== "template_substitution") {
                continue;
            }
            const expr = child.namedChildren[0];
            if (!expr || expr.type !== "identifier") {
                return { error: "context() template expressions must be simple identifiers" };
            }
        }
        return { text: node.text.slice(1, -1) };
    }
    return { text: node.text };
}

function isInvalidCount(node: Parser.SyntaxNode): boolean {
    if (node.type === "comment" || node.type === "spread_element") {
        return true;
    }
    if (node.type === "call_expression") {
        if (node.childForFieldName("arguments")?.type === "template_string") {
            return true;
        }
        const fn = node.childForFieldName("function");
        if (fn?.type === "identifier" && fn.text === "message") {
            return true;
        }
        if (fn?.type === "member_expression" && fn.childForFieldName("property")?.text === "message") {
            return true;
        }
    }
    return false;
}

export function createInvalidPluralQuery(fnName: string, error: string): QuerySpec {
    return {
        pattern: callPattern(fnName, "(arguments)"),
        extract(match) {
            const call = match.captures.find((c) => c.name === "call")?.node;
            if (!call) {
                return undefined;
            }
            return { node: call, error };
        },
    };
}

export const extractPluralForms =
    (name: string) =>
    (match: Parser.QueryMatch): MessageMatch | undefined => {
        const call = match.captures.find((c) => c.name === "call")?.node;
        const n = match.captures.find((c) => c.name === "n")?.node;
        if (!call || !n || isInvalidCount(n)) {
            return undefined;
        }

        const contextNode = match.captures.find((c) => c.name === "msgctxt")?.node;
        const msgNodes = match.captures.filter((c) => c.name === "msg").map((c) => c.node);
        const argsNode = call.childForFieldName("arguments");
        const argCount = argsNode?.namedChildren.filter((c) => c.type !== "comment").length;
        const hasContextArg = contextNode !== undefined && argsNode !== null && isDescendant(contextNode, argsNode);
        if (argCount !== msgNodes.length + 1 + (hasContextArg ? 1 : 0)) {
            return undefined;
        }

        let msgctxt: string | undefined;
        if (contextNode) {
            const ctx = extractContext(contextNode);
            if (ctx.error) {
                return { node: call, error: ctx.error };
            }
            msgctxt = ctx.text;
        }

        const ids: string[] = [];
        const strs: string[] = [];

        for (const node of msgNodes) {
            const relevant = match.captures.filter(
                (c) => ["msgid", "id", "message", "tpl"].includes(c.name) && isDescendant(c.node, node),
            );

            const subMatch: Parser.QueryMatch = {
                pattern: 0,
                captures: [{ name: "call", node }, ...relevant],
            };

            const result = extractMessage(name)(subMatch);
            if (!result) {
                return {
                    node: call,
                    error: `${name}() message argument must be a string literal, object literal, or template literal`,
                };
            }
            if (result.error) {
                return { node: call, error: result.error };
            }
            if (result.translation) {
                ids.push(result.translation.id);
                strs.push(result.translation.message[0] ?? "");
            }
        }

        if (ids.length === 0) {
            return undefined;
        }

        const translation: Translation = {
            id: ids[0],
            plural: ids[1],
            message: strs,
        };
        if (msgctxt) translation.context = msgctxt;

        return { node: call, translation };
    };
