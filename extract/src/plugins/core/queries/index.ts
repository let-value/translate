import { contextInvalidQuery, contextMsgQuery, contextPluralQuery } from "./context.ts";
import { gettextInvalidQuery, gettextQuery } from "./gettext.ts";
import { messageInvalidQuery, messageQuery } from "./message.ts";
import { ngettextInvalidQuery, ngettextQuery } from "./ngettext.ts";
import { npgettextInvalidQuery, npgettextQuery } from "./npgettext.ts";
import { pgettextQuery } from "./pgettext.ts";
import { pluralInvalidQuery, pluralQuery } from "./plural.ts";
import type { QuerySpec } from "./types.ts";

export type { MessageMatch, QuerySpec } from "./types.ts";

export const queries: QuerySpec[] = [
    contextMsgQuery,
    contextPluralQuery,
    contextInvalidQuery,
    messageQuery,
    messageInvalidQuery,
    gettextQuery,
    gettextInvalidQuery,
    pluralQuery,
    pluralInvalidQuery,
    ngettextQuery,
    ngettextInvalidQuery,
    pgettextQuery,
    npgettextQuery,
    npgettextInvalidQuery,
];
